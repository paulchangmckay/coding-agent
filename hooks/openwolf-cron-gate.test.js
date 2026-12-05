import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, chmodSync, utimesSync, readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./openwolf-cron-gate.js', import.meta.url));

let currentHome = null;

function withTmpProject(fn, { trusted = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'cron-gate-test-'));
  const home = mkdtempSync(join(tmpdir(), 'cron-gate-home-'));
  mkdirSync(join(cwd, '.wolf'), { recursive: true });
  mkdirSync(join(home, '.claude'), { recursive: true });
  if (trusted) writeFileSync(join(home, '.claude', 'openwolf-trusted.local'), `${cwd}\n`);
  currentHome = home;
  try {
    fn(cwd, home);
  } finally {
    currentHome = null;
    rmSync(cwd, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
}

function makeFakeCron(cwd, exitCode) {
  const fakePath = join(cwd, 'fake-openwolf.js');
  writeFileSync(fakePath, `#!/usr/bin/env node\nprocess.exit(${exitCode});\n`);
  chmodSync(fakePath, 0o755);
  return fakePath;
}

// Simulates the real-world case where the AI task "succeeds" but doesn't
// shrink the file below the token cap (the actual observed behavior —
// cerebrum.md measured 2886 tokens after a logged "success"). Counts
// invocations via a companion file instead of exiting non-zero, so the gate
// sees `ok === true` and would (pre-fix) re-arm on oversized alone.
function makeCountingNoopCron(cwd) {
  const fakePath = join(cwd, 'fake-openwolf-counting.js');
  const counterPath = join(cwd, 'invocation-count.txt');
  writeFileSync(counterPath, '0');
  writeFileSync(
    fakePath,
    `#!/usr/bin/env node\nconst fs = require('node:fs');\nconst p = ${JSON.stringify(counterPath)};\nconst n = parseInt(fs.readFileSync(p, 'utf8'), 10) + 1;\nfs.writeFileSync(p, String(n));\nprocess.exit(0);\n`
  );
  chmodSync(fakePath, 0o755);
  return { fakePath, counterPath };
}

function run(mode, cwd, env = {}) {
  return spawnSync('node', [SCRIPT, mode, cwd], {
    input: '{}',
    encoding: 'utf8',
    env: { ...process.env, ...(currentHome ? { HOME: currentHome } : {}), ...env },
  });
}

test('no-ops when .wolf/ does not exist', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'cron-gate-nowolf-'));
  try {
    const result = run('memory-consolidation', cwd);
    assert.equal(result.status, 0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('no-ops when memory.md does not exist', () => {
  withTmpProject((cwd) => {
    const result = run('memory-consolidation', cwd, { WOLF_CRON_CMD: makeFakeCron(cwd, 0) });
    assert.equal(result.status, 0);
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), false);
  });
});

test('triggers consolidation and writes marker when stale and no marker exists', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\n## Session: 2026-01-01 00:00\nsome content\n');
    const fakeCron = makeFakeCron(cwd, 0);
    const result = run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(result.status, 0);
    const markerPath = join(cwd, '.wolf', '_gate-memory-consolidation.json');
    assert.equal(existsSync(markerPath), true);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    assert.ok(Date.parse(marker.lastRun) > 0);
  });
});

test('does not trigger when marker is fresh and file is small', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), 'tiny\n');
    writeFileSync(join(cwd, '.wolf', '_gate-memory-consolidation.json'), JSON.stringify({ lastRun: new Date().toISOString() }));
    const fakeCron = makeFakeCron(cwd, 0);
    // Sabotage the fake cron so if it's actually invoked, the test would fail loudly via a marker mtime change.
    const before = readFileSync(join(cwd, '.wolf', '_gate-memory-consolidation.json'), 'utf8');
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    const after = readFileSync(join(cwd, '.wolf', '_gate-memory-consolidation.json'), 'utf8');
    assert.equal(before, after);
  });
});

test('leaves marker untouched when openwolf cron run fails', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\nold\n');
    const fakeCron = makeFakeCron(cwd, 1);
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), false);
  });
});

