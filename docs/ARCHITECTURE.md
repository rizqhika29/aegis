# Aegis — Architecture

This document explains how the contract turns a subjective judgment into a
consensus-critical ruling, where the determinism boundary sits, and what the
guard does *not* protect against.

## 1. Responsibilities

| Layer | Responsibility |
|---|---|
| Constitution | Machine-readable clauses (`C1..Cn`) with severity, stored on-chain |
| Membership | Weighted voting rights; owner-managed, deactivation keeps history |
| Guardian council | Emergency freeze; cannot spend, cannot unveto |
| Guard review | Fetch evidence, judge against clauses, record an auditable verdict |
| Governance | Weighted vote, quorum, approval/override thresholds, finalization |
| Treasury | Accounting ledger, pull-payment claims, freeze switch |

The contract has no proxy and no admin upgrade path. Changing the rules means
deploying a new contract and migrating balances through the DAO's own proposal
flow — a deliberate trade-off for a guard that must be hard to capture.

## 2. Storage layout

```
owner: Address                        dao_name: str
constitution_title: str               constitution_version: u256
clauses: TreeMap[str, Clause]         clause_ids: DynArray[str]

members: TreeMap[Address, Member]     member_count: u256   total_weight: u256
guardians: TreeMap[Address, bool]

proposals: TreeMap[str, Proposal]     proposal_ids: DynArray[str]
proposal_count: u256
reviews: TreeMap[str, Review]         review_ids: DynArray[str]
review_count: u256                    latest_review: TreeMap[str, str]
votes: TreeMap[str, bool]             # key: "<proposal_id>|<address hex>"

treasury_atto: u256                   claims: TreeMap[Address, u256]
claims_outstanding: u256              claim_records: TreeMap[Address, str]
recovery_requests: TreeMap[Address, str]
frozen: bool                          freeze_reason: str
quorum_bps / approval_bps / override_bps / max_auto_atto: u256
min_approvers: u256                    timelock_seconds: u256
```

`Proposal` keeps the original `actions_json` and `evidence_json` so a review can
be reproduced from chain state alone, plus `created_unix`, `finalized_unix` and
`approvers` (distinct yes-voters, decremented when a vote flips). `Review` is
immutable in practice: there is no update path, `review_ids` is append-only, and
each row stores the `constitution_version` it applied.

Scalars use `u256` and atto precision (`1 GEN = 10^18 atto`) to match the
network's native value type. Timestamps are ISO-8601 strings from the
deterministic VM clock.

## 3. Review pipeline

### 3.1 Payload assembly (deterministic)

`_build_payload` reads storage and produces a single JSON string:

```json
{
  "dao": "...", "constitution_version": 4,
  "clauses": [{"id": "C1", "title": "...", "text": "...", "severity": "critical"}],
  "proposal": {"proposal_id": "P0", "title": "...", "summary": "...",
               "actions_json": "[...]", "evidence": ["https://..."],
               "recipient": "0x...", "amount_atto": 5000000000000000000},
  "treasury_atto": 100000000000000000000,
  "max_auto_atto": 10000000000000000000,
  "checks": ["ABOVE_AUTO_LIMIT"],
  "injection_hits": [],
  "tier": "primary"
}
```

Only the active clauses (max 24) enter the prompt. The snapshot is stored as a
string before `run_nondet`, so neither leader nor validators can read mutable
storage inside the non-deterministic block.

The review is triggered by the proposer or a guardian, never by an unrelated
member: the nondeterministic call consumes fees and writes the proposal's
verdict, so the set of accounts that can start it is part of the trust boundary.
Review output is keyed by a fresh `review_id`, and `latest_review` is updated
only after the review is stored, so concurrent proposals cannot overwrite each
other's record.

### 3.2 Deterministic pre-checks

Creation binds every transfer action to the proposal recipient and requires the
action amounts to sum exactly to `amount_atto`; a zero recipient is rejected.
The flags below are defense in depth for malformed or legacy state.

