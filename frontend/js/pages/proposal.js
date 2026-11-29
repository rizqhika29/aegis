/* Proposal detail. */

import { icon, fmtGen, fmtDate, timeAgo, timeLeft, statusPill, riskBand, toast, esc, shortAddr, openModal } from '../ui.js';
import { getState, tally, totalWeight, actingMember, vote, finalize, execute, cancelProposal, executeChecks, memberByAddress } from '../store.js';
import { openReviewModal } from '../forms.js';
import { isConnected, hasContract } from '../chain.js';

function ensureWallet() {
  if (!hasContract()) { toast('Contract not configured', 'Set contract address in Settings.', 'error'); return false; }
  if (!isConnected()) { toast('Wallet required', 'Connect your wallet to send transactions.', 'error'); return false; }
  return true;
}

function actionLabel(action) {
  if (action.kind === 'transfer') return { kind: 'TRANSFER', body: 'To <span class="mono">' + shortAddr(action.to) + '</span>' + (action.note ? ' · ' + esc(action.note) : '') };
  if (action.kind === 'add_member') return { kind: 'ADD MEMBER', body: '<b>' + esc(shortAddr(action.address)) + '</b> at weight ' + action.weight };
  if (action.kind === 'add_clause') return { kind: 'ADD CLAUSE', body: '<b>' + esc(action.title || action.clause_id) + '</b> · ' + esc(action.severity || 'medium') + ' severity' };
  if (action.kind === 'set_clause_active') return { kind: 'CLAUSE', body: 'Set <b>' + esc(action.clause_id) + '</b> ' + (action.active ? 'active' : 'inactive') };
  if (action.kind === 'set_governance') {
    const bits = [];
    if (action.max_auto_atto != null) bits.push('Escalation ceiling <b>' + fmtGen(Number(action.max_auto_atto) / 1e18, 2) + ' GEN</b>');
    if (action.quorum_bps != null) bits.push('quorum <b>' + (Number(action.quorum_bps) / 100) + '%</b>');
    if (action.approval_bps != null) bits.push('approval <b>' + (Number(action.approval_bps) / 100) + '%</b>');
    if (action.override_bps != null) bits.push('override <b>' + (Number(action.override_bps) / 100) + '%</b>');
    return { kind: 'PARAMETERS', body: bits.length ? bits.join(' · ') : 'Governance parameters' };
  }
  if (action.kind === 'set_execution_policy') {
    const bits = [];
    if (action.min_approvers != null) bits.push('Min approvers <b>' + action.min_approvers + '</b>');
    if (action.timelock_seconds != null) bits.push('Timelock <b>' + Math.round(Number(action.timelock_seconds) / 60) + ' min</b>');
    return { kind: 'EXECUTION POLICY', body: bits.length ? bits.join(' · ') : 'Execution policy' };
  }
  return { kind: String(action.kind || 'ACTION').toUpperCase(), body: esc(action.note || '') };
}

