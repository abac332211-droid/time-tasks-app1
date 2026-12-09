# Workstream A — Parser resource limits proposal (2026-12-08)

**Status: PROPOSAL ONLY / NOT COORDINATOR-APPROVED / NOT IMPLEMENTED.** None of the new bounds below may be treated as normative until the coordinator approves them and they are merged into the Data Contract and Field Map under one exact package SHA.

## Existing limits already in the draft

| Constraint | Current draft/source value | Status |
|---|---:|---|
| Complete outer envelope | 1,900,000 bytes | Existing Data Contract policy |
| Authenticated inflated payload | 10,485,760 bytes (10 MiB) | Existing Data Contract policy |
| Uncompressed/compressed ratio | 64:1 | Existing Data Contract policy |
| Credit Ledger | 10,000 rows; 10,001 reject | Existing Data Contract |
| FocusSessions | 500 rows; 501 reject | Source maximum in Field Map |
| `settings.lastRecurringDates` | 500 object keys | Existing Field Map |
| `tasks.name` | 4,096 UTF-8 bytes | Existing Field Map |
| Tags | 64 per task; 128 UTF-8 bytes/tag | Existing Field Map |

## Additional proposed generic parser limits

| Constraint | Proposed maximum | Boundary |
|---|---:|---|
| JSON nesting depth (root counts as 1) | 16 | 16 accept / 17 reject |
| Members per object | 64 | 64 accept / 65 reject; the 500-key recurring-date map is an explicit schema exception |
| One property key | 64 UTF-8 bytes | 64 accept / 65 reject |
| One generic string value | 8,192 UTF-8 bytes | 8,192 accept / 8,193 reject; smaller path caps override |
| Aggregate UTF-8 bytes of all keys and string values | 6,291,456 (6 MiB) | exact accept / +1 reject |
| Object instances | 40,000 | exact accept / +1 reject |
| Total object members | 250,000 | exact accept / +1 reject |
| Total array elements across all arrays | 70,000 | exact accept / +1 reject |
| String values | 100,000 | exact accept / +1 reject |
| JSON number token | 64 ASCII bytes | 64 accept / 65 reject before numeric conversion |

## Proposed collection cardinalities

| Array / collection | Maximum | Basis and qualification |
|---|---:|---|
| tasks | 10,000 | New cap aligned with maximum Ledger operation scale; not an existing source hard maximum |
| dailyLogs | 3,650 | New policy assuming 10 years at one entry/day; requires product retention approval |
| creditOperations | 10,000 | Existing contract maximum |
| focusSessions | 500 | Source maximum in Field Map |
| projects | 10,000 | New cap; constrained by total arrays, object and byte budgets |
| thoughts | 10,000 | New cap; constrained by total arrays, object and byte budgets |
| mentalInbox | 10,000 | New cap; constrained by total arrays, object and byte budgets |
| tags per task | 64 | Existing Field Map |
| tag text | 128 UTF-8 bytes | Existing Field Map |
| checklist items per task | 32 | New proposed cap |
| checklist item text | 1,024 UTF-8 bytes | New proposed cap |

The per-array maxima are not simultaneously additive: the global 70,000-item cap, 40,000-object cap, 250,000-member cap, 6 MiB text/key budget and 10 MiB inflated-payload cap all apply first. A validator must count incrementally while parsing, not materialize an unbounded object graph and inspect it afterward.

## Proposed path-specific text bounds

| Path | Proposed maximum | Encoding / evidence |
|---|---:|---|
| tasks.name | 4,096 | UTF-8 bytes; already recorded in Field Map |
| tasks.tags[*] | 128 | UTF-8 bytes; already recorded in Field Map |
| tasks.checklist[*].text | 1,024 | UTF-8 bytes; new |
| projects.name | 200 | UTF-16 code units; current UI/fixture bound, formalize as policy |
| projects.description | 1,000 | UTF-16 code units; new Cloud allowlist cap, fixture reaches it |
| thoughts.text | 2,000 | UTF-16 code units; fixture reaches it |
| mentalInbox.text / next | 500 each | UTF-16 code units; fixture reaches each |
| dailyLogs.bufferUsed / mentalTask / mentalNext | 4,096 each | UTF-8 bytes; new |
| focusSessions.taskName | 4,096 | UTF-8 bytes; new |

A supplementary Unicode scalar occupies two UTF-16 code units. UTF-8 byte caps are applied after strict decoding and before copying strings into the application model. Raw invalid UTF-8, BOM, lone surrogate escapes and duplicate object names must reject independently of these resource caps.

## Memory / runtime rationale (analytical, not measured)

The current large candidate fixture (3,895,014 JCS bytes) measured: depth 8; 11,123 object instances; 134,585 object members; 11,115 array elements; 57,603 string values; 2,956,714 UTF-8 bytes across keys and string values; maximum object 20 members; largest string 2,531 UTF-8 bytes.

A deliberately conservative planning estimate is:

| Component | Bytes |
|---|---:|
| Inflated JSON input | 10,485,760 |
| Decoded keys + strings estimate | 12,582,912 |
| Object member slots (250,000 × 48 bytes) | 12,000,000 |
| Object headers (40,000 × 64 bytes) | 2,560,000 |
| Array references (70,000 × 8 bytes) | 560,000 |
| Canonical output buffer | 10,485,760 |
| Inflate/parser scratch allowance | 2,097,152 |
| **Analytical total** | **50,771,584 bytes (48.42 MiB)** |

Proposed measured acceptance targets (NOT measured): parser/transform temporary working set <=64 MiB; Node heap-used delta <=96 MiB; process RSS delta <=128 MiB. On Node 24.23.0 measure after warm-up and record heapUsed, external, arrayBuffers, RSS, per-stage wall time and p50/p95; measure Kotlin/Android separately on the minimum supported device. Streaming inflate and incremental counters are required. Never hold unauthenticated plaintext for application use; GCM output stays private until authentication succeeds.

The 64 MiB analytical work budget excludes runtime baseline/allocator overhead; the 96 MiB heap and 128 MiB RSS targets are separate observed-delta acceptance targets. These numbers are candidate engineering limits, not measured claims or proven device fit.

## Execution status

The accompanying CSV contains exactly 64 boundary cases. All are **NOT RUN**. Existing duplicate-key, malformed UTF-8, noncanonical Base64, AAD/nonce/tag tamper, gzip concatenation/trailing bytes, CRC/ISIZE, 10 MiB and 64:1 rejection tests are also NOT RUN in the target Node 24.23 parser. No Node/Kotlin/Android parser implementation is included in this documentation update.
