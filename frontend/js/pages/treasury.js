/* Treasury page. */

import { icon, fmtGen, timeAgo, fmtDate, toast, esc, shortAddr, openModal } from '../ui.js';
import { getState, actingMember, claim, toggleFreeze } from '../store.js';
import { openDepositModal } from '../forms.js';
import { getAccount, isConnected, hasContract } from '../chain.js';

export function render() {
  const state = getState();
  const member = actingMember();
  const acct = getAccount();
  const claimable = acct ? (state.claimable[acct] || 0) : 0;
  const canControl = isConnected(); // actual permission enforced onchain; UI allows attempt
  const covered = 100;
  const executed = state.proposals.filter(function (p) { return p.status === 'executed' && p.amount > 0; });
  const volume = executed.reduce(function (s, p) { return s + p.amount; }, 0);

  const claims = Object.keys(state.claimable || {}).filter(function (a) { return (state.claimable[a] || 0) > 0; }).map(function (a) {
    const m = state.members.find(function (x) { return x.address.toLowerCase() === a.toLowerCase(); });
    return '<div class="act-item"><span class="avatar h' + ((m ? m.hue : 0) + 1) + '" style="width:30px;height:30px;font-size:9px;border-radius:8px">' + esc((m ? m.name : a)[0]) + '</span>' +
      '<div><div class="small"><b class="strong">' + esc(m ? m.name : shortAddr(a)) + '</b></div><div class="tiny dim mono">' + shortAddr(a) + '</div></div>' +
      '<span class="mono mint small">' + fmtGen(state.claimable[a], 2) + ' GEN</span></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Vault</span><h1 class="page-title">Treasury</h1>' +
      '<p class="page-sub">Onchain vault balance, freeze controls, and claim withdrawals. All actions require a connected wallet and are executed onchain.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-freeze>' + icon('lock') + (state.treasury.frozen ? 'Unfreeze vault' : 'Freeze vault') + '</button></div></div>' +

    '<div class="grid" style="margin-bottom:16px">' +
      '<section class="treasury-hero glass span-8">' +
        '<div class="spread"><div><div class="th-label">Guarded balance</div><div class="th-value">' + fmtGen(state.treasury.balance, 2) + '<small>GEN</small></div>' +
          '<div class="th-meta"><span>Executed payouts <b>' + fmtGen(volume, 2) + ' GEN</b></span><span>Status <b>' + (state.treasury.frozen ? 'FROZEN' : 'open') + '</b></span></div></div>' +
          '<div style="text-align:right"><span class="pill ' + (state.treasury.frozen ? 'rose' : 'mint') + '">' + (state.treasury.frozen ? 'frozen' : 'vault open') + '</span>' +
            '<div class="mono tiny dim" style="margin-top:8px">' + shortAddr(state.dao.contract) + '</div></div></div>' +
        '<div class="th-actions"><button class="btn btn-primary btn-sm" type="button" data-deposit>' + icon('plus') + 'Deposit GEN</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-claim ' + (claimable > 0 && !state.treasury.frozen ? '' : 'disabled') + '>' + icon('send') + 'Claim ' + fmtGen(claimable, 2) + ' GEN</button></div>' +
      '</section>' +

      '<section class="glass card span-4"><div class="card-head"><div><div class="card-title">Vault controls</div><div class="card-sub">Onchain permissions enforced by contract.</div></div></div>' +
        '<div class="checks">' +
          '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Guardian freeze (onchain)</span></div>' +
          '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Owner unfreeze only</span></div>' +
          '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Claims via pull payment</span></div>' +
          '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Timelock + approver floor</span></div>' +
        '</div>' +
        (state.treasury.freezeReason ? '<div class="note" style="margin-top:12px">' + icon('alert') + '<span>' + esc(state.treasury.freezeReason) + '</span></div>' : '') +
      '</section>' +

      '<div class="span-12 stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Your claimable balance</div><div class="card-sub">Fetched onchain for connected wallet.</div></div><span class="pill ' + (claimable > 0 ? 'amber' : 'mint') + '">' + (claimable > 0 ? 'available' : 'clear') + '</span></div>' +
          (claims || '<div class="empty" style="padding:16px 0"><p>No claimable balance for the connected wallet.</p></div>') +
        '</section>' +
      '</div>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelectorAll('[data-deposit]').forEach(function (b) { b.addEventListener('click', openDepositModal); });

  const claimBtn = root.querySelector('[data-claim]');
  if (claimBtn) claimBtn.addEventListener('click', async function () {
    if (!hasContract() || !isConnected()) { toast('Wallet required', 'Connect wallet to claim.', 'error'); return; }
    claimBtn.disabled = true; claimBtn.textContent = 'Submitting...';
    const result = await claim();
    toast(result.ok ? 'Claim submitted' : 'Claim failed', result.message, result.ok ? '' : 'error');
    claimBtn.disabled = false;
  });

  const freezeBtn = root.querySelector('[data-freeze]');
  if (freezeBtn) freezeBtn.addEventListener('click', function () {
    const state = getState();
    if (!hasContract() || !isConnected()) { toast('Wallet required', 'Connect wallet first.', 'error'); return; }
    if (state.treasury.frozen) {
      openModal({
        title: 'Unfreeze vault?',
        sub: 'Owner-only onchain action.',
        body: '<p class="small muted">This submits an onchain unfreeze transaction.</p>',
        footer: '<button class="btn btn-quiet" data-close="1">Cancel</button><button class="btn btn-primary" data-confirm>Unfreeze</button>',
        onMount: function (backdrop, close) {
          backdrop.querySelector('[data-confirm]').addEventListener('click', async function (e) {
            e.currentTarget.disabled = true;
            const result = await toggleFreeze();
            if (!result.ok) { toast('Unfreeze failed', result.message, 'error'); e.currentTarget.disabled = false; return; }
            close(); toast('Unfreeze submitted', result.message);
          });
          backdrop.querySelector('[data-close="1"]').addEventListener('click', close);
        }
      });
      return;
    }
    openModal({
      title: 'Freeze vault',
      sub: 'Guardian-only onchain action.',
      body: '<div class="field"><label for="freeze-reason">Reason (min 10 chars)</label><textarea class="textarea" id="freeze-reason" placeholder="Describe the suspected issue..."></textarea></div>',
      footer: '<button class="btn btn-quiet" data-close="1">Cancel</button><button class="btn btn-danger" data-confirm>Freeze vault</button>',
      onMount: function (backdrop, close) {
        backdrop.querySelector('[data-confirm]').addEventListener('click', async function (e) {
          const reason = backdrop.querySelector('#freeze-reason').value;
          e.currentTarget.disabled = true;
          const result = await toggleFreeze(reason);
          if (!result.ok) { toast('Freeze failed', result.message, 'error'); e.currentTarget.disabled = false; return; }
          close(); toast('Freeze submitted', result.message);
        });
        backdrop.querySelector('[data-close="1"]').addEventListener('click', close);
      }
    });
  });
}
