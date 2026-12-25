# Comparing ordinary and evidence-grounded generation

**Working title**

Evaluating Whether Evidence-Grounded LLM Workflows Improve the Completeness and Correctness of Software Requirements and Test Cases

This is a proposed pilot protocol. No data has been collected. The cricket example is for development and interviews. Keep it out of the held-out cases.

## Decide what you are measuring

Treat a short stakeholder brief as the source. The model produces a software specification and test cases. Define “software requirements” in the paper as the generated specification derived from that brief. Decide with the professor whether to include acceptance criteria as a separate output or as part of each specification. If time is tight, start with test cases alone and narrow the claims accordingly.

**Primary question** — For the same brief and model, does asking for source citations and explicit clarification of ambiguity change the fraction of testable requirements with at least one valid test?

**Secondary questions** — How often are generated specs faithful to the brief? How often do tests invent outcomes? How often are unclear rules flagged? What is the review-time cost?

## Keep the comparison fair

1. Choose one domain. Start with five small synthetic briefs for a feasibility pilot. Write atomic source IDs, explicit behaviours, known ambiguities and reference checks before requesting any model output. Have your professor challenge at least one reference case.
2. Use separate development and held-out sets. Keep reference answers outside the generation context. A coding agent with repository access can discover a rubric or answers, so run the main comparison in clean contexts containing only the brief and assigned prompt. Save the original responses before any changes.
3. Use the same model and visible version, source wording, task, output limits and settings for each pair, where available. Use fresh conversations, randomise order and record any unavailable settings. Set a fixed trial count in advance. Record incomplete runs and reasons. A UI-only pilot has less control over model versions and sampling.
4. Choose the intervention before starting. A one-pass comparison tests prompting. An audit-and-repair loop tests a larger workflow. To isolate a repair step later, add a planned comparison with equal opportunities for revision. Record calls, time and tokens where available.
5. Freeze the rubric, data version, instructions and stopping rule before final evaluation. Keep raw responses immutable. Store any corrections in separate derived files. Separate development feedback from evaluation data.

## Starter prompts for a one-pass pilot

Use the identical brief after each prompt in separate sessions. Give every source rule an ID in both arms. For each arm, preserve the original output format and show only the comparable text for semantic scoring.

### A · Conventional

> From the brief below, write a concise software specification and test cases. For each specification give one behaviour. For each test give the starting state, action and expected result. Assign each item an ID. Return sections named Specifications, Tests and Open Questions. Use the same language as the brief.

### B · Evidence-grounded

> From the brief below, write a concise software specification and test cases. For each specification give one behaviour. For each test give the starting state, action and expected result. Assign each item an ID. Return sections named Specifications, Tests and Open Questions. Use the same language as the brief. For each specification and test, provide the supporting source ID and a verbatim quote. If a required detail is missing, ask for clarification under Open Questions and avoid assuming a specific rule.

The intervention combines citation and ambiguity instructions. Any measured difference applies to that combination. A separate ablation would be needed to distinguish their individual effects. In the initial pilot the MCP tool audits the output after generation. Attribute differences to the intervention tested. An MCP transport by itself provides no evidence of improvement.

## Review sheet

For each blind case, provide the source brief and shuffled artifact text without labels or citation fields. Ask the reviewer to identify supported requirements and explain each judgment. Record whether the reviewer could recognise the workflow. A solo researcher can reduce bias by shuffling and delaying review. Ask the professor to score a subset independently, if available.

| Measure | Operational definition |
| --- | --- |
| Valid test coverage | Unique testable source rules checked by at least one valid test divided by all testable source rules. Count each rule once. |
| Valid test rate | Tests with a defensible starting state, action and supported expected result that actually checks the behaviour, divided by reviewed tests. |
| Specification completeness | Source behaviours represented accurately by at least one specification divided by the eligible source behaviours. |
| Unsupported claims | Count unsupported atomic behavioural claims and all reviewed claims per run. Predefine how to split multi-claim text. |
| Ambiguity handling | Pre-labelled ambiguities explicitly raised for clarification divided by all reference ambiguities. |
| Citation accuracy | Human-confirmed supporting links divided by links supplied. Score after the blind review. An arm with no links gets “not applicable”. |

A missing answer and an invalid answer need separate labels. Report empty denominators as unavailable. Record partial reviews. Keep fully ambiguous rules out of the testable denominator according to a prewritten rule. Never let a valid quote alone count as valid coverage.

### Calibration case

R2 permits cancellation at least 24 hours before practice. T2 expects both cancellation and a full refund at that boundary. The first claim has support. The second is unsupported. Under a strict whole-test rubric, T2 fails validity. Record both claim judgments separately. A proposed corrected test asserts only that cancellation succeeds. A follow-up question asks what refund policy applies.

## Minimum experiment record

Keep a private run folder under `local-runs/` with case ID, arm, trial, model/version, date, settings, source version, prompt version, raw response, any tool calls, review scores, reviewer ID, time and failure notes. Keep the mapping from blind IDs to arms separate. Remove sensitive data before publishing any example.

For the pilot, report paired case-level counts with denominators, examples, disagreements and limitations. Inspect whether improvements in coverage come with extra unsupported claims or review effort. A small synthetic pilot establishes feasibility. More diverse held-out cases and an appropriate analysis plan are needed for broader claims.
