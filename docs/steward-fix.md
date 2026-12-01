# Steward Fix - Aegis DAO Guard

## Steward request

> Please prevent silent policy/evidence omission: enforce the supported active-clause limit or review every active clause, and ensure fresh appeal URLs are actually fetched when the original evidence slots are full. Enforce the proposal expiry limit directly in execute, and link the corrected contract with checks for excess clauses, a full-slot appeal and an expired approved proposal.

## Corrected contract

- `contracts/dao_guard.py`

## Issues and fixes

### 1) Silent active-clause omission

**Issue**  
`_build_payload` capped reviewed clauses at `MAX_CLAUSES_IN_PROMPT = 24` and silently skipped any active clauses beyond that limit. A DAO could have more active clauses than the review actually evaluated.

**Fix**  
- Added `_active_clause_count()` helper.
- Enforced the supported active-clause limit in `_apply_add_clause`: adding a new active clause fails when active count is already at `MAX_CLAUSES_IN_PROMPT`.
- Enforced the limit in `_apply_set_clause_active`: activating an inactive clause fails when active count is already at `MAX_CLAUSES_IN_PROMPT`.
- Error: `[EXPECTED] active clause limit reached (24); deactivate or replace a clause first`.

**Check (excess clauses)**  
1. Bootstrap/add clauses until 24 active clauses exist.
2. Attempt to add a 25th active clause (or activate an inactive 25th).
3. Expected: transaction reverts with the active clause limit error; no silent omission.

### 2) Fresh appeal evidence omitted when evidence slots full

**Issue**  
Appeals accepted fresh URLs, but `_build_payload` appended fresh evidence after original evidence. `_fetch_evidence` fetches only `urls[:MAX_EVIDENCE]` (`MAX_EVIDENCE = 3`), so when original evidence already filled 3 slots, fresh appeal URLs were never fetched/reviewed.

**Fix**  
- In `_build_payload`, when `extra_evidence` (appeal fresh URLs) is present, fresh URLs are placed first, followed by unseen original URLs.
- The evidence list is capped to `MAX_EVIDENCE` while preserving all fresh appeal URLs.
- This guarantees fresh appeal evidence is actually fetched by `_fetch_evidence` and included in the evidence digest/manifest.

**Check (full-slot appeal)**  
1. Create a proposal with 3 evidence URLs (fills MAX_EVIDENCE).
2. Obtain a VETO review.
3. Appeal with 1 new evidence URL not present in the original 3.
4. Expected: appeal is accepted; the new URL is included in fetched evidence/review manifest and is not silently dropped because original slots were full.

### 3) Proposal expiry not enforced in execute

**Issue**  
`expire_proposal()` existed, but `execute()` did not check TTL expiry. An approved proposal past `PROPOSAL_TTL_SECONDS` could still be executed if not explicitly expired.

**Fix**  
- Added direct TTL enforcement in `execute()`:
  - `if _now_unix() >= int(proposal.created_unix) + PROPOSAL_TTL_SECONDS: raise [EXPECTED] proposal has expired and cannot be executed`
- Check runs before timelock/approver execution path.

**Check (expired approved proposal)**  
1. Create proposal, review/approve it, satisfy approver floor and timelock conditions.
2. Let `created_unix + PROPOSAL_TTL_SECONDS` pass (or test with a time-controlled environment).
3. Call `execute`.
4. Expected: revert with `[EXPECTED] proposal has expired and cannot be executed`.

## Verification notes

- Contract lint/syntax: Python compiles; GenLayer contract lint should be run with `genvm-lint check contracts/dao_guard.py`.
- Existing deployed contract on studionet is the previous version; this corrected contract should be deployed as a new version and linked in the project submission/steward response.