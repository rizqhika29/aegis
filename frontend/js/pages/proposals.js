/* Proposals index. */

import { icon, fmtGen, timeAgo, timeLeft, statusPill, riskBand, toast, esc } from '../ui.js';
import { getState, tally, refresh } from '../store.js';
import { openProposalModal, openReviewModal } from '../forms.js';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Guard review' },
  { key: 'allowed', label: 'Voting' },
  { key: 'escalated', label: 'Escalated' },
  { key: 'approved', label: 'Timelock' },
  { key: 'executed', label: 'Executed' },
  { key: 'closed', label: 'Closed' }
];

function matchesFilter(p, key) {
  if (key === 'all') return true;
  if (key === 'closed') return ['vetoed', 'rejected', 'cancelled', 'expired'].indexOf(p.status) !== -1;
  return p.status === key;
}

function row(p, state) {
  const t = tally(p);
  const proposer = state.members.find(function (m) { return m.address === p.proposer; });
  const band = riskBand(p.review ? p.review.risk : null);
  const timing = p.status === 'approved' ? 'executes in ' + timeLeft(p.timelockEnds)
    : p.status === 'pending' ? 'awaiting review'
    : p.status === 'executed' ? timeAgo(p.executedAt)
    : p.status === 'escalated' ? t.supportPct + '% override'
    : p.finalizedAt ? 'closed ' + timeAgo(p.finalizedAt)
    : 'filed ' + timeAgo(p.createdAt);
  const search = (p.id + ' ' + p.title + ' ' + p.category + ' ' + (proposer ? proposer.name : '')).toLowerCase();
  return '<a class="prop-row" href="#/proposals/' + p.id + '" data-status="' + p.status + '" data-search="' + esc(search) + '">' +
    '<div class="prop-main"><div class="prop-id">' + p.id + ' <span class="tag">' + esc(p.category) + '</span>' +
      '<span class="tag ' + band.cls + '">' + (p.review ? 'risk ' + p.review.risk : 'unreviewed') + '</span></div>' +
      '<div class="prop-title">' + esc(p.title) + '</div>' +
      '<div class="prop-meta"><span>' + esc(proposer ? proposer.name : 'Unknown') + '</span><span class="dot"></span>' +
        '<span>' + timing + '</span><span class="dot"></span><span>' + t.approvers + ' approvers</span></div></div>' +
    '<div class="prop-money"><b>' + (p.amount ? fmtGen(p.amount) + ' GEN' : '—') + '</b><span>' + esc(p.recipientName) + '</span></div>' +
    '<div class="prop-state">' + statusPill(p.status) + '<div class="vote-mini"><i style="width:' + Math.max(3, t.supportPct) + '%"></i></div>' +
      '<div class="tiny dim" style="margin-top:4px">' + (t.cast ? t.supportPct + '% support · ' + t.quorumPct + '% quorum' : 'no votes yet') + '</div></div>' +
  '</a>';
}

export function render() {
  const state = getState();
  const counts = {};
  FILTERS.forEach(function (f) {
    counts[f.key] = state.proposals.filter(function (p) { return matchesFilter(p, f.key); }).length;
  });
  const rows = state.proposals.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).map(function (p) {
    return row(p, state);
  }).join('');

  const pending = state.proposals.filter(function (p) { return p.status === 'pending'; }).length;
  const allocated = state.proposals.filter(function (p) { return p.status === 'executed' && p.amount > 0; })
    .reduce(function (s, p) { return s + p.amount; }, 0);

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Governance</span>' +
      '<h1 class="page-title">Proposals</h1>' +
      '<p class="page-sub">Every item carries its guard review, evidence manifest and vote tally. ' + pending + (pending === 1 ? ' proposal is' : ' proposals are') + ' waiting on a ruling; ' + fmtGen(allocated, 2) + ' GEN has cleared the full path.</p></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-refresh>' + icon('refresh') + 'Refresh</button>' +
        '<button class="btn btn-primary" type="button" data-new>' + icon('plus') + 'New proposal</button></div></div>' +

    '<div class="toolbar">' +
      '<div class="tabs" role="tablist">' + FILTERS.map(function (f, i) {
        return '<button class="tab' + (i === 0 ? ' active' : '') + '" type="button" data-filter="' + f.key + '">' + f.label + '<span class="count">' + counts[f.key] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="searchbox">' + icon('search') + '<input id="prop-search" type="search" placeholder="Search title, id, proposer" aria-label="Search proposals" /></div>' +
    '</div>' +

    '<div class="prop-list" id="prop-list">' + (rows || '<div class="empty"><b>No proposals yet</b><p>File the first one to close the owner setup window.</p></div>') + '</div>' +
    '<div class="empty" id="prop-none" hidden><b>No matches</b><p>Try another status filter or a shorter search term.</p></div>' +
  '</div>';
}

export function mount(root) {
  let filter = 'all';
  const search = root.querySelector('#prop-search');
  const rows = Array.from(root.querySelectorAll('.prop-row'));
  const none = root.querySelector('#prop-none');
  const list = root.querySelector('#prop-list');

  function apply() {
    const query = (search ? search.value : '').trim().toLowerCase();
    let visible = 0;
    rows.forEach(function (row) {
      const status = row.getAttribute('data-status');
      const okStatus = filter === 'all' ? true
        : filter === 'closed' ? ['vetoed', 'rejected', 'cancelled', 'expired'].indexOf(status) !== -1
        : status === filter;
      const okQuery = !query || row.getAttribute('data-search').indexOf(query) !== -1;
      const show = okStatus && okQuery;
      row.hidden = !show;
      if (show) visible += 1;
    });
    if (none) none.hidden = visible !== 0 || rows.length === 0;
    if (list) list.hidden = visible === 0 && rows.length > 0;
  }

  root.querySelectorAll('[data-filter]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      filter = tab.getAttribute('data-filter');
      root.querySelectorAll('[data-filter]').forEach(function (other) { other.classList.toggle('active', other === tab); });
      apply();
    });
  });
  if (search) search.addEventListener('input', apply);
  root.querySelector('[data-new]').addEventListener('click', function () { openProposalModal(); });
  root.querySelector('[data-refresh]').addEventListener('click', async function (e) {
    const btn = e.currentTarget;
    btn.disabled = true;
    await refresh(true);
    btn.disabled = false;
    toast('Synced', 'Onchain state refreshed.');
  });
}