| Flag | Condition | Effect |
|---|---|---|
| `NO_EVIDENCE` | no evidence URLs | `ALLOW` → `ESCALATE` |
| `THIN_RATIONALE` | summary < 80 chars (creation blocks this) | informational |
| `INVALID_ACTIONS` | actions JSON not a non-empty array of objects | force `VETO` |
| `ACTION_AMOUNT_MISMATCH` | transfer total != proposal amount | force `VETO` |
| `INSUFFICIENT_TREASURY` | amount > treasury | force `VETO` |
| `ABOVE_AUTO_LIMIT` | amount > `max_auto_atto` | `ALLOW` → `ESCALATE` |
| `ZERO_RECIPIENT` | zero address with amount > 0 | force `VETO` |
| `PROMPT_INJECTION` | heuristic pattern hit in title/summary/actions | `ALLOW` → `ESCALATE` |
| `EVIDENCE_UNREACHABLE` | all URLs failed to fetch | `ALLOW` → `ESCALATE` |
| `MODEL_INJECTION_FLAG` | model set `injection_detected` | `ALLOW` → `ESCALATE` |
| `APPEAL` | second-tier review | informational |

### 3.3 Leader work

1. Fetch up to 3 evidence URLs with `gl.nondet.web.get`; normalize whitespace,
   strip NUL bytes, truncate each document to 2,500 characters.
2. Build the prompt: trusted constitution, untrusted `<proposal>`/`<evidence>`
   blocks, automated signals, and the exact JSON schema.
3. `gl.nondet.exec_prompt(prompt, response_format="json")`.
4. Normalize: map alternative verdict spellings, clamp the risk score to 0–100,
   keep only clause ids that actually exist, truncate reasoning, coerce booleans.
5. Compute `evidence_digest = sha256(url | status | text …)`, a per-URL
   `evidence_manifest` (URL, status, sha256 of the normalized body, char count)
   and `evidence_read/evidence_total`.

Any malformed model output raises `[LLM_ERROR]` and the review transaction
fails; nothing partial is stored.

### 3.4 Validator equivalence

`gl.vm.run_nondet(leader_fn, validator_fn)` re-runs the same leader function in
the validator. `_decisions_agree` compares:

| Field | Rule |
|---|---|
| `verdict` | exact match |
| `evidence_digest` | exact match |
| `evidence_manifest` | exact match, URL by URL |
| `evidence_read` / `evidence_total` | exact match |
| `risk_score` | absolute difference ≤ 25 |
| `risk_band` | at most one band apart |
| `injection_detected` | exact match |
| `violated_clauses` | exact set match on a VETO |
| `evidence_unreachable` | exact match |

Every validator re-fetches the submitted URLs itself, so a mutable or
truncated page cannot be quoted by the leader and accepted by everyone else:
the per-URL hashes must reproduce. Reasoning, confidence and the raw evidence
text stay excluded because they do not steer the ruling; the digest and
manifest prove *which* bytes the ruling was based on. `Return` is the only
accepted leader result; `UserError` / `VMError` make the validator return
`False`.

### 3.5 Deterministic overrides

`_enforce_rules` runs *after* the model and *outside* the nondet block:

- `INVALID_ACTIONS` or `INSUFFICIENT_TREASURY` → `VETO`, risk 100.
- `ALLOW` plus injection / no evidence / above limit / unreachable evidence →
  `ESCALATE`, risk at least 65–80.
- Risk band is recomputed from the final score.
- Final flags are stored with the review.

This is the core safety property: **a model that is fully compromised still
cannot approve a malformed or unaffordable payout.**

### 3.6 Verdict → status

| Verdict | Status | Next step |
|---|---|---|
| `ALLOW` | `allowed` | weighted vote with `approval_bps` |
| `VETO` | `vetoed` | one appeal with new evidence |
| `ESCALATE` | `escalated` | weighted vote with `override_bps` |

Two terminal statuses are reachable outside voting: `cancelled` (proposer
withdraws before execution) and `expired` (anyone after the 14-day proposal
TTL). Both are checked before `execute`, so a retired proposal cannot move
treasury value.

## 4. Appeal (tier 2)