function reviewBlock(p) {
  if (!p.review) {
    return '<section class="glass card"><div class="card-head"><div><div class="card-title">Guard review</div><div class="card-sub">No ruling has been stored for this proposal.</div></div><span class="pill amber">pending</span></div>' +
      '<div class="empty" style="padding:26px 10px"><b>The guard has not run yet.</b><p>Evidence is fetched, hashed and read against the charter before voting opens.</p>' +
      '<button class="btn btn-primary btn-sm" type="button" data-review style="margin-top:8px">' + icon('radar') + 'Run onchain review</button></div></section>';
  }
  const r = p.review;
  const seal = r.verdict === 'veto' ? 'rose' : r.verdict === 'escalate' ? 'amber' : '';
  const clauseMap = getState().clauses;
  return '<section class="glass review-card">' +
    '<div class="review-head"><div class="review-verdict"><span class="verdict-seal ' + seal + '">' + icon(r.verdict === 'veto' ? 'ban' : r.verdict === 'escalate' ? 'alert' : 'shield') + '</span>' +
      '<div><div class="verdict-name" style="color:var(--' + (r.verdict === 'veto' ? 'rose' : r.verdict === 'escalate' ? 'amber' : 'mint') + ')">' + r.verdict.toUpperCase() + '</div>' +
      '<div class="verdict-sub">' + esc(r.id) + ' · ' + esc(r.tier) + ' · ' + timeAgo(r.reviewedAt) + '</div></div></div>' +
      '<div class="risk-gauge"><div class="n ' + (r.risk < 35 ? 'low' : r.risk < 65 ? 'medium' : 'high') + '">' + r.risk + '</div><div class="l">risk / 100</div></div></div>' +
    '<div class="review-body">' +
      '<div class="review-section"><div class="mini-label">Ruling</div><p class="review-reason">' + esc(r.reason) + '</p></div>' +
      '<div class="review-section"><div class="mini-label">Clauses applied</div><div class="flag-row">' +
        (r.clauses || []).map(function (id) {
          const clause = clauseMap.find(function (c) { return c.id === id; });
          return '<span class="tag mint">' + esc(id) + (clause ? ' · ' + esc(clause.title) : '') + '</span>';
        }).join('') + '</div></div>' +
      '<div class="review-section"><div class="mini-label">Findings</div><div class="flag-row">' +
        (r.flags || []).map(function (f) { return '<span class="tag ' + (f.indexOf('unreachable') !== -1 || f.indexOf('undisclosed') !== -1 || f.indexOf('violation') !== -1 ? 'rose' : 'amber') + '">' + esc(f) + '</span>'; }).join('') + '</div></div>' +
      '<div class="review-section"><div class="mini-label">Evidence manifest</div>' +
        ((r.manifest || []).map(function (e) {
          return '<div class="evidence-item"><span class="tag ' + (e.status === 200 ? 'mint' : 'blue') + '">' + (e.status || 'url') + '</span>' +
            '<span class="url">' + esc(e.label || e.url) + '</span><span class="sha">' + esc(e.sha) + '</span></div>';
        }).join('') || '<div class="small dim">No manifest stored.</div>') +
        (r.digest ? '<div class="digest-line" style="margin-top:9px"><span class="ok"></span><span>' + esc(r.digest) + '</span></div>' : '') +
      '</div>' +
    '</div></section>';
}