test('archives fully-consolidated old sessions when memory.md still exceeds threshold after consolidation', () => {
  withTmpProject((cwd) => {
    const bigBlock = '> Consolidated session (3 actions)\n\n';
    let body = '';
    for (let i = 0; i < 2000; i++) {
      body += `## Session: 2026-01-${String((i % 27) + 1).padStart(2, '0')} 00:00\n${bigBlock}`;
    }
    writeFileSync(join(cwd, '.wolf', 'memory.md'), `# Memory\n\n${body}`);
    const fakeCron = makeFakeCron(cwd, 0); // no-op cron; file is already "consolidated" in fixture form
    const start = Date.now();
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    const elapsedMs = Date.now() - start;
    const archivePath = join(cwd, '.wolf', 'memory-archive.md');
    assert.equal(existsSync(archivePath), true);
    const archived = readFileSync(archivePath, 'utf8');
    assert.match(archived, /Consolidated session \(3 actions\)/);
    // Sanity guard against an O(n^2) re-tokenization regression: this took ~55s
    // pre-fix on this 2000-block fixture; post-fix it runs in well under 1s.
    // 10s leaves generous headroom for slow CI while still catching a regression.
    assert.ok(elapsedMs < 10000, `expected archival of 2000 blocks to complete in <10s, took ${elapsedMs}ms`);
  });
});

test('cerebrum: no-ops when cerebrum.md does not exist', () => {
  withTmpProject((cwd) => {
    const result = run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: makeFakeCron(cwd, 0) });
    assert.equal(result.status, 0);
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json')), false);
  });
});

test('cerebrum: triggers reflection and writes marker when oversized', () => {
  withTmpProject((cwd) => {
    const big = '# Cerebrum\n\n' + '- learning entry filler text\n'.repeat(2000);
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), big);
    const fakeCron = makeFakeCron(cwd, 0);
    const result = run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(result.status, 0);
    const markerPath = join(cwd, '.wolf', '_gate-cerebrum-reflection.json');
    assert.equal(existsSync(markerPath), true);
  });
});

test('cerebrum: does not trigger when fresh and under the token cap', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), '# Cerebrum\n\nshort\n');
    writeFileSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json'), JSON.stringify({ lastRun: new Date().toISOString() }));
    const before = readFileSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json'), 'utf8');
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: makeFakeCron(cwd, 0) });
    const after = readFileSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json'), 'utf8');
    assert.equal(before, after);
  });
});

test('cerebrum: does not re-invoke openwolf on the next call when still oversized after a successful run', () => {
  withTmpProject((cwd) => {
    const big = '# Cerebrum\n\n' + '- learning entry filler text\n'.repeat(2000);
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), big);
    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakePath });
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakePath });
    const count = parseInt(readFileSync(counterPath, 'utf8'), 10);
    assert.equal(count, 1, 'expected only the first call to invoke openwolf cron run; the second should be blocked by a retry cooldown');
  });
});

test('cerebrum: retries once the cooldown window has elapsed and the file is still oversized', () => {
  withTmpProject((cwd) => {
    const big = '# Cerebrum\n\n' + '- learning entry filler text\n'.repeat(2000);
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), big);
    const staleAttempt = new Date(Date.now() - 31 * 60 * 1000).toISOString(); // just past the 30-minute cooldown
    writeFileSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json'), JSON.stringify({ lastAttempt: staleAttempt }));
    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakePath });
    const count = parseInt(readFileSync(counterPath, 'utf8'), 10);
    assert.equal(count, 1, 'expected the gate to retry once the cooldown window has passed, not stay blocked forever');
  });
});

test('cerebrum: a failed run writes lastAttempt and blocks an immediate retry', () => {
  withTmpProject((cwd) => {
    const big = '# Cerebrum\n\n' + '- learning entry filler text\n'.repeat(2000);
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), big);
    const failingCron = makeFakeCron(cwd, 1);
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: failingCron });
    const markerPath = join(cwd, '.wolf', '_gate-cerebrum-reflection.json');
    assert.equal(existsSync(markerPath), true, 'expected lastAttempt to be recorded even on failure');
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    assert.ok(Date.parse(marker.lastAttempt) > 0);
    assert.equal(marker.lastRun, undefined, 'a failed run must not be recorded as a successful lastRun');

    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakePath });
    const count = parseInt(readFileSync(counterPath, 'utf8'), 10);
    assert.equal(count, 0, 'the immediate retry should be blocked by the cooldown, not invoke openwolf again');
  });
});

