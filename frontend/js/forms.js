/* Shared modal flows: file a proposal, deposit, run onchain guard review. */

import { icon, openModal, toast, esc, fmtGen } from './ui.js';
import { getState, createProposal, deposit, reviewProposal, proposalById } from './store.js';
import { isConnected, hasContract } from './chain.js';

function requireWallet(close) {
  if (!hasContract()) { toast('Contract not configured', 'Set a deployed contract address in Settings first.', 'error'); return false; }
  if (!isConnected()) { toast('Wallet required', 'Connect your wallet before sending a transaction.', 'error'); return false; }
  return true;
}

export function openProposalModal(options) {
  const opts = options || {};
  const kind = opts.kind || 'transfer';
  const body =
    '<form id="proposal-form" class="stack" novalidate>' +
      '<div class="form-grid">' +
        '<div class="field span-2"><label for="p-kind">Proposal type</label>' +
          '<select class="select" id="p-kind">' +
            '<option value="transfer"' + (kind === 'transfer' ? ' selected' : '') + '>Treasury transfer</option>' +
            '<option value="add_member"' + (kind === 'add_member' ? ' selected' : '') + '>Add a council member</option>' +
            '<option value="add_clause"' + (kind === 'add_clause' ? ' selected' : '') + '>Amend the constitution</option>' +
          '</select></div>' +
        '<div class="field span-2"><label for="p-title">Title</label>' +
          '<input class="input" id="p-title" maxlength="90" placeholder="Fund the Q3 protocol audit" value="' + esc(opts.title || '') + '" /></div>' +
        '<div class="field span-2"><label for="p-summary">Summary</label>' +
          '<textarea class="textarea" id="p-summary" maxlength="900" placeholder="What moves, to whom, why now, and how the outcome will be verified.">' + esc(opts.summary || '') + '</textarea>' +
          '<span class="hint">Minimum 80 characters. The guard reads this text against the charter.</span></div>' +
      '</div>' +
      '<div class="kind-group" data-group="transfer">' +
        '<div class="form-grid">' +
          '<div class="field"><label for="p-amount">Amount (GEN)</label><input class="input" id="p-amount" type="number" min="0" step="0.01" placeholder="8.50" /></div>' +
          '<div class="field"><label for="p-recipient-name">Recipient label</label><input class="input" id="p-recipient-name" placeholder="Audit escrow" /></div>' +
          '<div class="field span-2"><label for="p-recipient">Recipient address</label><input class="input mono" id="p-recipient" placeholder="0x..." /></div>' +
        '</div>' +
      '</div>' +
      '<div class="kind-group" data-group="add_member" hidden>' +
        '<div class="form-grid">' +
          '<div class="field"><label for="p-member-name">Member label (UI only)</label><input class="input" id="p-member-name" placeholder="Sofia Park" /></div>' +
          '<div class="field"><label for="p-weight">Voting weight</label><input class="input" id="p-weight" type="number" min="1" max="1000" step="1" placeholder="1" /></div>' +
          '<div class="field span-2"><label for="p-member-address">Member address</label><input class="input mono" id="p-member-address" placeholder="0x..." /></div>' +
        '</div>' +
      '</div>' +
      '<div class="kind-group" data-group="add_clause" hidden>' +
        '<div class="form-grid">' +
          '<div class="field"><label for="p-clause-id">Clause ID</label><input class="input" id="p-clause-id" placeholder="C6" /></div>' +
          '<div class="field"><label for="p-severity">Severity</label><select class="select" id="p-severity"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></div>' +
          '<div class="field span-2"><label for="p-clause-title">Clause title</label><input class="input" id="p-clause-title" placeholder="Emergency pause authority" /></div>' +
          '<div class="field span-2"><label for="p-clause-text">Clause text</label><textarea class="textarea" id="p-clause-text" placeholder="State the rule, the trigger, and the limit of the power."></textarea></div>' +
        '</div>' +
      '</div>' +
      '<div class="field"><label for="p-evidence">Evidence URL</label>' +
        '<input class="input mono" id="p-evidence" placeholder="https://forum.aegis.xyz/t/..." />' +
        '<span class="hint">The guard fetches this source and stores its digest in the review.</span></div>' +
      '<div class="note mint">' + icon('lock') + '<span>Submitting creates an onchain proposal. It will need guard review, vote, timelock, and execution checks before effects apply.</span></div>' +
    '</form>';

  openModal({
    title: opts.title ? 'Propose a change' : 'File a proposal',
    sub: 'The proposal is submitted onchain and reviewed by the guard contract.',
    wide: true,
    body: body,
    footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
      '<button type="submit" form="proposal-form" class="btn btn-primary" data-submit>' + icon('send') + 'Submit onchain</button>',
    onMount: function (backdrop, close) {
      const select = backdrop.querySelector('#p-kind');
      const sync = function () {
        backdrop.querySelectorAll('.kind-group').forEach(function (group) {
          group.hidden = group.getAttribute('data-group') !== select.value;
        });
      };
      select.addEventListener('change', sync);
      if (opts.kind) select.value = opts.kind;
      sync();

      const form = backdrop.querySelector('#proposal-form');
      const submit = backdrop.querySelector('[data-submit]');
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (!requireWallet()) return;
        submit.disabled = true;
        submit.textContent = 'Submitting...';
        const value = select.value;
        const payload = {
          kind: value,
          title: backdrop.querySelector('#p-title').value,
          summary: backdrop.querySelector('#p-summary').value,
          evidenceUrl: backdrop.querySelector('#p-evidence').value.trim(),
          recipient: backdrop.querySelector('#p-recipient').value.trim(),
          recipientName: backdrop.querySelector('#p-recipient-name').value.trim(),
          amount: backdrop.querySelector('#p-amount').value,
          memberName: backdrop.querySelector('#p-member-name').value.trim(),
          memberAddress: backdrop.querySelector('#p-member-address').value.trim(),
          weight: backdrop.querySelector('#p-weight').value,
          clauseId: backdrop.querySelector('#p-clause-id').value.trim(),
          clauseTitle: backdrop.querySelector('#p-clause-title').value.trim(),
          clauseText: backdrop.querySelector('#p-clause-text').value.trim(),
          severity: backdrop.querySelector('#p-severity').value
        };
        const result = await createProposal(payload);
        if (!result.ok) {
          toast('Proposal not submitted', result.message, 'error');
          submit.disabled = false;
          submit.textContent = 'Submit onchain';
          return;
        }
        close();
        toast('Proposal submitted', result.tx ? ('Tx: ' + result.tx.slice(0, 10) + '...') : result.message);
      });
      const cancel = backdrop.querySelector('.modal-foot [data-close]');
      if (cancel) cancel.addEventListener('click', close);
    }
  });
}