function votePanel(p, state, t, member) {
  if (p.status === 'allowed' || p.status === 'escalated') {
    return '<section class="glass vote-panel">' +
      '<div class="card-head" style="margin-bottom:12px"><div><div class="card-title">' + (p.status === 'escalated' ? 'Override vote' : 'Cast your vote') + '</div>' +
        '<div class="card-sub">' + Math.round(t.threshold / 100) + '% threshold required</div></div><span class="pill blue">open</span></div>' +
      '<div class="vote-weight"><div><div class="ring-label">Your wallet</div><div><b>' + esc(shortAddr(member.address)) + '</b></div></div>' +
        '<div class="dim small" style="text-align:right">quorum ' + (state.policy.quorumBps / 100) + '%</div></div>' +
      '<div class="vote-btns"><button class="vote-btn" type="button" data-vote="yes">' + icon('check') + 'Vote yes</button>' +
        '<button class="vote-btn against" type="button" data-vote="no">' + icon('x') + 'Vote no</button></div>' +
      '<div class="tally"><div class="tally-row"><span>For ' + t.forWeight + '</span><span>Against ' + t.againstWeight + '</span></div>' +
        '<div class="tally-bar"><i style="width:' + t.supportPct + '%"></i></div>' +
        '<div class="tally-foot"><span>QUORUM ' + t.quorumPct + '% / ' + (state.policy.quorumBps / 100) + '%</span><span>' + t.supportPct + '% SUPPORT</span></div></div>' +
      '<button class="btn btn-primary btn-block" type="button" data-finalize style="margin-top:14px">' + icon('scale') + 'Finalize vote</button>' +
    '</section>';
  }
  if (p.status === 'approved') {
    return '<section class="glass vote-panel"><div class="card-head" style="margin-bottom:10px"><div><div class="card-title">Timelock running</div><div class="card-sub">Approved by ' + t.approvers + ' approvers</div></div><span class="pill mint">passed</span></div>' +
      '<div style="font-family:var(--serif);font-size:44px;line-height:1;letter-spacing:-0.03em" data-countdown="' + (p.timelockEnds || 0) + '">' + timeLeft(p.timelockEnds) + '</div>' +
      '<div class="tiny dim" style="margin-top:6px">UNTIL EXECUTION · ' + Math.round(state.policy.timelock / 60) + ' MINUTE FLOOR</div>' +
      '<div class="tally" style="margin-top:16px"><div class="tally-row"><span>For ' + t.forWeight + '</span><span>Against ' + t.againstWeight + '</span></div><div class="tally-bar"><i style="width:' + t.supportPct + '%"></i></div></div>' +
      '<div class="exec-hint">' + icon('clock') + '<span>Execution unlocks after the onchain timelock reaches zero.</span></div>' +
    '</section>';
  }
  if (p.status === 'pending') {
    return '<section class="glass vote-panel"><div class="card-head" style="margin-bottom:8px"><div><div class="card-title">Awaiting the guard</div><div class="card-sub">Voting opens after review.</div></div><span class="pill amber">review</span></div>' +
      '<p class="small muted">A guardian or the proposer can trigger the onchain guard review.</p>' +
      '<button class="btn btn-primary btn-block" type="button" data-review style="margin-top:14px">' + icon('radar') + 'Run onchain review</button></section>';
  }
  const meta = {
    executed: ['Settled', 'The proposal was executed onchain.', 'mint'],
    vetoed: ['Vetoed by the guard', 'No vote took place. The proposal is closed.', 'rose'],
    rejected: ['Rejected by the council', 'The vote closed without quorum or support.', 'rose'],
    cancelled: ['Cancelled', 'The proposer withdrew the proposal.', 'dim'],
    expired: ['Expired', 'The proposal TTL elapsed before execution.', 'dim']
  };
  const info = meta[p.status] || ['Closed', 'This proposal is no longer active.', 'dim'];
  return '<section class="glass vote-panel"><div class="card-head" style="margin-bottom:8px"><div><div class="card-title">' + info[0] + '</div><div class="card-sub">' + esc(p.id) + '</div></div><span class="pill ' + info[2] + '">' + p.status + '</span></div>' +
    '<p class="small muted">' + info[1] + '</p>' +
    (p.executedAt ? '<div class="note mint" style="margin-top:13px">' + icon('check') + '<span>Executed ' + timeAgo(p.executedAt) + '</span></div>' : '') +
    '<a class="btn btn-ghost btn-block" href="#/proposals" style="margin-top:13px">Back to proposals</a></section>';
}

