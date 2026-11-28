/* Shared modal flows: file a proposal, deposit, run a guard review. */

import { icon, openModal, toast, esc, fmtGen } from './ui.js';
import { getState, createProposal, deposit, reviewProposal, proposalById } from './store.js';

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
          '<div class="field"><label for="p-recipient-name">Recipient name</label><input class="input" id="p-recipient-name" placeholder="Halborn audit escrow" /></div>' +
          '<div class="field span-2"><label for="p-recipient">Recipient address</label><input class="input mono" id="p-recipient" placeholder="0x..." /></div>' +
        '</div>' +
      '</div>' +
      '<div class="kind-group" data-group="add_member" hidden>' +
        '<div class="form-grid">' +
          '<div class="field"><label for="p-member-name">Member name</label><input class="input" id="p-member-name" placeholder="Sofia Park" /></div>' +
          '<div class="field"><label for="p-weight">Voting weight</label><input class="input" id="p-weight" type="number" min="1" max="1000" step="1" placeholder="1" /></div>' +
          '<div class="field span-2"><label for="p-member-address">Member address</label><input class="input mono" id="p-member-address" placeholder="0x..." /></div>' +
        '</div>' +
      '</div>' +
      '<div class="kind-group" data-group="add_clause" hidden>' +
        '<div class="form-grid">' +
          '<div class="field span-2"><label for="p-clause-title">Clause title</label><input class="input" id="p-clause-title" placeholder="Emergency pause authority" /></div>' +
          '<div class="field span-2"><label for="p-clause-text">Clause text</label><textarea class="textarea" id="p-clause-text" placeholder="State the rule, the trigger, and the limit of the power."></textarea></div>' +
          '<div class="field"><label for="p-severity">Severity</label><select class="select" id="p-severity"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></div>' +
          '<div class="field"><label for="p-category">Category</label><input class="input" id="p-category" value="Constitution" /></div>' +
        '</div>' +
      '</div>' +
      '<div class="field"><label for="p-evidence">Evidence URL</label>' +
        '<input class="input mono" id="p-evidence" placeholder="https://forum.aegis.xyz/t/..." />' +
        '<span class="hint">The guard fetches this source and stores its SHA-256 digest with the review.</span></div>' +
      '<div class="note mint">' + icon('lock') + '<span>Filing a proposal freezes owner setup powers. From here, changes execute only through review, vote, two approvers and the timelock.</span></div>' +
    '</form>';

  openModal({
    title: opts.title ? 'Propose a change' : 'File a proposal',
    sub: 'The guard reviews it before any vote opens.',
    wide: true,
    body: body,
    footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
      '<button type="submit" form="proposal-form" class="btn btn-primary">' + icon('send') + 'File for review</button>',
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
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        const state = getState();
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
          clauseTitle: backdrop.querySelector('#p-clause-title').value.trim(),
          clauseText: backdrop.querySelector('#p-clause-text').value.trim(),
          severity: backdrop.querySelector('#p-severity').value
        };
        const result = createProposal(payload);
        if (!result.ok) { toast('Proposal not filed', result.message, 'error'); return; }
        close();
        toast('Proposal filed', result.proposal.id + ' is now queued for guard review.');
      });
      const cancel = backdrop.querySelector('.modal-foot [data-close]');
      if (cancel) cancel.addEventListener('click', close);
    }
  });
}

export function openDepositModal() {
  openModal({
    title: 'Deposit into the vault',
    sub: 'A demo ledger entry. On-chain this is a value transfer to the contract.',
    body: '<form id="deposit-form" class="stack">' +
      '<div class="field"><label for="d-amount">Amount (GEN)</label><input class="input" id="d-amount" type="number" min="0" step="0.01" placeholder="10.00" /></div>' +
      '<div class="field"><label for="d-source">Source label</label><input class="input" id="d-source" placeholder="Ecosystem grant tranche" /></div>' +
      '<div class="note">' + icon('vault') + '<span>Deposits increase the guarded balance. Claims and executed payouts are credited to the recipient, not paid out silently.</span></div>' +
      '</form>',
    footer: '<button type="button" class="btn btn-quiet" data-close="1">Cancel</button>' +
      '<button type="submit" form="deposit-form" class="btn btn-primary">Deposit</button>',
    onMount: function (backdrop, close) {
      backdrop.querySelector('#deposit-form').addEventListener('submit', function (event) {
        event.preventDefault();
        const result = deposit(backdrop.querySelector('#d-amount').value, backdrop.querySelector('#d-source').value.trim());
        if (!result.ok) { toast('Deposit failed', result.message, 'error'); return; }
        close();
        toast('Vault funded', result.message);
      });
      backdrop.querySelector('.modal-foot [data-close]').addEventListener('click', close);
    }
  });
}

export function openReviewModal(proposalId) {
  const p = proposalById(proposalId);
  if (!p) return;
  const options = [
    { v: 'allow', label: 'Allow', desc: 'Evidence resolves and the action sits inside the charter. The proposal opens for voting.', cls: 'mint' },
    { v: 'escalate', label: 'Escalate', desc: 'Evidence is incomplete. A 66% override is required to proceed.', cls: 'amber' },
    { v: 'veto', label: 'Veto', desc: 'A treasury or disclosure clause is violated. The proposal dies before voting.', cls: 'rose' }
  ].map(function (o) {
    return '<button type="button" class="review-choice" data-verdict="' + o.v + '" style="text-align:left;padding:14px;border-radius:11px;border:1px solid var(--line);background:rgba(255,255,255,.025);cursor:pointer;display:flex;gap:11px;align-items:flex-start">' +
      '<span class="pill ' + o.cls + '" style="flex:none">' + o.label + '</span><span class="small muted">' + o.desc + '</span></button>';
  }).join('');

  openModal({
    title: 'Run the guard review',
    sub: p.id + ' · ' + fmtGen(p.amount) + ' GEN · ' + p.category,
    wide: true,
    body: '<div class="stack">' +
      '<div class="field"><label>Proposal</label><div class="strong">' + esc(p.title) + '</div></div>' +
      '<div class="review-section"><div class="mini-label">Evidence manifest (' + (p.evidence || []).length + ')</div>' +
        (p.evidence || []).map(function (e) {
          return '<div class="evidence-item"><span class="tag ' + (e.status === 200 ? 'mint' : 'rose') + '">' + e.status + '</span><span class="url">' + esc(e.label) + '</span><span class="sha">' + esc(e.sha) + '</span></div>';
        }).join('') + '</div>' +
      '<div class="note">' + icon('alert') + '<span>In the live contract the leader runs the review and validators re-execute it. Here you choose the ruling to explore each downstream state.</span></div>' +
      '<div class="stack" style="gap:8px">' + options + '</div>' +
    '</div>',
    onMount: function (backdrop, close) {
      backdrop.querySelectorAll('[data-verdict]').forEach(function (button) {
        button.addEventListener('click', function () {
          const result = reviewProposal(p.id, button.getAttribute('data-verdict'));
          if (!result.ok) { toast('Review not recorded', result.message, 'error'); return; }
          close();
          toast('Guard ruling stored', result.message);
        });
      });
    }
  });
}