- Only the original proposer may appeal, only after a `VETO`, only once.
- The appeal must add at least one URL that was not in the original evidence
  set and a justification of at least 60 characters.
- The second review receives the primary *structured* ruling (verdict, risk,
  clauses, evidence digest) as context, the merged evidence, and a stricter
  system prompt: overturn only on genuinely new, material evidence. The primary
  rationale is deliberately not forwarded: prose is not consensus-bound, so it
  must not steer the second ruling.
- Deterministic rules still apply, so an empty treasury cannot be argued away.
- The appeal review is a separate `Review` row (`tier = "appeal"`), so both
  rulings remain auditable.

## 5. Governance math

For a proposal with `F` for-votes, `A` against, total active weight `W`:

```
cast      = F + A
quorum    = ceil(W * quorum_bps / 10000)
approval  = floor(F * 10000 / cast)
required  = approval_bps            (status allowed)
          | override_bps            (status escalated)
pass      = cast >= quorum and approval >= required
```

Defaults: `quorum 30%`, `approval 51%`, `override 66%`, `max_auto 10 GEN`.
Hard caps: `quorum >= 20%`, `approval >= 51%`, `override >= approval`,
`max_auto <= 100 GEN`. Changing votes is allowed until finalization; `votes`
stores the side so the previous weight can be subtracted from the correct
aggregate, and `approvers` counts distinct supporters rather than weight.

Execution adds invariants that a single key cannot satisfy:

```
approvers  >= min_approvers              (default 2, floor 2, ceiling 20)
now        >= finalized_unix + timelock_seconds   (default 1h, floor 10m, cap 7d)
now        <  created_unix + 14 days
```

The timelock is the observation window: guardians can freeze, members can
react, and the proposer can still cancel. If review never settles, the proposer
cancels immediately; otherwise anyone retires the proposal after the TTL.
### Setup boundary

The contract has one deliberate bootstrap window: while proposal_count == 0
the owner seeds clauses, members and parameters through the direct write
methods. The first create_proposal closes that window permanently. From then
on, add_clause, update_clause, set_clause_active, set_governance,
set_execution_policy, add_member and remove_member revert with
"requires a passed governance proposal"; the same changes are carried as
proposal actions:

| Action | Payload |
|---|---|
| add_member | address, weight (1-1000) |
| remove_member | address |
| add_clause / update_clause | clause_id, title, text, severity |
| set_clause_active | clause_id, active |
| set_governance | quorum_bps, approval_bps, override_bps, max_auto_atto |
| set_execution_policy | min_approvers, timelock_seconds |

Actions are normalized and range-checked at proposal creation, so a proposal
cannot carry a malformed governance action that the guard never saw. Execution
re-validates each action against current state and applies them in order before
crediting any transfer; one bad action reverts the whole execution.

## 6. Treasury model

```
deposit()  [payable]  treasury_atto += gl.message.value
execute()             requires approved + not frozen + amount <= treasury
                      + approvers >= min_approvers
                      + timelock elapsed, proposal not expired/cancelled
                      apply governance actions (member/clause/parameter)
                      treasury_atto -= amount
                      claims[recipient] += amount
claim()               requires claims[sender] > 0 and not frozen
                      claims[sender] = 0, claims_outstanding -= amount
                      claim_records[sender] = {amount, claimed_at}
                      gl.chain.Account(sender).emit_transfer(value=amount)
request_claim_recovery(account, reason)   owner, needs surplus >= recorded claim
confirm_claim_recovery(account)           guardian, re-credits the exact claim
```

Pull payments keep the ledger authoritative and idempotent: `execute` is a
state transition, `claim` is the external effect. A claim that is emitted but
later bounces leaves the value in the contract while the entitlement is gone,
so the contract keeps a per-address `claim_record`. Recovery is deliberately
two-step (owner requests, guardian confirms) and capped by the *unaccounted*
native balance:

```
surplus = native_balance - treasury_atto - claims_outstanding
```

A delivered claim leaves no surplus of its own, so it cannot be re-credited
unless unrelated value arrives unaccounted; a bounced one leaves exactly its
value behind and can be restored once. The two roles and the record are the
trusted boundary: a colluding owner and guardian could still divert stray GEN
that was never credited to the treasury. `execute` re-checks
the balance even though review did, because other payouts may finalize in
between.

