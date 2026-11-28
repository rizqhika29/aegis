# Aegis

**A constitutional guardrail layer for DAOs, enforced by GenLayer consensus.**

Aegis is the product; `DaoGuard` is the Intelligent Contract at its core. It
gives a DAO a machine-readable constitution, a weighted membership, a guardian
council and a treasury ledger.
Every proposal that spends treasury value or changes policy is judged against
the constitution by a non-deterministic review, and the ruling is stored as an
append-only audit record with the violated clauses, a risk score, the evidence
digest and the deterministic safety flags that were applied on top of the model.

```
proposal ──▶ deterministic pre-checks ──▶ leader review (web + LLM) ──▶ validator re-run
                                              │                          │
                                              └────── equivalence ◀──────┘
                                                         │
                                          deterministic overrides (always win)
                                                         │
                              ALLOW ──▶ weighted vote ──▶ execute ──▶ claim
                              VETO  ──▶ appeal (once, new evidence required)
                              ESCALATE ──▶ supermajority override vote
```

---

## Why this needs GenLayer

A guard is only useful if it can judge *meaning*: is this spend consistent with
the charter, is the evidence real, is the rationale hiding a conflict of
interest, is the proposal trying to prompt-inject its reviewer? That judgment is
subjective, so it cannot live in a deterministic EVM contract.

GenLayer makes the judgment itself consensus-critical. The leader fetches public
evidence, asks the model for a structured ruling, and every validator re-fetches
the same URLs and must reproduce the leader's verdict, its exact violated-clause
set, and a per-URL sha256 manifest of the bytes it saw. Prose may differ; the
evidence and the ruling may not. Everything that *can* be deterministic —
treasury limits, action shape, zero recipients, quorum math, who may veto —
stays deterministic and outranks the model.

## Guard design

1. **Bounded judgment.** The model classifies a proposal against the active
   clauses. It never moves money and never bypasses arithmetic.
2. **Deterministic overrides.** Insufficient treasury or malformed actions force
   a `VETO`. An above-limit spend, missing/unreachable evidence, or a
   prompt-injection signal downgrades an `ALLOW` to `ESCALATE`.
3. **Nothing auto-passes on suspicion.** An escalated proposal needs the higher
   `override_bps` supermajority; a vetoed proposal can only be revived by one
   appeal that brings genuinely new evidence.
4. **Pull payments with bounce recovery.** `execute` debits the treasury and
   credits the beneficiary's claim; `claim` performs the native transfer. A
   bounced transfer leaves the value in the contract, so the owner can request
   and a guardian can confirm a re-credit of that exact claim — capped by the
   unaccounted native balance (treasury and outstanding claims are untouchable),
   so recovery cannot pretend a delivered payout was never paid out.
5. **Append-only audit.** Reviews are never overwritten. Each one stores the
   constitution version it applied, the aggregate evidence digest and a per-URL
   manifest (URL, status, sha256 of the normalized body), so the ruling can be
   checked against exactly what was fetched, link by link.
6. **Freeze switch.** Any guardian can freeze voting, execution and claims; only
   the owner can unfreeze.
7. **No single-key payout, no stuck proposal.** `execute` needs at least two
   distinct yes-voters, waits a timelock (default 1 hour, floor 10 minutes), and
   only works while the proposal is younger than 14 days. A proposal stuck in
   review can be cancelled by its proposer; anyone may expire it after the TTL.
8. **Setup powers end at launch.** While no proposal exists, the owner can seed
   the constitution, members and parameters. The first `create_proposal`
   freezes that path permanently: amendments, membership changes and parameter
   updates then travel as proposal actions (`add_clause`, `update_clause`,
   `set_clause_active`, `add_member`, `remove_member`, `set_governance`,
   `set_execution_policy`), so they need guard review, a passed vote and the
   execution timelock before they touch state.

## Contract API

