import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS_DIR = fileURLToPath(new URL('../skills/', import.meta.url));
const IMPORTED = [
  'wizard', 'prototype', 'improve-codebase-architecture', 'wayfinder',
  'setup-matt-pocock-skills', 'pr', 'research',
];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

for (const name of IMPORTED) {
  test(`${name}: frontmatter name matches folder and description exists`, () => {
    const text = readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8');
    const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fm, 'frontmatter block missing');
    assert.match(fm[1], new RegExp(`^name: ${name}$`, 'm'));
    assert.match(fm[1], /^description: ./m);
  });

  test(`${name}: relative markdown links resolve`, () => {
    for (const file of walk(join(SKILLS_DIR, name)).filter((f) => f.endsWith('.md'))) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\]\((\.\/)?([^)#:\s]+\.(?:md|sh))\)/g)) {
        const target = resolve(dirname(file), m[2]);
        assert.ok(existsSync(target), `${file} links to missing ${m[2]}`);
      }
    }
  });

  test(`${name}: no agents/ folder`, () => {
    assert.ok(!existsSync(join(SKILLS_DIR, name, 'agents')));
  });
}

test('manifest, licence and wizard template are present', () => {
  assert.ok(existsSync(join(SKILLS_DIR, 'UPSTREAM-pocock.md')));
  assert.match(readFileSync(join(SKILLS_DIR, 'UPSTREAM-pocock-LICENSE'), 'utf8'), /MIT License/);
  assert.ok(existsSync(join(SKILLS_DIR, 'wizard', 'template.sh')));
});

test('pr is manual-only and carries Closes', () => {
  const text = readFileSync(join(SKILLS_DIR, 'pr', 'SKILL.md'), 'utf8');
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.match(text, /Closes #<N>/);
});

test('research stays model-invocable (wayfinder calls it)', () => {
  const text = readFileSync(join(SKILLS_DIR, 'research', 'SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /disable-model-invocation/);
});

test('setup skill carries the ~/.claude CLAUDE.md guard', () => {
  const text = readFileSync(join(SKILLS_DIR, 'setup-matt-pocock-skills', 'SKILL.md'), 'utf8');
  assert.match(text, /worktree and PR flow/);
});
