/* Guard console. */

import { icon, riskBand, timeAgo, fmtGen, toast, esc } from '../ui.js';
import { getState, tally } from '../store.js';
import { openReviewModal } from '../forms.js';

export function render() {
  const state = getState();
  const reviews = state.proposals.filter(function (p) { return p.review; })
    .sort(function (a, b) { return b.review.reviewedAt - a.review.reviewedAt; });
  const allow = reviews.filter(function (p) { return p.review.verdict === 'allow'; }).length;
  const veto = reviews.filter(function (p) { return p.review.verdict === 'veto'; }).length;
  const escalate = reviews.filter(function (p) { return p.review.verdict === 'escalate'; }).length;
  const avg = reviews.length ? Math.round(reviews.reduce(function (s, p) { return s + p.review.risk; }, 0) / reviews.length) : 0;
  const pending = state.proposals.filter(function (p) { return p.status === 'pending'; });
  const allowRate = reviews.length ? Math.round((allow / reviews.length) * 100) : 0;

  const feed = reviews.map(function (p) {
    const r = p.review;
    const tone = r.verdict === 'allow' ? 'mint' : r.verdict === 'veto' ? 'rose' : 'amber';
    return '<a class="glass review-item" href="#/proposals/' + p.id + '">' +
      '<div class="review-item-top"><span class="pill ' + tone + '">' + r.verdict + '</span>' +
        '<span class="tag">' + esc(r.id) + '</span><span class="tag">risk ' + r.risk + '</span>' +
        '<span class="small dim" style="margin-left:auto">' + timeAgo(r.reviewedAt) + '</span></div>' +
      '<h4>' + esc(p.title) + '</h4>' +
      '<p>' + esc(r.reason.length > 190 ? r.reason.slice(0, 187) + '...' : r.reason) + '</p>' +
      '<div class="review-item-meta"><span>' + esc(p.id) + ' · ' + fmtGen(p.amount) + ' GEN</span>' +
        '<span>' + (r.manifest || []).length + ' SOURCES</span><span>' + esc(r.agreement) + '</span>' +
        '<span style="margin-left:auto">' + r.clauses.join(' · ') + '</span></div></a>';
  }).join('');

  const queue = pending.length ? pending.map(function (p) {
    const member = state.members.find(function (m) { return m.address === p.proposer; });
    return '<div class="act-item"><span class="act-ic amber">' + icon('radar') + '</span>' +
      '<div><div class="act-text"><b>' + p.id + '</b> ' + esc(p.title) + '</div><div class="tiny dim">filed by ' + esc(member ? member.name : 'member') + ' · ' + timeAgo(p.createdAt) + '</div></div>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-review="' + p.id + '">Review</button></div>';
  }).join('') : '<div class="empty" style="padding:18px"><b>Queue clear</b><p>Every filed proposal has a ruling.</p></div>';

  const distribution = [
    { label: 'allow', count: allow, color: 'var(--mint)' },
    { label: 'escalate', count: escalate, color: 'var(--amber)' },
    { label: 'veto', count: veto, color: 'var(--rose)' }
  ].map(function (d) {
    const pct = reviews.length ? Math.round((d.count / reviews.length) * 100) : 0;
    return '<div class="dist-row"><span class="lbl">' + d.label + '</span><div class="dist-bar"><i style="width:' + pct + '%;background:' + d.color + '"></i></div><span class="n">' + d.count + '</span></div>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Guard</span><h1 class="page-title">Review console</h1>' +
      '<p class="page-sub">Each ruling binds a verdict to a fetched evidence manifest and the clause set it applied. Validators re-run the review; disagreement is resolved before anything is stored.</p></div>' +
      '<div class="page-actions"><a class="btn btn-ghost" href="#/constitution">' + icon('book') + 'Read the charter</a>' +
        '<button class="btn btn-primary" type="button" data-next ' + (pending.length ? '' : 'disabled') + '>' + icon('radar') + 'Review next proposal</button></div></div>' +

    '<div class="grid" style="margin-bottom:16px">' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('radar') + 'Reviews stored</div><div class="stat-value">' + reviews.length + '<small>RULINGS</small></div><div class="stat-delta">' + allow + ' allow · ' + (veto + escalate) + ' stopped</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('shield') + 'Allow rate</div><div class="stat-value">' + allowRate + '<small>%</small></div><div class="stat-delta up">' + allow + ' of ' + reviews.length + ' proposals</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('alert') + 'Average risk</div><div class="stat-value">' + avg + '<small>/ 100</small></div><div class="stat-delta ' + (avg > 35 ? 'warn' : '') + '">' + riskBand(avg).label + ' band</div></article>' +
      '<article class="stat glass span-3"><div class="stat-label">' + icon('users') + 'Onchain reviews</div><div class="stat-value">' + reviews.length + '<small>STORED</small></div><div class="stat-delta up">consensus-backed rulings</div></article>' +
    '</div>' +

    '<div class="guard-grid">' +
      '<div class="stack">' +
        '<div class="spread"><div class="card-title">Ruling feed</div><span class="small dim">' + reviews.length + ' reviews · newest first</span></div>' +
        '<div class="review-feed">' + (feed || '<div class="empty"><b>No reviews yet</b><p>File a proposal, then run its guard review.</p></div>') + '</div>' +
      '</div>' +

      '<aside class="stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Verdict mix</div><div class="card-sub">Across stored reviews.</div></div></div>' + distribution +
          '<div class="divider-dotted" style="margin:14px 0"></div>' +
          '<div class="small dim">A veto is a hard stop before voting. An escalation keeps the proposal alive but raises the bar to ' + Math.round(state.policy.overrideBps / 100) + '% override.</div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Pending queue</div><div class="card-sub">Rulings the council is waiting on.</div></div><span class="pill ' + (pending.length ? 'amber' : 'mint') + '">' + pending.length + '</span></div>' +
          '<div class="activity">' + queue + '</div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">How a ruling is made</div></div></div>' +
          '<div class="timeline">' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">Leader executes</div><div class="tl-sub">Fetch, parse and reason inside the nondeterministic VM.</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">Validators replay</div><div class="tl-sub">Same inputs, independent runs, compared output.</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">Verdict is stored</div><div class="tl-sub">Verdict, risk, flags, manifest digest and clause set.</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot warn"></span><div><div class="tl-title">Vote opens</div><div class="tl-sub">Only an allow or escalation reaches the council.</div></div></div>' +
          '</div>' +
          '<div class="note mint" style="margin-top:12px">' + icon('shield') + '<span>Deterministic overrides beat the model: frozen vaults, the escalation ceiling and related-party checks are code, not prose.</span></div>' +
        '</section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Guardians</div><div class="card-sub">Freeze authority, no spending power.</div></div></div>' +
          state.members.filter(function (m) { return m.guardian; }).map(function (m) {
            return '<div class="spread small" style="padding:5px 0"><span><b class="strong">' + esc(m.name) + '</b></span><span class="tag mint">can freeze</span></div>';
          }).join('') +
        '</section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelectorAll('[data-review]').forEach(function (b) {
    b.addEventListener('click', function () { openReviewModal(b.getAttribute('data-review')); });
  });
  const next = root.querySelector('[data-next]');
  if (next) next.addEventListener('click', function () {
    const pending = getState().proposals.filter(function (p) { return p.status === 'pending'; });
    if (!pending.length) { toast('Queue clear', 'No proposal is waiting for a ruling.', 'warn'); return; }
    openReviewModal(pending[0].id);
  });
}
