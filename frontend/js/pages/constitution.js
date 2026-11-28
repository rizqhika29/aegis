/* Constitution page. */

import { icon, fmtDate, timeAgo, toast, esc } from '../ui.js';
import { getState } from '../store.js';
import { openProposalModal } from '../forms.js';

export function render() {
  const state = getState();
  const active = state.clauses.filter(function (c) { return c.active; });
  const critical = state.clauses.filter(function (c) { return c.severity === 'critical'; });
  const amendments = state.proposals.filter(function (p) {
    return p.category === 'Constitution' || (p.actions || []).some(function (a) { return a.kind === 'add_clause'; });
  });

  const clauses = state.clauses.map(function (c) {
    return '<article class="clause-item ' + (c.active ? '' : 'inactive') + '">' +
      '<div class="clause-top"><span class="clause-id">' + esc(c.id) + '</span><h3>' + esc(c.title) + '</h3>' +
        '<span class="spacer"></span><span class="sev ' + esc(c.severity) + '">' + esc(c.severity) + '</span>' +
        '<span class="tag ' + (c.active ? 'mint' : '') + '">' + (c.active ? 'active' : 'inactive') + '</span></div>' +
      '<p>' + esc(c.text) + '</p>' +
      '<div class="clause-foot"><span>UPDATED ' + fmtDate(c.updatedAt).toUpperCase() + '</span><span>·</span><span>ADDED ' + fmtDate(c.addedAt).toUpperCase() + '</span>' +
        '<button class="btn btn-quiet btn-sm" type="button" data-amend="' + esc(c.id) + '" style="margin-left:auto">Propose amendment</button></div>' +
    '</article>';
  }).join('');

  const history = amendments.slice(0, 5).map(function (p) {
    return '<a class="act-item" href="#/proposals/' + p.id + '" style="text-decoration:none">' +
      '<span class="act-ic ' + (p.status === 'executed' ? 'mint' : p.status === 'vetoed' ? 'rose' : 'amber') + '">' + icon('scroll') + '</span>' +
      '<div><div class="act-text"><b>' + p.id + '</b> ' + esc(p.title) + '</div><div class="tiny dim">' + (p.review ? 'guard ' + p.review.verdict + ' · ' : '') + timeAgo(p.createdAt) + '</div></div>' +
      '<span class="pill ' + (p.status === 'executed' ? 'mint' : p.status === 'vetoed' ? 'rose' : 'amber') + '" style="height:20px;font-size:8px">' + p.status + '</span></a>';
  }).join('');

  return '<div class="page">' +
    '<div class="page-head"><div><span class="eyebrow plain">Charter</span><h1 class="page-title">Constitution</h1>' +
      '<p class="page-sub">A machine-readable charter, versioned on-chain. Every guard review cites the clauses it applied, so a ruling can be argued with the text, not the vibes.</p>' +
      '<div class="row" style="margin-top:12px"><span class="pill mint">version ' + state.dao.constitutionVersion + '</span><span class="tag">' + active.length + ' active</span><span class="tag">' + critical.length + ' critical</span>' +
        '<span class="mono tiny dim" style="margin-left:6px">' + esc(state.dao.charter) + '</span></div></div>' +
      '<div class="page-actions"><button class="btn btn-ghost" type="button" data-copy>' + icon('copy') + 'Copy charter hash</button>' +
        '<button class="btn btn-primary" type="button" data-amend>' + icon('plus') + 'Propose amendment</button></div></div>' +

    '<div class="grid">' +
      '<section class="glass span-8" style="overflow:hidden">' +
        '<div class="spread" style="padding:18px 20px;border-bottom:1px solid var(--line)"><div class="card-title">Active and retired clauses</div>' +
          '<span class="small dim">' + state.clauses.length + ' clauses total</span></div>' + clauses +
        '<div class="note mint" style="margin:16px 20px 20px">' + icon('lock') + '<span>After the first proposal, the owner key cannot edit this document. Amendments are proposal actions, reviewed and voted under the same rules they change.</span></div>' +
      '</section>' +

      '<aside class="span-4 stack">' +
        '<section class="glass card"><div class="card-head"><div><div class="card-title">Amendment path</div><div class="card-sub">Four gates, no shortcuts.</div></div></div>' +
          '<div class="timeline">' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">1 · File the action</div><div class="tl-sub">add_clause / update_clause / set_clause_active</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">2 · Guard review</div><div class="tl-sub">The change is read against the current charter.</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot done"></span><div><div class="tl-title">3 · Weighted vote</div><div class="tl-sub">Quorum on cast weight, approval on support.</div></div></div>' +
            '<div class="tl-item"><span class="tl-dot warn"></span><div><div class="tl-title">4 · Timelock + 2 approvers</div><div class="tl-sub">Then the clause is written and the version bumps.</div></div></div>' +
          '</div></section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Current parameters</div><div class="card-sub">Set by governance, bounded by code.</div></div></div>' +
          '<div class="policy-grid">' +
            '<div class="policy-cell"><div class="l">Quorum</div><div class="v">' + (state.policy.quorumBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Approval</div><div class="v">' + (state.policy.approvalBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Override</div><div class="v">' + (state.policy.overrideBps / 100) + '%</div></div>' +
            '<div class="policy-cell"><div class="l">Escalation ceiling</div><div class="v">' + state.policy.maxAuto + ' GEN</div></div>' +
            '<div class="policy-cell"><div class="l">Approvers</div><div class="v">' + state.policy.minApprovers + '</div></div>' +
            '<div class="policy-cell"><div class="l">Timelock</div><div class="v">' + Math.round(state.policy.timelock / 60) + ' min</div></div>' +
          '</div></section>' +

        '<section class="glass card"><div class="card-head"><div><div class="card-title">Amendment log</div><div class="card-sub">Proposals that touched the charter.</div></div><a class="btn btn-quiet btn-sm" href="#/proposals">All</a></div>' +
          '<div class="activity">' + (history || '<div class="empty" style="padding:16px 0"><p>No amendments filed yet.</p></div>') + '</div>' +
        '</section>' +
      '</aside>' +
    '</div>' +
  '</div>';
}

export function mount(root) {
  root.querySelectorAll('[data-amend]').forEach(function (b) {
    b.addEventListener('click', function () {
      const clauseId = b.getAttribute('data-amend');
      openProposalModal({
        kind: 'add_clause',
        title: clauseId ? 'Amend clause ' + clauseId : 'Adopt a new constitutional clause'
      });
    });
  });
  root.querySelector('[data-copy]').addEventListener('click', function () {
    const state = getState();
    const text = 'Aegis Constitution v' + state.dao.constitutionVersion + '\n\n' + state.clauses.map(function (c) {
      return c.id + ' [' + c.severity + '] ' + c.title + '\n' + c.text;
    }).join('\n\n');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Charter copied', 'Constitution v' + state.dao.constitutionVersion + ' copied as plain text.'); });
  });
}
