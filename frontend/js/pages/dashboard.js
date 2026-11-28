/* App dashboard. */

import { icon, fmtGen, timeAgo, timeLeft, statusPill, statuses, riskBand, sparkline, toast, esc, shortAddr } from '../ui.js';
import { getState, tally, totalWeight, actingMember, execute, reviewProposal } from '../store.js';
import { openProposalModal, openDepositModal, openReviewModal } from '../forms.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function statCards(state, member) {
  const total = totalWeight();
  const power = member ? Math.round((member.weight / total) * 100) : 0;
  const active = state.proposals.filter(function (p) {
    return ['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) !== -1;
  }).length;
  const reviewed = state.proposals.filter(function (p) { return p.review; });
  const allowed = reviewed.filter(function (p) { return p.review.verdict === 'allow'; }).length;
  const rate = reviewed.length ? Math.round((allowed / reviewed.length) * 100) : 0;

  return '<div class="grid" style="margin-bottom:16px">' +
    '<article class="stat glass span-3"><div class="stat-label">' + icon('vault') + 'Treasury balance</div>' +
      '<div class="stat-value">' + fmtGen(state.treasury.balance, 2) + '<small>GEN</small></div>' +
      '<div class="stat-delta up">' + icon('up') + '+8 GEN this week</div>' +
      '<div class="stat-spark">' + sparkline([96, 102, 99, 110, 108, 118, 124, 128.4], 96, 40) + '</div></article>' +
    '<article class="stat glass span-3"><div class="stat-label">' + icon('scroll') + 'Live proposals</div>' +
      '<div class="stat-value">' + active + '<small>IN FLIGHT</small></div>' +
      '<div class="stat-delta">' + state.proposals.filter(function (p) { return p.status === 'pending'; }).length + ' awaiting guard review</div></article>' +
    '<article class="stat glass span-3"><div class="stat-label">' + icon('radar') + 'Guard allow rate</div>' +
      '<div class="stat-value">' + rate + '<small>%</small></div>' +
      '<div class="stat-delta warn">' + (reviewed.length - allowed) + ' vetoed or escalated</div></article>' +
    '<article class="stat glass span-3"><div class="stat-label">' + icon('scale') + 'Your voting power</div>' +
      '<div class="stat-value">' + (member ? member.weight : 0) + '<small>/ ' + total + '</small></div>' +
      '<div class="stat-delta">' + power + '% of active weight · ' + (member ? member.role : 'observer') + '</div></article>' +
  '</div>';
}

