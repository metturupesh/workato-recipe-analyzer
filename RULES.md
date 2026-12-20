# How to interpret a review

RecipeLens walks the trigger and nested `block` arrays in file order. It assigns a one-based review number to each step. These numbers can differ from native editor line numbers. Use the path under **Documentation** to locate the step in the decoded trigger.

The report includes disabled steps for orientation. Steps with `skip: true`, `skip: "true"`, `disabled: true` or `enabled: false` and their children are excluded from active checks. A recipe with no enabled action, call or stop still receives an empty-recipe finding.

## Scoring

Start at 100 and subtract points for each match. The minimum score is zero. The weights are project defaults and have no official Workato meaning. In the original example, one high finding, two medium findings and two low findings deduct 12 + 12 + 4 points.

| Level | Points per match | Rule ID | Review question |
| --- | ---: | --- | --- |
| High | 12 | `credential` | Does a password, token, key or authorization field contain a literal? Check managed connections and rotate real exposed secrets. |
| Medium | 6 | `endpoint` | Is the service hostname or endpoint tied to an environment? |
| Medium | 6 | `unguarded` | Should a write or HTTP request outside a recognized monitor have an error path? |
| Medium | 6 | `noCatch` | Does the monitor have one enabled final error branch? |
| Medium | 6 | `emptyCatch` | Does the error branch have any enabled recovery steps? |
| Medium | 6 | `badCatch` | Does an error branch occur outside a monitor or in the wrong position? |
| Medium | 6 | `loopEnd` | Does a repeat block end in an enabled while condition? |
| Medium | 6 | `duplicate` | Do multiple active steps share a UUID? |
| Medium | 6 | `empty` | Is there at least one enabled action, call or stop? |
| Low | 2 | `perItem` | Could a connector inside a loop use a batch action or a shared lookup? |
| Low | 2 | `destination` | Is the notification recipient or channel fixed? |
| Low | 2 | `identifier` | Could a folder, table, list or other fixed ID change in another workspace? |
| Low | 2 | `unknown` | Does the export contain a step type the analyzer does not recognize? |

## Boundaries

- Credential and configuration checks examine structured step inputs. They recognize a set of field names, header name/value objects, and a few common literal patterns. They do not parse arbitrary code, quoted JSON inside text fields or general formulas. An interpolated path can still have a fixed hostname.
- A monitored block is a `try` with one enabled final `catch` child containing an enabled step. Empty, disabled or misplaced branches are reported. Recovery actions do not recursively require their own monitor. Other representations and global monitoring can produce false positives.
- Loop findings use nesting under `foreach`, `repeat`, `repeat_while` or `while`. Repetition can be intentional. No task counts, timings or rate limits are measured.
- Names of likely writes are matched against a verb list. A connector can use different names. The tool does not check connector schemas, runtime permissions, formula types, data mappings, or outcomes.
- Read one file of up to 5 MiB, with at most 1,000 steps, 48 nested step levels, 32 input levels, 100,000 input nodes and 3,000 findings. Above these limits, select a smaller example. Invalid files do not replace an open review.
- In a field path, `field_2` means the second key at that object level. Only recognized field labels are exposed. The JSON report schema version is 1. Reports contain no raw input objects.
