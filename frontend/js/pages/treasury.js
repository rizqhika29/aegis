/* Treasury page. */

import { icon, fmtGen, timeAgo, fmtDate, toast, esc, shortAddr } from '../ui.js';
import { getState, actingMember, claim, toggleFreeze, memberByAddress } from '../store.js';
import { openDepositModal } from '../forms.js';

export function render() {
  const state = getState();
  const member = actingMember();
  const claimable = member ? (state.claimable[member.address] || 0) : 0;
  const canControl = state.treasury.frozen ? member.address === state.dao.owner : member.guardian;
  const covered = Math.round((state.treasury.balance / Math.max(1, state.treasury.balance + state.treasury.outstanding)) * 100);
  const executed = state.proposals.filter(function (p) { return p.status === 'executed' && p.amount > 0; });
  const volume = executed.reduce(function (s, p) { return s + p.amount; }, 0);
  const inflow = state.ledger.filter(function (l) { return l.amount > 0; }).reduce(function (s, l) { return s + l.amount; }, 0);

  const ledger = state.ledger.map(function (l) {
    const credit = l.amount > 0;
    return '<tr><td><div class="row" style="gap:8px"><span class="act-ic ' + (credit ? 'mint' : 'amber') + '">' + icon(credit ? 'up' : 'send') + '</span>' +
      '<div><b>' + esc(l.label) + '</b><div class="tiny dim mono">' + esc(l.id) + '</div></div></div></td>' +
      '<td>' + esc(l.counterparty || shortAddr(l.address)) + '</td>' +
      '<td class="mono tiny">' + fmtDate(l.ts) + '</td>' +
      '<td class="num ' + (credit ? 'mint' : 'rose') + '">' + (credit ? '+' : '') + fmtGen(l.amount, 2) + ' GEN</td>' +
      '<td class="num tiny dim">' + timeAgo(l.ts) + '</td></tr>';
  }).join('');

  const claims = state.members.filter(function (m) {
    return (state.claimable[m.address] || 0) > 0;
  }).map(function (m) {
    return '<div class="act-item"><span class="avatar h' + (m.hue + 1) + '" style="width:30px;height:30px;font-size:9px;border-radius:8px">' + esc(m.name[0]) + '</span>' +
      '<div><div class="small"><b class="strong">' + esc(m.name) + '</b></div><div class="tiny dim mono">' + shortAddr(m.address) + '</div></div>' +
      '<span class="mono mint small">' + fmtGen(state.claimable[m.address], 2) + ' GEN</span></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Vault</span><h1 class="page-title">Treasury</h1>' +
      '<p class="page-sub">The vault only pays what the guard allowed, the council approved and the timelock released. Claims are credited, not pushed — the two-step recovery path is part of the design.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-freeze' + (canControl ? '' : ' disabled title="' + (state.treasury.frozen ? 'Only the owner can unfreeze the vault' : 'Switch to a guardian identity to freeze the vault') + '"') + '>' + icon('lock') + (state.treasury.frozen ? 'Unfreeze vault' : 'Guardian freeze') + '</button></div></div>' +

    '<div class="grid" style="margin-bottom:16px">' +
      '<section class="treasury-hero glass span-8">' +
        '<div class="spread"><div><div class="th-label">Guarded balance</div><div class="th-value">' + fmtGen(state.treasury.balance, 2) + '<small>GEN</small></div>' +
          '<div class="th-meta"><span>Outstanding claims <b>' + fmtGen(state.treasury.outstanding, 2) + ' GEN</b></span><span>Lifetime inflow <b>' + fmtGen(inflow, 2) + ' GEN</b></span></div></div>' +
          '<div style="text-align:right"><span class="pill ' + (state.treasury.frozen ? 'rose' : 'mint') + '">' + (state.treasury.frozen ? 'frozen' : 'vault open') + '</span>' +
            '<div class="mono tiny dim" style="margin-top:8px">' + shortAddr(state.dao.contract) + '</div></div></div>' +
        '<div class="th-actions"><button class="btn btn-primary btn-sm" type="button" data-deposit>' + icon('plus') + 'Deposit GEN</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-claim ' + (claimable > 0 && !state.treasury.frozen ? '' : 'disabled') + (state.treasury.frozen ? ' title="Claims are paused while the vault is frozen"' : '') + '>' + icon('send') + (state.treasury.frozen ? 'Claims paused' : 'Claim ' + fmtGen(claimable, 2) + ' GEN') + '</button>' +
          '<span class="small dim" style="align-self:center;margin-left:auto">' + executed.length + ' executed payout' + (executed.length === 1 ? '' : 's') + ' · ' + fmtGen(volume, 2) + ' GEN</span></div>' +
      '</section>' +

      '<section class="glass card span-4"><div class="card-head"><div><div class="card-title">Solvency</div><div class="card-sub">Balance against outstanding claims.</div></div><span class="pill mint">healthy</span></div>' +
        '<div class="ring-wrap"><div class="ring" style="--p:' + covered + '"><span>' + covered + '%</span></div><div><div class="ring-label">covered</div>' +
          '<div class="ring-value">' + fmtGen(state.treasury.balance, 2) + ' GEN</div><div class="tiny dim">liquid against ' + fmtGen(state.treasury.outstanding, 2) + ' owed</div></div></div>' +
        '<div class="divider-dotted" style="margin:16px 0"></div>' +
        '<div class="stack" style="gap:9px"><div class="spread small"><span class="dim">Escalation ceiling</span><b>' + state.policy.maxAuto + ' GEN</b></div>' +
          '<div class="spread small"><span class="dim">Approver floor</span><b>' + state.policy.minApprovers + ' keys</b></div>' +
          '<div class="spread small"><span class="dim">Claim recovery</span><b>owner request + guardian</b></div></div>' +
      '</section>' +

      '<section class="glass card span-8"><div class="card-head"><div><div class="card-title">Ledger</div><div class="card-sub">Deposits, executed payouts and claims.</div></div>' +
        '<span class="tag">' + state.ledger.length + ' entries</span></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr><th>Entry</th><th>Counterparty</th><th>Date</th><th class="num">Amount</th><th class="num">Age</th></tr></thead>' +
        '<tbody>' + ledger + '</tbody></table></div>' +
      '</section>' +

      '<div class="span-4 stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Outstanding claims</div><div class="card-sub">Credited after execution.</div></div><span class="pill amber">' + (claims ? 'action' : 'clear') + '</span></div>' +
          (claims || '<div class="empty" style="padding:16px 0"><p>No claimable balances right now.</p></div>') +
          '<div class="note" style="margin-top:12px">' + icon('alert') + '<span>A failed transfer does not vanish: the contract keeps the claim credit and retries it as a second step.</span></div>' +
        '</section>' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Vault controls</div><div class="card-sub">Who can stop a payout.</div></div></div>' +
          '<div class="checks">' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Guardian freeze (instant)</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Owner unfreeze only</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Two distinct approvers</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>60-minute timelock</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>14-day proposal expiry</span></div>' +
          '</div>' +
          '<div class="mono tiny dim" style="margin-top:12px">GUARDIANS · ' + state.members.filter(function (m) { return m.guardian; }).map(function (m) { return esc(m.name); }).join(' / ') + '</div>' +
        '</section>' +
      '</div>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelectorAll('[data-deposit]').forEach(function (b) { b.addEventListener('click', openDepositModal); });
  root.querySelector('[data-claim]').addEventListener('click', function () {
    const result = claim();
    toast(result.ok ? 'Claim settled' : 'Nothing to claim', result.message, result.ok ? '' : 'warn');
  });
  root.querySelector('[data-freeze]').addEventListener('click', function () {
    const result = toggleFreeze();
    toast(result.ok ? 'Vault control' : 'Not allowed', result.message, result.ok ? '' : 'error');
  });
}