export function render() {
  const state = getState();
  const member = actingMember();
  const total = totalWeight();
  const quorum = Math.round(state.policy.quorumBps / 100);
  const reviewed = state.proposals.filter(function (p) { return p.review; });
  const allowed = reviewed.filter(function (p) { return p.review.verdict === 'allow'; }).length;
  const allowRate = reviewed.length ? Math.round((allowed / reviewed.length) * 100) : 0;
  const active = state.proposals.filter(function (p) {
    return ['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) !== -1;
  });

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

  const activity = state.activity.slice(0, 7).map(function (item) {
    const cls = item.kind === 'veto' ? 'rose' : item.kind === 'escalate' || item.kind === 'approve' ? 'amber' : item.kind === 'execute' || item.kind === 'allow' || item.kind === 'deposit' ? 'mint' : 'blue';
    return '<div class="act-item"><span class="act-ic ' + cls + '">' + icon(item.kind === 'veto' ? 'ban' : item.kind === 'deposit' ? 'vault' : item.kind === 'vote' ? 'scale' : 'check') + '</span>' +
      '<div class="act-text">' + item.text + '</div><span class="act-time">' + timeAgo(item.ts) + '</span></div>';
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
    '<div class="page-head"><div><div class="eyebrow plain">' + greeting() + ', ' + esc(member ? member.name.split(' ')[0] : 'council') + '</div>' +
      '<h1 class="page-title">The vault, at a glance.</h1>' +
      '<p class="page-sub">Aegis is holding ' + fmtGen(state.treasury.balance, 2) + ' GEN behind ' + state.policy.minApprovers + ' approvers and a ' + Math.round(state.policy.timelock / 60) + '-minute timelock. ' + active.length + ' proposals are in flight.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-deposit>' + icon('vault') + 'Deposit</button>' +
        '<button class="btn btn-primary" type="button" data-new>' + icon('plus') + 'New proposal</button></div></div>' +

    statCards(state, member) +

    '<div class="grid">' +
      '<section class="treasury-hero glass span-8">' +
        '<div class="spread"><div><div class="th-label">Guarded treasury</div>' +
          '<div class="th-value">' + fmtGen(state.treasury.balance, 2) + '<small>GEN</small></div>' +
          '<div class="th-meta"><span>Outstanding claims <b>' + fmtGen(state.treasury.outstanding, 2) + ' GEN</b></span>' +
            '<span>Escalation ceiling <b>' + state.policy.maxAuto + ' GEN</b></span>' +
            '<span>Vault <b>' + (state.treasury.frozen ? 'FROZEN' : 'open') + '</b></span></div></div>' +
          '<div class="ring-stack"><div class="ring" style="--p:' + Math.min(100, Math.round((state.treasury.balance / 150) * 100)) + '"><span>' + Math.round((state.treasury.balance / 150) * 100) + '%</span></div><div class="ring-cap">of 150 GEN target</div></div></div>' +
        '<div class="mini-bars">' + [38, 52, 44, 61, 57, 70, 64, 78, 73, 86, 81, 92].map(function (h) { return '<i style="height:' + h + '%"></i>'; }).join('') + '</div>' +
        '<div class="th-actions"><button class="btn btn-primary btn-sm" type="button" data-deposit>' + icon('plus') + 'Add funds</button>' +
          '<a class="btn btn-ghost btn-sm" href="#/treasury">Treasury ledger</a>' +
          '<span class="small dim" style="align-self:center;margin-left:auto">' + state.ledger.length + ' ledger entries · ' + state.members.length + ' members</span></div>' +
      '</section>' +

      '<section class="glass card span-4">' +
        '<div class="card-head"><div><div class="card-title">Guard health</div><div class="card-sub">Constitution v' + state.dao.constitutionVersion + '</div></div><span class="pill mint">nominal</span></div>' +
        '<div class="ring-wrap"><div class="ring" style="--p:' + allowRate + '"><span>' + allowRate + '%</span></div>' +
          '<div><div class="ring-label">allow rate</div><div class="ring-value">' + allowed + ' of ' + reviewed.length + '</div>' +
          '<div class="tiny dim" style="margin-top:2px">reviews with an allow verdict</div></div></div>' +
        '<div class="divider-dotted" style="margin:16px 0"></div>' +
        '<div class="stack" style="gap:9px">' +
          '<div class="spread small"><span class="dim">Quorum threshold</span><b>' + quorum + '% of ' + total + ' weight</b></div>' +
          '<div class="spread small"><span class="dim">Approval threshold</span><b>' + Math.round(state.policy.approvalBps / 100) + '% support</b></div>' +
          '<div class="spread small"><span class="dim">Escalation override</span><b>' + Math.round(state.policy.overrideBps / 100) + '% support</b></div>' +
          '<div class="spread small"><span class="dim">Approver floor</span><b>' + state.policy.minApprovers + ' distinct keys</b></div>' +
        '</div>' +
        '<a class="btn btn-ghost btn-sm btn-block" href="#/guard" style="margin-top:16px">Open guard console ' + icon('arrow') + '</a>' +
      '</section>' +

      '<section class="glass card span-7">' +
        '<div class="card-head"><div><div class="card-title">Proposal pipeline</div><div class="card-sub">Nothing moves without a ruling, a vote and a clock.</div></div>' +
          '<a class="btn btn-quiet btn-sm" href="#/proposals">View all ' + icon('arrow') + '</a></div>' +
        '<div class="kanban">' + columns + '</div>' +
      '</section>' +

      '<section class="glass card span-5">' +
        '<div class="card-head"><div><div class="card-title">Needs attention</div><div class="card-sub">Your next three decisions.</div></div><span class="pill amber">' + active.length + ' open</span></div>' +
        '<div class="activity">' + (attention || '<div class="empty"><b>All clear</b><p>No proposals are waiting on the council.</p></div>') + '</div>' +
      '</section>' +

      '<section class="glass card span-7">' +
        '<div class="card-head"><div><div class="card-title">Activity</div><div class="card-sub">Guard rulings, votes and executions.</div></div><span class="live-dot"></span></div>' +
        '<div class="activity">' + activity + '</div>' +
      '</section>' +

      '<section class="glass card span-5">' +
        '<div class="card-head"><div><div class="card-title">Council composition</div><div class="card-sub">Voting weight by member.</div></div><a class="btn btn-quiet btn-sm" href="#/members">Roster</a></div>' +
        state.members.slice(0, 5).map(function (m) {
          const pct = Math.round((m.weight / total) * 100);
          return '<div style="margin-bottom:12px"><div class="spread small"><span><b class="strong">' + esc(m.name) + '</b> <span class="dim">' + (m.guardian ? 'guardian' : 'member') + '</span></span><span class="mono dim">' + m.weight + '</span></div>' +
            '<div class="weight-bar"><i style="width:' + pct + '%"></i></div></div>';
        }).join('') +
        '<div class="note mint" style="margin-top:14px">' + icon('shield') + '<span>The owner key cannot add members or edit clauses after the first proposal. Those actions need this vote.</span></div>' +
      '</section>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  const buttons = [
    ['[data-new]', function () { openProposalModal(); }],
    ['[data-deposit]', function () { openDepositModal(); }]
  ];
  buttons.forEach(function (entry) {
    root.querySelectorAll(entry[0]).forEach(function (el) {
      el.addEventListener('click', entry[1]);
    });
  });
}
