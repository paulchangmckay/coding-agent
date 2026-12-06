# Reasoning Patterns

Prompt patterns for reasoning and cognitive framing. Each one is a reusable prompt template. Replace the text in `[brackets]` with your own details.

Later use: build these into Claude projects, skills or agents.

## Types and techniques

Each pattern has a **type** (what it is for) and a **technique** (how it gets Claude to reason).

**Types**

- **Stress-testing:** find what breaks before it breaks.
- **Perspective-widening:** bring in views or facts you do not have yet.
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