| Method | Kind | Who | Purpose |
|---|---|---|---|
| `deposit()` | payable write | anyone | fund the treasury |
| `claim()` | write | beneficiary | withdraw an executed payout |
| `add_clause / update_clause / set_clause_active` | write | owner (setup only) | amend the constitution before the first proposal; afterwards use proposal actions |
| `set_governance(quorum, approval, override, max_auto)` | write | owner (setup only) | tune thresholds inside hard caps (quorum >= 20%, max_auto <= 100 GEN) |
| `set_execution_policy(min_approvers, timelock_seconds)` | write | owner (setup only) | tune execution inside hard caps (>= 2 approvers, >= 10 min) |
| `add_member / remove_member` | write | owner (setup only) | seed weighted membership before the first proposal; afterwards use proposal actions |
| `add_guardian / remove_guardian` | write | owner | manage the guardian council |
| `create_proposal(...)` | write | member | submit a treasury/policy proposal |
| `review_proposal(id)` | write | proposer or guardian | run the guard review (once) |
| `appeal(id, new_evidence, justification)` | write | proposer | one appeal after a veto |
| `request_claim_recovery(account, reason)` | write | owner | record a bounced claim for recovery |
| `confirm_claim_recovery(account)` | write | guardian | re-credit the recorded claim |
| `vote(id, support)` | write | member | weighted vote, changeable |
| `finalize(id)` | write | anyone | check quorum + approval threshold |
| `execute(id)` | write | anyone | apply approved actions (payout and/or governance) after timelock and >= 2 approvers |
| `cancel_proposal(id)` | write | proposer | withdraw a proposal before execution |
| `expire_proposal(id)` | write | anyone | retire a proposal after the 14-day TTL |
| `freeze(reason) / unfreeze()` | write | guardian / owner | emergency controls |
| `get_*` | view | anyone | constitution, proposals, reviews, tally, treasury |

Proposal lifecycle:

```
pending ──review──▶ allowed ──vote+finalize──▶ approved ──timelock+2 approvers──▶ executed
   │                  │                          │
   ├──▶ vetoed ──appeal──▶ allowed | vetoed      └──▶ rejected
   ├──▶ escalated ──vote+finalize(override)──▶ approved | rejected
   ├──▶ cancelled  (proposer, before execution)
   └──▶ expired    (anyone, after 14 days)
```

`execute` applies every action in the proposal: `transfer` credits the
recipient's claim, while `add_member`, `remove_member`, `add_clause`,
`update_clause`, `set_clause_active`, `set_governance` and
`set_execution_policy` mutate governance state under the same review, vote and
timelock. A transfer action must name the same recipient as the proposal and
its amounts must sum exactly to the proposal amount, so execution can never pay
an address the guard did not review. Malformed actions are rejected when the
proposal is created, so a proposal can never carry an action the guard did not
see.

## Repository layout

```
contracts/dao_guard.py          the Intelligent Contract (v0.4 runner)
tests/direct/                   fast in-memory tests with web/LLM mocks
tests/integration/              consensus tests against a real network
deploy/deploy_dao.py            deploy from the CLI with genlayer-py
scripts/                        localnet, integration and devnet helpers
docs/ARCHITECTURE.md            design, storage layout, threat model
docs/CONSTITUTION.md            sample charter and governance parameters
frontend/                       zero-dependency demo console (no build step)
.claude/skills/                 vendored GenLayer skills (contracts, lint, tests)
```

## Quickstart

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# fast syntax/safety checks + SDK validation against the pinned runner
genvm-lint lint contracts/dao_guard.py
genvm-lint validate contracts/dao_guard.py
# genvm-lint check runs both (first run downloads the ~310 MB GenVM bundle)

# fast tests (mocked web + LLM, no server)
$env:GENVM_VERSION = "v0.6.0-rc14"
pytest tests/direct -q
```

Direct mode needs the GenVM bundle once (~310 MB, cached under
`~\.cache\gltest-direct`). Pinning `GENVM_VERSION` keeps runs reproducible.

## Frontend

The console in `frontend/` is a static, zero-dependency SPA: plain HTML, CSS and
vanilla ES modules, with hash routing and an inline SVG chart. There is no npm
install and no build step.

```powershell
# from the repository root
.\.venv\Scripts\python.exe -m http.server 8080 --directory frontend
# open http://localhost:8080
```

Pages: landing, dashboard, proposals and proposal detail, treasury, council,
constitution, guard console and settings. Every mutation runs against a
`localStorage` demo store that mirrors the contract's gates (guard review →
weighted vote → two approvers → timelock → execute, guardian freeze and
owner-only unfreeze). The header and settings page label the demo explicitly;
demo state is volatile and can be reset from Settings. The static demo does not
bundle a wallet or a contract bridge; it is a product walkthrough, not a
custody surface. See [frontend/README.md](frontend/README.md) for routes and
demo limitations.

### Deploy to Vercel

The repository is Vercel-ready. `vercel.json` at the root runs a no-op build,
publishes `frontend/`, and adds baseline security headers. Import
`rizqhika29/aegis` at [vercel.com/new](https://vercel.com/new), keep the root
directory at the repository root, and deploy; there are no environment
variables, install steps, or framework presets to configure. Hash routing means
no rewrite rules are needed.

If Vercel reports `STATIC_BUILD_NO_OUT_DIR`, the project's Root Directory is
set to `frontend` while the dashboard also overrides Output Directory to
`frontend`, so Vercel looks for `frontend/frontend`. Set Root Directory back
to the repository root and clear the Build Command, Install Command, and Output
Directory overrides.

## Networks

| Network | Endpoint | Setup |
|---|---|---|
| `localnet` | `http://127.0.0.1:4000/api` | GenLayer simulator via Docker Desktop + WSL2 |
| `studionet` | `https://studio.genlayer.com/api` | public, no local install; every tx carries quoted fees |
| `testnet_bradbury` | public testnet | funded account key in `.env` |

