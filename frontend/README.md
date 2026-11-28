# Aegis frontend

A zero-dependency product console for the Aegis DAO. Plain HTML, CSS and vanilla
ES modules: no package manager, no bundler, no build output.

## Run

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m http.server 8080 --directory frontend
```

Open `http://localhost:8080`. `--directory frontend` serves the console at the
domain root, so its relative module imports resolve. Opening `index.html`
straight from the filesystem will not work because ES modules need an HTTP
origin.

## Deploy

The repository root contains `vercel.json`: it runs a no-op build, publishes
this directory, and adds baseline security headers. Import the repository at
[vercel.com/new](https://vercel.com/new) and deploy with the default root
directory; no environment variables or framework preset are needed. Because the
router is hash-based (`#/proposals/P-1023`), the server only ever needs to
serve `index.html`; no SPA rewrite rule is required.

Keep Vercel's Root Directory at the repository root. If the project was created
with Root Directory `frontend`, clear the dashboard's Output Directory and
Build Command overrides before redeploying. With Root Directory `frontend` and
Output Directory `frontend`, Vercel looks for `frontend/frontend` and fails
with `STATIC_BUILD_NO_OUT_DIR`.

## Routes

| Route | Page |
|---|---|
| `#/` | Landing page |
| `#/dashboard` | Treasury overview and activity |
| `#/proposals` | Proposal queue with status filters |
| `#/proposals/:id` | Review, vote, timelock and execution detail |
| `#/treasury` | Vault, ledger, claims and freeze controls |
| `#/members` | Council roster and voting weights |
| `#/constitution` | Charter, clauses and amendment path |
| `#/guard` | Guard console: rulings, evidence manifests, policy |
| `#/settings` | Session, demo reset and contract reference |

## What the demo models

The store in `js/store.js` mirrors the contract's gates:

- guard review produces `allow`, `escalate` or `veto`;
- only `allowed` proposals open for voting;
- support must clear quorum and approval, with at least two distinct approvers;
- `escalated` proposals need the 66% override;
- an approved payout waits for the 60-minute timelock;
- execution debits the vault and writes a ledger entry;
- a guardian can freeze the vault, and only the owner can unfreeze it;
- claims and proposals are blocked while frozen;
- creating the first proposal closes the owner setup window.

State is seeded from `js/seed.js` and stored under the `aegis.demo.v1`
localStorage key. Settings offers a confirmation dialog before resetting it.

## What it is not

This is a walkthrough, not a custody surface. It ships no wallet connection,
no signing, no RPC client and no contract calls. Amounts, addresses, review
manifests and timestamps are deterministic demo data. Nothing here can move
real funds. The production bridge would replace `store.js` with contract reads
and wallet writes while keeping the same page contracts.

## Structure

```
index.html                  shell, modal and toast mounts
css/base.css                tokens, reset, buttons, forms, glass, modal, toast
css/landing.css             landing page sections
css/app.css                 app shell and feature pages
js/app.js                   router, shell, identity switcher, event wiring
js/store.js                 demo state machine and actions
js/seed.js                  seed council, clauses, proposals, ledger
js/forms.js                 proposal, deposit and guard-review modals
js/ui.js                    icons, formatting, modal, toast, small components
js/pages/*.js               one render module per route
```

Every page exports `render()` and may export `mount(root, ctx)`. Store changes
dispatch `aegis:change`; the shell re-renders the active route and rebinds.

## Accessibility and responsive behaviour

- one `h1` per page and labelled form controls;
- Escape closes modals and focus returns to the opener;
- tables collapse to cards below 720px;
- the vault hero drops its decorative ring on small screens;
- reduced-motion preferences disable the reveal and dash animations.
