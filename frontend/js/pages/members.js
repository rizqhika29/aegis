/* Council / members page. */

import { icon, fmtDate, toast, esc, shortAddr, initials } from '../ui.js';
import { getState, totalWeight, actingMember, proposalById } from '../store.js';
import { openProposalModal } from '../forms.js';

export function render() {
  const state = getState();
  const total = totalWeight();
  const guardians = state.members.filter(function (m) { return m.guardian; });
  const me = actingMember();
  const quorumWeight = Math.ceil(total * state.policy.quorumBps / 10000);

  const cards = state.members.map(function (m) {
    const pct = Math.round((m.weight / total) * 100);
    return '<article class="glass member-card">' +
      '<span class="member-role"><span class="tag ' + (m.role === 'Owner' ? 'amber' : m.guardian ? 'mint' : '') + '">' + esc(m.role) + '</span></span>' +
      '<div class="member-top"><span class="avatar h' + (m.hue + 1) + '">' + esc(initials(m.name)) + '</span>' +
        '<div><div class="member-name">' + esc(m.name) + ' ' + (me && me.address === m.address ? '<span class="tiny mint">· you</span>' : '') + '</div>' +
        '<div class="member-addr">' + esc(m.handle) + ' · ' + shortAddr(m.address) + '</div></div></div>' +
      '<div class="weight-line"><div><span class="w">' + m.weight + '</span> <span class="tiny dim">weight</span></div><span class="p">' + pct + '% OF ' + total + '</span></div>' +
      '<div class="weight-bar"><i style="width:' + Math.max(4, pct) + '%"></i></div>' +
      '<div class="member-foot"><span>Joined ' + fmtDate(m.joinedAt) + '</span><span>' + (m.guardian ? 'Freeze authority' : 'Vote only') + '</span></div>' +
    '</article>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Council</span><h1 class="page-title">Council</h1>' +
      '<p class="page-sub">' + state.members.length + ' seats, ' + total + ' total weight, ' + quorumWeight + ' weight needed for quorum. Joining, leaving and re-weighting all run through the same three gates as a payout.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-copy-all>' + icon('copy') + 'Copy addresses</button>' +
        '<button class="btn btn-primary" type="button" data-add>' + icon('plus') + 'Propose a member</button></div></div>' +

    '<div class="grid council-stats" style="margin-bottom:16px">' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('users') + 'Active seats</div><div class="stat-value">' + state.members.length + '</div><div class="stat-delta">' + guardians.length + ' guardians with freeze authority</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('scale') + 'Total weight</div><div class="stat-value">' + total + '<small>VOTES</small></div><div class="stat-delta">' + Math.round(10000 / total) / 100 + '% per unit</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('shield') + 'Quorum</div><div class="stat-value">' + (state.policy.quorumBps / 100) + '<small>%</small></div><div class="stat-delta">' + quorumWeight + ' weight must vote</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('lock') + 'Approvers</div><div class="stat-value">' + state.policy.minApprovers + '<small>KEYS</small></div><div class="stat-delta">distinct signers before execution</div></article>' +
    '</div>' +

    '<div class="grid">' +
      '<section class="span-8"><div class="row" style="margin-bottom:12px"><span class="card-title">Roster</span><span class="tag">' + state.members.filter(function (m) { return m.guardian; }).length + ' guardians</span></div>' +
        '<div class="member-grid">' + cards + '</div></section>' +

      '<aside class="span-4 stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Guardian council</div><div class="card-sub">Break glass, but not the rules.</div></div><span class="pill mint">' + guardians.length + ' active</span></div>' +
          '<p class="small muted">Guardians can freeze the vault the moment they suspect fraud; only the owner can unfreeze it. They cannot move funds, add members or edit clauses — those need the full path.</p>' +
          '<div class="divider-dotted" style="margin:14px 0"></div>' +
          guardians.map(function (m) {
            return '<div class="act-item"><span class="avatar h' + (m.hue + 1) + '" style="width:28px;height:28px;font-size:9px;border-radius:8px">' + esc(initials(m.name)) + '</span>' +
              '<div><div class="small"><b class="strong">' + esc(m.name) + '</b></div><div class="tiny dim">' + shortAddr(m.address) + ' · weight ' + m.weight + '</div></div>' +
              '<span class="tag mint">guardian</span></div>';
          }).join('') +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Membership rules</div><div class="card-sub">Enforced by the contract.</div></div></div>' +
          '<div class="checks">' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Owner may seed members before proposal #1</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>After that, membership is a proposal action</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Weight bounded 1–1000 per member</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Removal cannot orphan the approver floor</span></div>' +
            '<div class="check pass"><span class="ic">' + icon('check') + '</span><span>Quorum and approval are separate tests</span></div>' +
          '</div>' +
          '<div class="note" style="margin-top:14px">' + icon('alert') + '<span>The demo lets you file the proposal directly; on Studio it would need a guardian review, a vote, two approvers and the timelock.</span></div>' +
        '</section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelector('[data-add]').addEventListener('click', function () {
    openProposalModal({ kind: 'add_member' });
  });
  root.querySelector('[data-copy-all]').addEventListener('click', function () {
    const state = getState();
    const text = state.members.map(function (m) { return m.name + ' ' + m.address; }).join('\n');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied', 'Member addresses copied to the clipboard.'); });
  });
}
