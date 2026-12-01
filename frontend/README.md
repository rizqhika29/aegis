# Aegis frontend

A zero-dependency onchain console for Aegis DAO Guard. Plain HTML, CSS and vanilla
ES modules: no package manager, no bundler, no build output.

## Run

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m http.server 8080 --directory frontend
```

Open `http://localhost:8080`. `--directory frontend` serves the console at the
domain root, so relative module imports resolve. Opening `index.html` directly
from the filesystem will not work because ES modules need an HTTP origin.

## Configure

The frontend is preconfigured for the corrected DaoGuard contract on **Studionet**:

- Contract: `0x5e05d72f40C6E7ffc22A00F7578eCFa741c40e18`
- Network: `studionet`

Click **Connect wallet**, pick a wallet from the EIP-6963 wallet picker, and approve
the connection. Transactions are signed by the selected wallet and sent onchain through GenLayer.

## Routes

| Route | Page |
|---|---|
| `#/` | Landing page |
| `#/dashboard` | Onchain treasury overview and activity |
| `#/proposals` | Proposal queue with status filters |
| `#/proposals/:id` | Review, vote, timelock and execution detail |
| `#/treasury` | Vault, deposit, claim and freeze controls |
| `#/members` | Council roster and voting weights |
| `#/constitution` | Charter, clauses and amendment path |
| `#/guard` | Guard console: rulings and evidence manifests |

## Onchain behavior

The frontend reads contract state through GenLayer JS SDK and sends writes as wallet-signed transactions:

- `create_proposal` creates onchain proposals
- `review_proposal` triggers the onchain guard review (no manual verdict)
- `vote`, `finalize`, `execute`, `cancel_proposal` manage proposal lifecycle
- `deposit` sends payable GEN to the contract
- `claim` withdraws credited payouts
- `freeze` / `unfreeze` use onchain guardian/owner permissions

State shown in the UI is fetched from contract views (`get_stats`, `get_constitution`, `get_proposal_ids`, `get_proposal`, `get_proposal_reviews`, `get_tally`, `get_treasury`, `get_claim`, `get_guardians`, `get_member`).

## Structure

```
index.html                  shell, importmap, modal and toast mounts
css/base.css                tokens, reset, buttons, forms, glass, modal, toast
css/landing.css             landing page sections
css/app.css                 app shell and feature pages
js/app.js                   router, shell, wallet connect, event wiring
js/chain.js                 GenLayer client, wallet connect, read/write helpers
js/rpc.js                   RPC queue/cache/backoff for Studio rate limits
js/store.js                 onchain state cache and transaction actions
js/forms.js                 proposal, deposit and guard-review modals
js/wallets.js               EIP-6963 wallet discovery/picker
js/ui.js                    icons, formatting, modal, toast, small components
js/pages/*.js               one render module per route
```

## Notes

- Wallet connection uses EIP-6963 discovery with legacy `window.ethereum` fallback.
- Contract/network are hardcoded in `js/chain.js`; onchain data is not mocked.
- Studio RPC has rate limits; reads go through `js/rpc.js` queue/cache/backoff.