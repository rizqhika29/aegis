/* App dashboard. */

import { icon, fmtGen, timeAgo, timeLeft, statusPill, riskBand, toast, esc, shortAddr } from '../ui.js';
import { getState, tally, totalWeight, actingMember } from '../store.js';
import { openProposalModal, openDepositModal } from '../forms.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function render() {
  const state = getState();
  const member = actingMember();
  const total = totalWeight();
  const reviewed = state.proposals.filter(function (p) { return p.review; });
  const allowed = reviewed.filter(function (p) { return p.review.verdict === 'allow'; }).length;
  const allowRate = reviewed.length ? Math.round((allowed / reviewed.length) * 100) : 0;
  const active = state.proposals.filter(function (p) {
    return ['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) !== -1;
  });
  const pending = state.proposals.filter(function (p) { return p.status === 'pending'; }).length;

  const columns = [
    { key: 'pending', label: 'Guard review', items: active.filter(function (p) { return p.status === 'pending'; }) },
    { key: 'voting', label: 'Voting', items: active.filter(function (p) { return p.status === 'allowed' || p.status === 'escalated'; }) },
    { key: 'timelock', label: 'Timelock', items: active.filter(function (p) { return p.status === 'approved'; }) }
  ].map(function (col) {
    const cards = col.items.length ? col.items.slice(0, 3).map(function (p) {
      const t = tally(p);
      return '<a class="k-card" href="#/proposals/' + p.id + '">' +
        '<div class="k-id">' + p.id + ' · ' + esc(p.category) + '</div>' +
        '<div class="k-title">' + esc(p.title) + '</div>' +
        '<div class="k-meta"><span>' + (p.amount ? fmtGen(p.amount) + ' GEN' : 'Governance') + '</span>' +
          '<b>' + (p.status === 'approved' ? timeLeft(p.timelockEnds) : p.status === 'pending' ? timeAgo(p.createdAt) : t.supportPct + '% yes') + '</b></div></a>';
    }).join('') : '<div class="empty" style="padding:20px 8px"><p>Nothing here yet.</p></div>';
    return '<div class="kanban-col"><div class="kanban-head"><span>' + col.label + '</span><b>' + col.items.length + '</b></div>' + cards + '</div>';
  }).join('');

  const activity = (state.activity || []).slice(0, 7).map(function (item) {
    const cls = item.kind === 'veto' ? 'rose' : item.kind === 'escalate' || item.kind === 'approve' ? 'amber' : item.kind === 'execute' || item.kind === 'allow' || item.kind === 'deposit' ? 'mint' : 'blue';
    return '<div class="act-item"><span class="act-ic ' + cls + '">' + icon(item.kind === 'veto' ? 'ban' : item.kind === 'deposit' ? 'vault' : item.kind === 'vote' ? 'scale' : 'check') + '</span>' +
      '<div class="act-text">' + item.text + '</div><span class="act-time">' + (item.ts ? timeAgo(item.ts) : '') + '</span></div>';
  }).join('');

  const attention = active.slice(0, 3).map(function (p) {
    const t = tally(p);
    return '<div class="act-item" style="align-items:center"><span class="act-ic ' + (p.status === 'pending' ? 'amber' : p.status === 'approved' ? 'mint' : 'blue') + '">' +
      icon(p.status === 'pending' ? 'radar' : p.status === 'approved' ? 'clock' : 'scale') + '</span>' +
      '<div><div class="act-text"><b>' + p.id + '</b> ' + esc(p.title) + '</div>' +
      '<div class="tiny dim" style="margin-top:2px">' + statusPill(p.status) + ' <span style="margin-left:7px">' + (p.status === 'approved' ? 'Executable in ' + timeLeft(p.timelockEnds) : p.status === 'pending' ? 'No ruling yet' : t.supportPct + '% support · needs ' + Math.round(t.threshold / 100) + '%') + '</span></div></div>' +
      '<a class="btn btn-ghost btn-sm" href="#/proposals/' + p.id + '">Open</a></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><div class="eyebrow plain">' + greeting() + ', ' + esc(member ? (member.name || shortAddr(member.address)).split(' ')[0] : 'council') + '</div>' +
      '<h1 class="page-title">The vault, at a glance.</h1>' +
      '<p class="page-sub">Onchain treasury balance is ' + fmtGen(state.treasury.balance, 2) + ' GEN. ' + active.length + ' proposal' + (active.length === 1 ? ' is' : 's are') + ' in flight.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-deposit>' + icon('vault') + 'Deposit</button>' +
        '<button class="btn btn-primary" type="button" data-new>' + icon('plus') + 'New proposal</button></div></div>' +

    '<div class="grid" style="margin-bottom:16px">' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('vault') + 'Treasury balance</div><div class="stat-value">' + fmtGen(state.treasury.balance, 2) + '<small>GEN</small></div><div class="stat-delta">' + (state.treasury.frozen ? 'Vault frozen' : 'Vault open') + '</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('scroll') + 'Live proposals</div><div class="stat-value">' + active.length + '<small>IN FLIGHT</small></div><div class="stat-delta">' + pending + ' awaiting guard review</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('radar') + 'Guard allow rate</div><div class="stat-value">' + allowRate + '<small>%</small></div><div class="stat-delta ' + ((reviewed.length - allowed) ? 'warn' : '') + '">' + (reviewed.length - allowed) + ' vetoed/escalated</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('scale') + 'Total weight</div><div class="stat-value">' + total + '<small>WEIGHT</small></div><div class="stat-delta">' + state.members.length + ' tracked members</div></article>' +
    '</div>' +

    '<div class="grid">' +
      '<section class="glass card span-7">' +
        '<div class="card-head"><div><div class="card-title">Proposal pipeline</div><div class="card-sub">Onchain status from the configured contract.</div></div>' +
          '<a class="btn btn-quiet btn-sm" href="#/proposals">View all ' + icon('arrow') + '</a></div>' +
        '<div class="kanban">' + columns + '</div>' +
      '</section>' +

      '<section class="glass card span-5">' +
        '<div class="card-head"><div><div class="card-title">Needs attention</div><div class="card-sub">Your next decisions.</div></div><span class="pill amber">' + active.length + ' open</span></div>' +
        '<div class="activity">' + (attention || '<div class="empty"><b>All clear</b><p>No proposals are waiting on the council.</p></div>') + '</div>' +
      '</section>' +

      '<section class="glass card span-7">' +
        '<div class="card-head"><div><div class="card-title">Activity</div><div class="card-sub">Derived from onchain proposal/review timestamps.</div></div><span class="live-dot"></span></div>' +
        '<div class="activity">' + (activity || '<div class="empty"><p>No onchain activity yet.</p></div>') + '</div>' +
      '</section>' +

      '<section class="glass card span-5">' +
        '<div class="card-head"><div><div class="card-title">Governance</div><div class="card-sub">Onchain policy parameters.</div></div><a class="btn btn-quiet btn-sm" href="#/settings">Settings</a></div>' +
        '<div class="stack" style="gap:9px">' +
          '<div class="spread small"><span class="dim">Quorum</span><b>' + (state.policy.quorumBps / 100) + '%</b></div>' +
          '<div class="spread small"><span class="dim">Approval</span><b>' + (state.policy.approvalBps / 100) + '%</b></div>' +
          '<div class="spread small"><span class="dim">Override</span><b>' + (state.policy.overrideBps / 100) + '%</b></div>' +
          '<div class="spread small"><span class="dim">Min approvers</span><b>' + state.policy.minApprovers + '</b></div>' +
          '<div class="spread small"><span class="dim">Timelock</span><b>' + Math.round(state.policy.timelock / 60) + ' min</b></div>' +
        '</div>' +
      '</section>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelectorAll('[data-new]').forEach(function (el) { el.addEventListener('click', function () { openProposalModal(); }); });
  root.querySelectorAll('[data-deposit]').forEach(function (el) { el.addEventListener('click', function () { openDepositModal(); }); });
}