test('cerebrum: cooldown also blocks a retry triggered by staleness alone (not just oversize)', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), '# Cerebrum\n\nshort\n');
    const oldRun = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(); // >8 days: stale
    const recentAttempt = new Date().toISOString(); // within the 30-minute cooldown
    writeFileSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json'), JSON.stringify({ lastRun: oldRun, lastAttempt: recentAttempt }));
    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakePath });
    const count = parseInt(readFileSync(counterPath, 'utf8'), 10);
    assert.equal(count, 0, 'a stale-but-cooling-down marker should not trigger another attempt yet');
  });
});

test('memory and cerebrum checks do not interfere with each other in the same invocation', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), 'tiny\n');
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), 'tiny\n');
    const fakeCron = makeFakeCron(cwd, 0);
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    run('cerebrum-reflection', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), true);
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-cerebrum-reflection.json')), true);
  });
});

test('a stale lock from a crashed prior run self-heals instead of wedging the gate shut', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\nold\n');
    const lockPath = join(cwd, '.wolf', '_cron-gate.lock');
    writeFileSync(lockPath, '');
    const staleTime = new Date(Date.now() - 20 * 60 * 1000);
    utimesSync(lockPath, staleTime, staleTime);
    const fakeCron = makeFakeCron(cwd, 0);
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), true);
    assert.equal(existsSync(lockPath), false);
  });
});

test('a fresh lock (a session genuinely in flight) still blocks the gate', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\nold\n');
    const lockPath = join(cwd, '.wolf', '_cron-gate.lock');
    writeFileSync(lockPath, '');
    const fakeCron = makeFakeCron(cwd, 0);
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakeCron });
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), false);
    assert.equal(existsSync(lockPath), true);
  });
});

test('untrusted project with .wolf/ runs nothing', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\n## Session: 2026-01-01 00:00\nx\n');
    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    const r = run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakePath });
    assert.equal(r.status, 0);
    assert.equal(readFileSync(counterPath, 'utf8'), '0');
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), false);
  }, { trusted: false });
});

test('untrusted skip shows a systemMessage once, then stays quiet', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), 'x');
    const first = run('cerebrum-reflection', cwd);
    const msg = JSON.parse(first.stdout.trim());
    assert.match(msg.systemMessage, /^OpenWolf cron skipped: .+ is not in ~\/\.claude\/openwolf-trusted\.local$/);
    const second = run('cerebrum-reflection', cwd);
    assert.equal(second.stdout, '');
  }, { trusted: false });
});

test('untrusted skip writes nothing inside the project', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\n## Session: 2026-01-01 00:00\nx\n');
    const { fakePath } = makeCountingNoopCron(cwd);
    const before = readdirSync(join(cwd, '.wolf')).sort();
    run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakePath });
    assert.deepEqual(readdirSync(join(cwd, '.wolf')).sort(), before);
  }, { trusted: false });
});

// A stub that records the folder it was started in.
function makeCwdRecordingCron(dir) {
  const fakePath = join(dir, 'fake-openwolf-cwd.js');
  const outPath = join(dir, 'recorded-cwd.txt');
  writeFileSync(
    fakePath,
    `#!/usr/bin/env node\nrequire('node:fs').writeFileSync(${JSON.stringify(outPath)}, process.cwd());\nprocess.exit(0);\n`
  );
  chmodSync(fakePath, 0o755);
  return { fakePath, outPath };
}

test('the cron runs with its cwd set to the trusted project, not the hook cwd', () => {
  withTmpProject((project) => {
    writeFileSync(join(project, '.wolf', 'memory.md'), '# Memory\n\n## Session: 2026-01-01 00:00\nx\n');
    const other = mkdtempSync(join(tmpdir(), 'cron-gate-other-'));
    try {
      const { fakePath, outPath } = makeCwdRecordingCron(other);
      const r = spawnSync('node', [SCRIPT, 'memory-consolidation', project], {
        input: '{}',
        encoding: 'utf8',
        cwd: other,
        env: { ...process.env, HOME: currentHome, WOLF_CRON_CMD: fakePath },
      });
      assert.equal(r.status, 0);
      assert.equal(realpathSync(readFileSync(outPath, 'utf8')), realpathSync(project));
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
  });
});