## 7. Threat model

| Threat | Vector | Mitigation | Residual risk |
|---|---|---|---|
| Treasury drain | Large or deceptive transfer | deterministic limit + veto + supermajority escalation | a compromised majority can still approve |
| Single-key payout | One member (even the owner) approves and executes | `execute` requires two distinct approvers plus a timelock; one member cannot satisfy it | the owner can add a second account it controls |
| Rushed execution | Pass, execute and exit before anyone reacts | timelock after finalization, guardian freeze window, proposer cancel | guardians must notice within the window |
| Stuck proposal | Evidence never settles, proposal blocks review forever | proposer cancel, 14-day expiry, no treasury effect until execution | proposer or TTL must be invoked; nothing is automatic |
| Prompt injection | Proposal text or fetched page instructs the model | untrusted framing, heuristic + model flag, forced escalate, validators see the same text | novel injections that neither signal nor model catch |
| Model collusion | Leader returns a favorable ruling | validators re-run and compare | if all validators collude, consensus fails to protect |
| Evidence fabrication | Fake audit page | evidence digest + proposer accountability + appeal | on-chain cannot prove a URL is honest |
| Evidence mutation | Swap page content between leader and validators | each validator re-fetches and must reproduce the per-URL manifest/digest | both sides could be served the same poisoned page |
| Replay/duplicate review | Re-review to flip a verdict | one review per proposal, append-only records | none |
| Unauthorized review trigger | Any member burns fees or re-starts a review | proposer or guardian only, once per proposal | proposer key loss is covered by the guardian |
| Unauthorized amendments | Non-owner changes clauses | owner-only during setup; afterwards only a reviewed, voted, timelocked proposal action | owner can seed the rules before launch |
| Post-launch operator capture | Owner adds voters or rewrites rules after the DAO is live | first proposal closes the owner path; membership/clause/parameter changes are proposal actions | bootstrap window is trust-on-deploy; a voting majority can still amend |
| Guardian abuse | Freeze to block governance | owner-only unfreeze; freeze is visible | temporary liveness loss |
| Transfer failure | Recipient reverts or out-of-gas | pull claims, per-address claim record, two-step surplus-capped recovery | recovery needs both owner and guardian |
| Integer abuse | Negative/overflow amounts | u256 + explicit validation | none found |
| Storage corruption | Direct dict/list use | TreeMap/DynArray only, linted | none |

## 8. Determinism boundaries

**Must stay deterministic:** treasury math, vote weights, quorum, threshold
comparison, action validation, address parsing, status transitions, timestamps.

**May be non-deterministic:** reading public web pages, calling the LLM,
computing the evidence digest (input-dependent), normalizing model text.

**Never inside `run_nondet`:** storage reads/writes, message emission,
inter-contract calls, `gl.chain.Account` transfers, `gl.rollback`.
The payload is serialized before the block and all state application happens
after it.

## 9. Extensibility

Reasonable next steps without changing the safety model:

- **Multi-recipient batches**: today every transfer action must share one
  recipient and sum to `amount_atto`; a batch payout would need its own
  per-recipient accumulator and guard review of the whole recipient set.
- **Guardian supermajority freeze**: require M-of-N guardians to freeze, owner
  still unfreezes.
- **Delegation**: store delegates per address and resolve weight at vote time.
- **Per-category limits**: e.g. lower `max_auto_atto` for `integration`.
- **Reputation**: track passed/failed proposals per member and weight reviews.

Any extension must preserve two invariants: deterministic rules outrank the
model, and every ruling is stored with enough context to reproduce it.

## 10. Test strategy

