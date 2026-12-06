# Reasoning Patterns

Prompt patterns for reasoning and cognitive framing. Each one is a reusable prompt template. Replace the text in `[brackets]` with your own details.

Later use: build these into Claude projects, skills or agents.

## Types and techniques

Each pattern has a **type** (what it is for) and a **technique** (how it gets Claude to reason).

**Types**

- **Stress-testing:** find what breaks before it breaks.
- **Perspective-widening:** bring in views or facts you do not have yet.
- **Diagnosis:** separate symptoms from root causes.
- **Planning:** turn a goal into ordered steps.
- **Decision-making:** choose between options on stated criteria.
- **Explanation & learning:** make something understood, by you or by others.

**Techniques**

- **Role:** Claude takes on a persona.
- **Frame:** Claude reasons from an imagined position.
- **Structure:** a fixed output shape forces rigor.

Use the type to decide *when* an agent applies a pattern. Use the technique to decide *how* to write it into a skill.

## Index

| # | Pattern | Type | Technique | Use it to |
|---|---------|------|-----------|-----------|
| 1 | The Devil's Advocate | Stress-testing | Role + Structure | Stress-test a plan |
| 2 | The Expert Panel | Perspective-widening | Role + Structure | See a question from competing views |
| 3 | The Reverse Engineer | Planning | Frame | Turn a goal into a first step |
| 4 | The Gap Finder | Explanation & learning | Structure | Find holes in what you know |
| 5 | The Pre-Mortem | Stress-testing | Frame + Structure | Spot failure causes early |
| 6 | The Interviewer | Perspective-widening | Role | Clarify a task before solving it |
| 7 | The Simplifier | Explanation & learning | Structure | Understand a concept at several levels |
| 8 | The Decision Matrix | Decision-making | Structure | Compare options against priorities |
| 9 | The Editor | Explanation & learning | Role + Structure | Tighten a draft and learn from the edits |
| 10 | The 80/20 | Planning | Structure | Learn a skill fast |
| 11 | The Pyramid Principle | Explanation & learning | Structure | Frame and explain a problem with one answer |
| 12 | The 5 Whys | Diagnosis | Frame + Structure | Separate a symptom from its root cause |
| 13 | The Steelman | Perspective-widening | Role + Structure | Find where two sides' assumptions diverge |
| 14 | The Mental Model Translator | Explanation & learning | Role + Structure | Reframe one problem for different audiences |
| 15 | One-Way vs. Two-Way Doors | Decision-making | Structure | Break analysis paralysis |
| 16 | Expected Value & Sensitivity | Decision-making | Structure | Weigh bets under uncertainty |
| 17 | Second-Order Consequences | Stress-testing | Frame + Structure | Catch side effects across 3 time horizons |
| 18 | Kill Criteria | Decision-making | Structure | Set binary exit triggers before you commit |

## 1. The Devil's Advocate

> Here's my plan: [paste]. Argue against it like a smart competitor who wants me to fail. Give me the 3 weakest assumptions, how each one breaks, and the early warning sign for each.

## 2. The Expert Panel

> Answer [question] as 3 experts who disagree: a [role], a [role] and a [role]. Let them debate. Then tell me where they agree and what I should actually do.

## 3. The Reverse Engineer

> My goal is [goal]. Work backward from it. What has to be true one step before? And the step before that? Keep going until you reach something I can do today.

## 4. The Gap Finder

> Here's what I know about [topic]: [notes]. Don't explain the topic to me. Tell me what I'm missing, what I've got wrong, and the one question that would teach me the most.

## 5. The Pre-Mortem

> It's 6 months from now and [project] failed. Write the post-mortem. List the 5 most likely causes, ranked by probability, and one cheap fix for each that I can start this week.

## 6. The Interviewer

> Before you help with [task], ask me 10 questions a world-class consultant would ask. Ask them one at a time and wait for each answer. Then give me your recommendation.

## 7. The Simplifier

> Explain [concept] 3 ways: to a 12-year-old, to a smart outsider and to an expert. Then give me one analogy I'll still remember next month.

## 8. The Decision Matrix

> I'm choosing between [A], [B] and [C]. My priorities: [list]. Score each option 1–10 on every priority and show the math. Then tell me what would have to change for the loser to win.

## 9. The Editor

> Rewrite this for [audience]: [draft]. Cut 30% and keep my voice. Then list every change you made and why, so I learn from it instead of just copying it.

## 10. The 80/20

> I want to get good at [skill] in 30 days. Which 20% of it gets 80% of the results? Give me a daily plan, a way to measure progress and the mistake most beginners make.

## 11. The Pyramid Principle

> Synthesize this context using the Pyramid Principle: [paste notes/data]. Lead with the single governing answer in 2 sentences. Support it with 3 mutually exclusive, collectively exhaustive (MECE) arguments. Put the raw evidence under each argument. Cut any background that doesn't directly support the answer.

## 12. The 5 Whys

> Here is the symptom we're seeing: [problem]. Walk down a 5-Whys causal chain to separate surface symptoms from the structural root cause. At each level, state what evidence would prove or falsify that cause before moving deeper.

## 13. The Steelman

> Explain [problem/proposal] from two opposing camps: [Team A] and [Team B]. First, write the strongest possible "Steelman" case for each side, making each argument better than they would make it themselves. Then identify the exact underlying assumption where their models of reality diverge.

## 14. The Mental Model Translator

> Translate this problem for 3 audiences: [Audience 1], [Audience 2], and [Audience 3]. For each, reframe the problem strictly in terms of the metric they are measured on, what breaks if we do nothing, and the one analogy from their domain that makes it click.

## 15. One-Way vs. Two-Way Doors

> Evaluate this decision: [decision + options]. Classify each component as a One-Way Door (irreversible/high switching cost) or a Two-Way Door (cheap to reverse). For Two-Way Doors, give me the fastest 48-hour test. For One-Way Doors, identify the single piece of information worth delaying the decision to get.

## 16. Expected Value & Sensitivity

> Model [Option A] vs. [Option B] as probabilistic bets. Estimate the best-case, base-case, and worst-case outcomes for each, assign rough probabilities, and highlight any asymmetric downside (ruin risk). Tell me which single variable shifts the expected value the most if my estimate is off by 30%.

## 17. Second-Order Consequences

> Trace the consequences of choosing [option] across three horizons: 10 days (immediate friction), 10 months (workflow/incentive shifts), and 10 quarters (structural lock-in). Highlight any second-order effect where solving today's bottleneck creates a worse bottleneck downstream.

## 18. Kill Criteria

> I am leaning toward [decision]. Before I commit, define 3 objective Kill Criteria: observable metrics or events within the next [timeframe] that would prove this decision was wrong and force us to pivot. Make them binary so I can't rationalize them away later.