export function render(params) {
  const state = getState();
  const p = state.proposals.find(function (x) { return x.id === params.id; });
  if (!p) {
    return '<div class="page"><div class="empty"><b>Proposal not found</b><p>It may not exist on the configured contract, or data is still syncing.</p><a class="btn btn-ghost btn-sm" href="#/proposals">All proposals</a></div></div>';
  }
  const member = actingMember();
  const t = tally(p);
  const proposer = memberByAddress(p.proposer);
  const checks = executeChecks(p);
  const ready = checks.every(function (c) { return c.pass; }) && p.status === 'approved' && !state.treasury.frozen;
  const actions = p.actions.map(function (a) {
    const info = actionLabel(a);
    return '<div class="action-item"><span class="action-kind">' + info.kind + '</span><div class="action-body">' + info.body + '</div>' +
      (a.amount ? '<span class="action-amt">' + fmtGen(a.amount) + ' GEN</span>' : '') + '</div>';
  }).join('');

  const timeline = p.timeline.map(function (item) {
    return '<div class="tl-item"><span class="tl-dot ' + (item.state === 'bad' ? 'bad' : item.state === 'warn' ? 'warn' : 'done') + '"></span>' +
      '<div><div class="tl-title">' + esc(item.label) + '</div><div class="tl-sub">' + (item.ts ? timeAgo(item.ts) + ' · ' + fmtDate(item.ts) : '—') + '</div></div></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="row" style="margin-bottom:16px"><a class="btn btn-quiet btn-sm" href="#/proposals">' + icon('arrow') + ' All proposals</a>' +
      '<span class="dim small" style="margin-left:auto">' + esc(p.id) + ' · filed ' + timeAgo(p.createdAt) + '</span></div>' +
    '<div class="detail-grid">' +
      '<div class="detail-main">' +
        '<section class="glass detail-head">' +
          '<div class="detail-kicker">' + statusPill(p.status) + '<span class="tag">' + esc(p.category) + '</span>' +
            '<span class="tag ' + riskBand(p.review ? p.review.risk : null).cls + '">' + (p.review ? 'risk ' + p.review.risk + ' · ' + riskBand(p.review.risk).label : 'unreviewed') + '</span></div>' +
          '<h1 class="detail-title">' + esc(p.title) + '</h1>' +
          '<p class="detail-summary">' + esc(p.summary) + '</p>' +
          '<div class="detail-facts"><div class="fact"><div class="l">Requested</div><div class="v">' + (p.amount ? fmtGen(p.amount) + ' GEN' : 'No payout') + '</div></div>' +
            '<div class="fact"><div class="l">Recipient</div><div class="v">' + esc(p.recipientName) + '</div></div>' +
            '<div class="fact"><div class="l">Proposer</div><div class="v">' + esc(proposer ? proposer.name : shortAddr(p.proposer)) + '</div></div>' +
            '<div class="fact"><div class="l">TTL ends</div><div class="v">' + (p.ttlEnds ? fmtDate(p.ttlEnds) : '—') + '</div></div></div>' +
        '</section>' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Action set</div><div class="card-sub">Parsed from onchain proposal actions.</div></div>' +
          '<span class="tag">' + p.actions.length + ' action' + (p.actions.length === 1 ? '' : 's') + '</span></div>' +
          '<div class="action-list">' + (actions || '<div class="small dim">No actions.</div>') + '</div>' +
          '<details style="margin-top:14px"><summary class="small dim" style="cursor:pointer">Stored action JSON</summary>' +
            '<pre class="mono" style="margin-top:10px;padding:12px;border:1px solid var(--line);border-radius:9px;background:rgba(4,9,15,.6);font-size:10.5px;color:#9db4cf;overflow:auto">' + esc(JSON.stringify(p.actions, null, 2)) + '</pre></details>' +
        '</section>' +
        reviewBlock(p) +
        '<div class="grid" style="gap:16px">' +
          '<section class="glass card span-7"><div class="card-head"><div><div class="card-title">Vote tally</div><div class="card-sub">' + t.cast + ' weight cast.</div></div>' +
            '<span class="pill ' + (t.quorumMet ? 'mint' : 'amber') + '">' + (t.quorumMet ? 'quorum met' : 'quorum ' + t.quorumPct + '%') + '</span></div>' +
            '<div class="tally"><div class="tally-row"><span>For ' + t.forWeight + '</span><span>Against ' + t.againstWeight + '</span></div><div class="tally-bar"><i style="width:' + t.supportPct + '%"></i></div>' +
              '<div class="tally-foot"><span>' + t.supportPct + '% SUPPORT</span><span>' + t.approvers + ' APPROVERS · MIN ' + state.policy.minApprovers + '</span></div></div>' +
          '</section>' +
          '<section class="glass card span-5"><div class="card-head"><div><div class="card-title">Timeline</div></div></div><div class="timeline">' + timeline + '</div></section>' +
        '</div>' +
      '</div>' +
      '<aside class="detail-side">' +
        votePanel(p, state, t, member) +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Execution checks</div><div class="card-sub">' + (p.status === 'executed' ? 'Recorded at execution.' : 'All checks must pass.') + '</div></div>' +
          '<span class="pill ' + (p.status === 'executed' ? 'mint' : ready ? 'mint' : 'dim') + '">' + (p.status === 'executed' ? 'settled' : ready ? 'ready' : 'locked') + '</span></div>' +
          '<div class="checks">' + checks.map(function (c) {
            return '<div class="check ' + (c.pass ? 'pass' : '') + '"><span class="ic">' + (c.pass ? icon('check') : icon('x')) + '</span><span>' + esc(c.label) + '</span><span style="margin-left:auto" class="mono tiny">' + esc(c.value) + '</span></div>';
          }).join('') + '</div>' +
          (p.status === 'approved' ? '<button class="btn btn-primary btn-block" type="button" data-execute style="margin-top:14px"' + (ready ? '' : ' disabled') + '>' + icon('zap') + (ready ? 'Execute now' : state.treasury.frozen ? 'Vault frozen' : 'Waiting on checks') + '</button>' : '') +
          (['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) !== -1 ? '<button class="btn btn-quiet btn-block" type="button" data-cancel style="margin-top:8px">Cancel proposal</button>' : '') +
        '</section>' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Vault</div></div></div>' +
          '<div class="stack" style="gap:8px"><div class="spread small"><span class="dim">Balance</span><b>' + fmtGen(state.treasury.balance, 2) + ' GEN</b></div>' +
            '<div class="spread small"><span class="dim">Frozen</span><b>' + (state.treasury.frozen ? 'Yes' : 'No') + '</b></div></div></section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  const path = window.location.hash.replace('#/proposals/', '');
  const state = getState();
  const p = state.proposals.find(function (x) { return x.id === path; });
  if (!p) return;

  function handle(selector, fn) { root.querySelectorAll(selector).forEach(function (el) { el.addEventListener('click', function () { fn(el); }); }); }
  async function runAction(btn, fn, okTitle) {
    if (!ensureWallet()) return;
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = 'Submitting...'; }
    const result = await fn();
    if (!result.ok) toast(okTitle + ' failed', result.message, 'error');
    else toast(okTitle, result.message || 'Transaction submitted.');
    if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = btn.dataset.orig || 'Retry'; }
  }

  handle('[data-review]', function (el) { openReviewModal(p.id); });
  handle('[data-vote]', function (el) { runAction(el, function () { return vote(p.id, el.getAttribute('data-vote') === 'yes'); }, 'Vote'); });
  handle('[data-finalize]', function (el) { runAction(el, function () { return finalize(p.id); }, 'Finalize'); });
  handle('[data-execute]', function (el) { runAction(el, function () { return execute(p.id); }, 'Execute'); });
  handle('[data-cancel]', function (el) {
    openModal({
      title: 'Cancel this proposal?',
      sub: 'This cannot be undone.',
      body: '<p class="small muted">Cancellation is submitted onchain. Only the proposer can cancel before execution.</p>',
      footer: '<button type="button" class="btn btn-quiet" data-close="1">Keep proposal</button>' +
        '<button type="button" class="btn btn-danger" data-confirm-cancel>' + icon('ban') + 'Cancel proposal</button>',
      onMount: function (backdrop, close) {
        backdrop.querySelector('[data-confirm-cancel]').addEventListener('click', async function (btnEv) {
          const btn = btnEv.currentTarget;
          if (!ensureWallet()) return;
          btn.disabled = true; btn.textContent = 'Submitting...';
          const result = await cancelProposal(p.id);
          if (!result.ok) { toast('Cannot cancel', result.message, 'error'); btn.disabled = false; btn.textContent = 'Cancel proposal'; return; }
          close();
          toast('Proposal cancelled', result.message);
        });
      }
    });
  });

  const countdown = root.querySelector('[data-countdown]');
  if (countdown) {
    const target = Number(countdown.getAttribute('data-countdown'));
    const timer = setInterval(function () {
      if (!document.body.contains(countdown)) { clearInterval(timer); return; }
      countdown.textContent = timeLeft(target);
    }, 1000);
  }
}