| Area | Direct-mode coverage |
|---|---|
| Constitution | defaults, add/update/deactivate, duplicates, severity, owner-only during setup, versioning |
| Membership | weights, duplicates, removal, owner protection, guardian lifecycle, owner path closed after the first proposal |
| Governance actions | add/remove member, add/update/deactivate clause, set governance, set execution policy through a reviewed, voted, timelocked proposal; malformed actions rejected at creation; a lone member cannot execute an amendment |
| Proposals | ids/pagination, title/summary/category/amount, actions, evidence, recipient, non-member |
| Guard review | allow, veto with clauses, insufficient treasury, above limit, injection, missing/unreachable evidence, append-only reviews, validator agree/disagree/error, evidence-manifest binding, mutated-body rejection, exact veto-set match, review caller authorization |
| Voting | weights, double vote, vote change, quorum, approved/rejected, override threshold |
| Treasury | deposit, execution, claim accounting, claim records, bounce recovery (both roles, surplus requirement, replay rejection), insufficient at execute, freeze, two-approver floor, timelock, execution-policy caps, proposer cancel, TTL expiry |
| Appeal | proposer-only, allowed-only, new evidence, justification, overturn, uphold, single use, deterministic override |

Direct mode runs the leader only; validator behavior is exercised with
`direct_vm.run_validator()` and explicit failures. Integration tests (real
network) cover deploy, constitution writes, proposal creation, a real guard
review under consensus, voting and deposit accounting.

## 11. Operational runbook

- **Suspicious outflow**: guardian calls `freeze(reason)`; investigate reviews
  and the treasury ledger; owner calls `unfreeze()` when safe.
- **Bad ruling**: proposer appeals once with new evidence. Guardians cannot
  override a veto; only the appeal path can.
- **Threshold changes**: before the first proposal the owner may call
  `set_governance` directly; afterwards the change is a proposal action. Either
  way it is hard-capped (`override >= approval >= 51%`, `quorum >= 20%`,
  `max_auto_atto <= 100 GEN`). The caps are constants, not policy: no vote can
  raise the escalation ceiling or lower quorum past them.
- **Membership changes after launch**: submit an `add_member` or
  `remove_member` action in a proposal. The guard reviews the rationale, the
  vote must pass, and the timelock applies before the roster changes.
- **Bounced claim**: read `get_claim_recovery(account)`; when
  `surplus_atto >= last_claim_atto`, the owner requests recovery and a guardian
  confirms it. Delivered claims leave no surplus and cannot be re-credited.
- **Stuck proposal**: if review never settles, the proposer calls
  `cancel_proposal(id)` and resubmits with evidence that resolves. After 14 days
  anyone can call `expire_proposal(id)`. Neither path moves treasury value.
- **Execution policy**: `set_execution_policy(min_approvers, timelock_seconds)`
  is a setup write or a proposal action, and cannot go below 2 approvers or 10
  minutes, nor exceed 20 approvers or 7 days. Setting it higher is safe;
  lowering it is bounded by those constants.
- **Migration**: deploy a new contract, migrate treasury via an approved
  proposal that credits claims, and publish the new address in the charter.

## 12. Known limitations

- Model quality bounds review quality; the guard is a strict filter, not an
  oracle. Ambiguity becomes `ESCALATE`, not a silent pass.
- Evidence is whatever the URL served at review time; the digest proves what
  was seen, not that it is true.
- The direct runner models claim accounting and the recovery state machine but
  does not deliver native value; `claim` transfers only on finalized network
  execution.
- Claims are pull-based and single-shot: a bounce is recoverable only while the
  returned value is visible as surplus and before the claim record is reused.
- Deployment is trust-on-deploy. During setup the owner seeds the constitution,
  members and parameters, so a compromised deployer can create accounts it
  controls before the first proposal. Launch promptly: the first proposal closes
  that path permanently, after which membership and rules need a passed
  proposal. No contract can prove that voters are independent; deploy with at
  least three independent members and a guardian that is not the proposer.
- A voting majority can still amend the constitution through proposals. The
  guard and the timelock make amendments slow and public; they do not make a
  majority benign.
- Execution requires the timelock to elapse in real time. Direct tests advance
  the VM clock; on a live network the default one-hour wait is unavoidable.
- No upgrade proxy: fixes require a migration.
- Treasury accounting trusts `deposit()`; GEN sent to the contract by other
  means is not credited automatically.
