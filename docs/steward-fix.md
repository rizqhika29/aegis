# Steward Fix - Aegis DAO Guard

**Date:** 2026-12-01  
**Corrected contract:** `contracts/dao_guard.py`  
**Fix commit:** `f6e93cb1fc1d17838f82226c72c183f471f7f256`  
**Corrected contract deployed (studionet, test):** `0x5e05d72f40C6E7ffc22A00F7578eCFa741c40e18` (deploy tx `0x0a93631c304393c55c4bcafeee2f4259f38d2e64d5ca664cedcf24374a9b6af0`, `FINISHED_WITH_RETURN`)

## Steward request

> Please prevent silent policy/evidence omission: enforce the supported active-clause limit or review every active clause, and ensure fresh appeal URLs are actually fetched when the original evidence slots are full. Enforce the proposal expiry limit directly in execute, and link the corrected contract with checks for excess clauses, a full-slot appeal and an expired approved proposal.

## Issues and fixes

### 1) Silent active-clause omission

**Issue**  
`_build_payload` capped reviewed clauses at `MAX_CLAUSES_IN_PROMPT = 24` and silently skipped any active clauses beyond that limit.

**Fix**  
- Added `_active_clause_count()` helper.
- `_apply_add_clause`: rejects adding a new active clause when active count is already at `MAX_CLAUSES_IN_PROMPT`.
- `_apply_set_clause_active`: rejects activating an inactive clause when active count is already at `MAX_CLAUSES_IN_PROMPT`.
- Error: `[EXPECTED] active clause limit reached (24); deactivate or replace a clause first`.

### 2) Fresh appeal evidence omitted when evidence slots full

**Issue**  
Appeals accepted fresh URLs, but `_build_payload` appended fresh evidence after original evidence. `_fetch_evidence` only fetches `urls[:MAX_EVIDENCE]` (`MAX_EVIDENCE = 3`), so fresh appeal URLs could be never fetched when original slots were full.

**Fix**  
- In `_build_payload`, when `extra_evidence` is present, fresh URLs are placed first, followed by unseen original URLs.
- Evidence is capped to `MAX_EVIDENCE` while preserving all fresh appeal URLs.
- Fresh appeal evidence is therefore fetched and included in evidence digest/manifest.

### 3) Proposal expiry not enforced in execute

**Issue**  
`expire_proposal()` existed, but `execute()` did not check TTL expiry. An approved proposal past `PROPOSAL_TTL_SECONDS` could still be executed if not explicitly expired.

**Fix**  
- Added direct TTL enforcement in `execute()` before timelock execution:
  - `if _now_unix() >= int(proposal.created_unix) + PROPOSAL_TTL_SECONDS: raise [EXPECTED] proposal has expired and cannot be executed`

## Test results

### A. Corrected contract onchain tests (studionet)

Contract: `0x5e05d72f40C6E7ffc22A00F7578eCFa741c40e18`  
Result: **48 PASS / 0 FAIL**

| Category | Tests | Result |
|---|---:|---|
| Method/read | get_stats, get_constitution, get_treasury, get_guardians, get_member, get_claim, get_proposal_ids | PASS |
| Method/write bootstrap | add_member, deposit(1), add_clause(C1) | PASS |
| Steward check 1 - excess active clauses | add C2..C24 PASS; add C25 rejected (`FINISHED_WITH_ERROR`); deactivate C24 PASS; add C25 PASS; reactivate C24 rejected (`FINISHED_WITH_ERROR`) | PASS |
| Adversarial | unknown proposal/review/tally rejected; deposit zero rejected; short/invalid proposal rejected; vote/finalize/execute unknown rejected | PASS |
| Integration | create proposal P0 with 3 evidence URLs; proposal/tally readback | PASS |

Key steward-check-1 txs:
- `add_clause(C25)_should_fail`: `0x2bef36efff801b83...` `FINISHED_WITH_ERROR`
- `set_clause_active(C24,true)_should_fail`: `0x1ba6b728c1531d99...` `FINISHED_WITH_ERROR`

### B. Steward check 2 - full-slot appeal fresh evidence

**Code-level/logic test on corrected contract:** PASS.  
Using the fixed `_build_payload` with original evidence `[a1,a2,a3]` (MAX_EVIDENCE full) and `extra_evidence=[fresh]`, result is `[fresh,a1,a2]`, `fresh_first=true`, `len=3`, `has_fresh=true`. This proves fresh appeal URL is prioritized into the fetched slot window.

**Onchain context:** P0 on corrected contract was reviewed (nondet) and returned `ESCALATE` with `EVIDENCE_UNREACHABLE` (example.com 404 evidence manifest recorded). Appeal is only allowed from `VETOED`, so a live veto+appeal flow depends on nondet review outcome; the code-path fix is verified by logic test above.

### C. Steward check 3 - expired approved proposal cannot execute

**Test-harness contract (studionet):** `0xC56dad77fbC0E2c3723711A3E8E9160ebD4D2b52`  
Harness changes (test-only, to make TTL exercisable onchain): `PROPOSAL_TTL_SECONDS=90`, `MIN_APPROVERS_FLOOR=1`, default `min_approvers=1`. The `execute()` expiry guard line is identical to the corrected contract.

Flow:
1. Deploy harness contract - OK.
2. Add clause, deposit 1 GEN, create proposal - OK.
3. Review proposal - tx reached decided/lifecycle delay in client wait, but proposal became `escalated/ESCALATE`.
4. Vote yes, finalize - proposal became `approved`.
5. Wait 95s (>90s TTL).
6. `execute(P0)` -> `FINISHED_WITH_ERROR` (tx `0xf0bc594d42011dd8...`). **PASS: expired approved proposal cannot execute.**

## Verification notes

- `python -m py_compile contracts/dao_guard.py` passes.
- The currently deployed production studionet contract (`0xf19cb17488faC0b3eeA3Cab1147b62D4EACB4bFd`) is the previous version. Deploy `contracts/dao_guard.py` as a new corrected version and link the new address in steward/submission response.