export function openDepositModal() {
  openModal({
    title: 'Deposit into the vault',
    sub: 'Sends GEN value to the onchain deposit() method.',
    body: '<form id="deposit-form" class="stack">' +
      '<div class="field"><label for="d-amount">Amount (GEN)</label><input class="input" id="d-amount" type="number" min="0" step="0.01" placeholder="10.00" /></div>' +
      '<div class="note">' + icon('vault') + '<span>This is a payable onchain transaction. Your connected wallet signs it.</span></div>' +
      '</form>',
    footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
      '<button type="submit" form="deposit-form" class="btn btn-primary" data-submit>Deposit</button>',
    onMount: function (backdrop, close) {
      const submit = backdrop.querySelector('[data-submit]');
      backdrop.querySelector('#deposit-form').addEventListener('submit', async function (event) {
        event.preventDefault();
        if (!requireWallet()) return;
        submit.disabled = true;
        submit.textContent = 'Submitting...';
        const result = await deposit(backdrop.querySelector('#d-amount').value);
        if (!result.ok) {
          toast('Deposit failed', result.message, 'error');
          submit.disabled = false;
          submit.textContent = 'Deposit';
          return;
        }
        close();
        toast('Deposit submitted', result.message);
      });
      backdrop.querySelector('.modal-foot [data-close]').addEventListener('click', close);
    }
  });
}

export function openReviewModal(proposalId) {
  const p = proposalById(proposalId);
  if (!p) return;
  openModal({
    title: 'Run onchain guard review',
    sub: p.id + ' · ' + fmtGen(p.amount) + ' GEN · ' + p.category,
    wide: true,
    body: '<div class="stack">' +
      '<div class="field"><label>Proposal</label><div class="strong">' + esc(p.title) + '</div></div>' +
      '<div class="review-section"><div class="mini-label">Evidence URLs (' + (p.evidence || []).length + ')</div>' +
        ((p.evidence || []).map(function (e) {
          return '<div class="evidence-item"><span class="tag blue">url</span><span class="url">' + esc(e.url || e.label) + '</span></div>';
        }).join('') || '<div class="small dim">No evidence URL attached.</div>') + '</div>' +
      '<div class="note">' + icon('radar') + '<span>This calls <span class="mono">review_proposal</span> onchain. GenLayer validators fetch evidence, run the guard, and reach consensus on the verdict. You cannot pick the verdict manually.</span></div>' +
    '</div>',
    footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
      '<button type="button" class="btn btn-primary" data-run>' + icon('radar') + 'Run onchain review</button>',
    onMount: function (backdrop, close) {
      const run = backdrop.querySelector('[data-run]');
      run.addEventListener('click', async function () {
        if (!requireWallet()) return;
        run.disabled = true;
        run.textContent = 'Submitting...';
        const result = await reviewProposal(p.id);
        if (!result.ok) { toast('Review not submitted', result.message, 'error'); run.disabled = false; run.textContent = 'Run onchain review'; return; }
        close();
        toast('Review submitted', 'Guard review transaction was sent onchain.');
      });
      backdrop.querySelector('[data-close="1"]').addEventListener('click', close);
    }
  });
}