### Localnet

The GenLayer simulator is a docker compose stack, so it needs Docker Desktop
with the WSL2 backend. Once Docker is installed and running:

```powershell
python scripts/localnet.py start        # genlayer up --headless, waits for RPC
python scripts/localnet.py status
python scripts/localnet.py integration --network localnet
python scripts/localnet.py stop
```

Use `--reset-db` for a clean chain and `--validators 5` (default) to change
the validator count.

### Studio and testnet

```powershell
python scripts/localnet.py integration --network studionet
python scripts/localnet.py integration --network testnet_bradbury
```

Studio networks charge fees. The integration module quotes them through
`estimate_transaction_fees` before every deploy/write, passes them on the
transaction, and asserts `tx_execution_succeeded` on each receipt. A 0 GEN
balance is enough because the fee deposit is refunded from the transaction.

## Deploy

```powershell
Copy-Item .env.example .env   # then set GENLAYER_PRIVATE_KEY
python deploy/deploy_dao.py --network testnet_bradbury --name "My DAO"
```

The script prints the contract address. During setup, add at least one more
member (`add_member`) before any payout: execution requires two distinct
approvers, so a fresh single-member DAO can review and vote but cannot move
funds. Then file a first proposal (a policy note is enough) to close the setup
window; from that point membership and rules can only change through a reviewed,
voted and timelocked proposal. On Studio you can also paste
`contracts/dao_guard.py` into the Studio deploy screen; the pinned header is
already correct for Studio and Testnet Bradbury Phase 3.

## Security model (summary)

| Threat | Mitigation |
|---|---|
| Malformed or deceptive actions | deterministic action validation + `INVALID_ACTIONS` veto |
| Treasury overdraw | deterministic `INSUFFICIENT_TREASURY` veto + double-check at execute |
| Prompt injection in proposal/evidence | heuristic signals, model flag, forced `ESCALATE`, untrusted-data framing |
| Reviewer disagreement | validators re-fetch every URL and compare verdict, exact clause set, evidence digest and per-URL manifest |
| Unauthorized review trigger | nondeterministic review is restricted to the proposer or a guardian |
| Evidence mutation | per-URL sha256 manifest must reproduce across validators; a swapped page fails consensus |
| Silent rule bypass | deterministic overrides always applied after the model returns |
| Operator rewrites rules or mints voters after launch | setup powers end at the first proposal; later amendments and membership changes are proposal actions that need review, a passed vote and the timelock |
| Unauthorized spending | weighted vote + quorum + threshold, guardian freeze (halts proposal creation, voting and execution) |
| Single-key payout | at least two distinct yes-voters, enforced at execution |
| Rushed execution | timelock after finalization (default 1 hour, hard floor 10 minutes) |
| Stuck or stale proposal | proposer cancel, 14-day expiry, no treasury movement until executed |
| Failed native transfer | pull-payment claims; bounced value is recoverable through a two-step, surplus-capped re-credit |
| Evidence tampering after the fact | aggregate digest and per-URL manifest stored per review |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full threat model and
the reasoning behind each boundary.

## Status

Tested in direct mode with mocked web/LLM (106 tests) and linted/validated with
`genvm-lint` against the pinned v0.4 runner. The five consensus tests in
`tests/integration` deploy the contract, write state, vote and run a real
web/LLM guard review; all five pass on GenLayer's Studio network. Localnet
remains the recommended dev loop once Docker Desktop is available (see
[Networks](#networks)).

**Trust model.** The guard limits what the *model* and the *numbers* can do; it
does not make one key trustworthy. Deployment is trust-on-deploy: the owner
seeds the constitution, members and parameters, so seed independent members and
file the first proposal promptly. After that, a single key cannot add voters,
rewrite clauses or move thresholds: those actions need guard review, a passed
vote and the timelock. Whoever holds a majority of the voting weight can still
pass proposals, so keep the guardian separate from the proposer and treat
`max_auto_atto` (hard-capped at 100 GEN) as the blast radius for a single bad
review. This repository ships the contract and tooling only; there is no
frontend to confuse accepted with finalized transactions.
