/* Onchain store for Aegis. Reads from GenLayer contract, writes via wallet. */

import { getConfig, hasContract, readContract, writeContract, getAccount, isConnected, normalizeError } from './chain.js';

let state = emptyState();
let loading = false;
let loadError = '';
let refreshTimer = null;
let refreshSeq = 0;
let lastRefreshAt = 0;

function emptyState() {
  return {
    version: 2,
    onchain: true,
    loading: true,
    error: '',
    dao: {
      name: 'Aegis',
      tagline: 'Constitutional guardrails for the Aegis treasury',
      owner: '',
      contract: getConfig().contract || '',
      network: getConfig().network || 'studionet',
      chainId: 0,
      charter: 'Founding Charter',
      constitutionVersion: 0
    },
    policy: {
      quorumBps: 3000,
      approvalBps: 5100,
      overrideBps: 6600,
      maxAuto: 10,
      minApprovers: 2,
      timelock: 3600,
      ttl: 1209600
    },
    treasury: { balance: 0, outstanding: 0, frozen: false },
    members: [],
    guardians: [],
    clauses: [],
    proposals: [],
    ledger: [],
    activity: [],
    acting: getAccount() || '',
    claimable: {}
  };
}

function emit() { window.dispatchEvent(new CustomEvent('aegis:change')); }

export function getState() { return state; }
export function isLoading() { return loading; }
export function getLoadError() { return loadError; }

export function actingMember() {
  const acct = getAccount();
  if (acct) {
    const found = state.members.find(function (m) { return same(m.address, acct); });
    if (found) return found;
    return { address: acct, name: short(acct), handle: short(acct), weight: 0, role: 'Connected wallet', guardian: false, joinedAt: 0, active: false, hue: 0 };
  }
  return state.members[0] || { address: '', name: 'Not connected', handle: '', weight: 0, role: 'Observer', guardian: false, joinedAt: 0, active: false, hue: 0 };
}

export function setActing() { /* onchain: acting is connected wallet */ }

export function updateConfig() { /* handled by chain config */ }

function same(a, b) { return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }
function short(addr) { if (!addr) return ''; return addr.slice(0, 6) + '...' + addr.slice(-4); }
function attoToGen(atto) { const n = Number(atto || 0); return n / 1e18; }
function genToAtto(gen) { const n = Number(gen || 0); return BigInt(Math.round(n * 1e18)); }
function tsFromIso(iso) { if (!iso) return 0; const t = Date.parse(iso); return Number.isFinite(t) ? t : 0; }
function tsFromUnix(u) { const n = Number(u || 0); return n > 0 ? n * 1000 : 0; }

export function totalWeight() {
  return state.members.filter(function (m) { return m.active; }).reduce(function (sum, m) { return sum + Number(m.weight || 0); }, 0);
}

export function memberByAddress(address) {
  return state.members.find(function (m) { return same(m.address, address); });
}

export function proposalById(id) {
  return state.proposals.find(function (p) { return p.id === id; });
}

export function tally(p) {
  const forWeight = Number(p.forVotes || 0);
  const againstWeight = Number(p.againstVotes || 0);
  const cast = forWeight + againstWeight;
  const total = totalWeight() || Number(p.totalWeight || 0);
  const quorumMet = cast * 10000 >= total * state.policy.quorumBps;
  const supportBps = cast ? Math.round((forWeight / cast) * 10000) : 0;
  const threshold = p.status === 'escalated' ? state.policy.overrideBps : state.policy.approvalBps;
  const voters = (p.voters || []).map(function (v) {
    const member = memberByAddress(v.address);
    return { address: v.address, member: member, support: !!v.support, weight: Number(v.weight || (member ? member.weight : 0)) };
  });
  return {
    forWeight: forWeight,
    againstWeight: againstWeight,
    cast: cast,
    approvers: Number(p.approvers || 0),
    voters: voters,
    quorumMet: quorumMet,
    supportBps: supportBps,
    threshold: threshold,
    supportPct: cast ? Math.round((forWeight / cast) * 100) : 0,
    quorumPct: total ? Math.min(100, Math.round((cast / Math.max(1, total)) * 100)) : 0
  };
}

function statusFromContract(s) {
  const v = String(s || '').toLowerCase();
  const allowed = ['pending', 'allowed', 'vetoed', 'escalated', 'approved', 'rejected', 'executed', 'cancelled', 'expired'];
  return allowed.indexOf(v) !== -1 ? v : 'pending';
}

function mapReview(r) {
  if (!r) return null;
  return {
    id: r.id || '',
    tier: r.tier || 'primary',
    verdict: String(r.verdict || '').toLowerCase(),
    risk: Number(r.risk_score || 0),
    clauses: Array.isArray(r.violated_clauses) ? r.violated_clauses : [],
    reason: r.reasoning || '',
    manifest: (Array.isArray(r.evidence_manifest) ? r.evidence_manifest : []).map(function (m) {
      return {
        label: String(m.url || '').replace(/^https?:\/\//, ''),
        url: m.url || '',
        status: Number(m.status || 0),
        sha: m.sha256 ? ('0x' + String(m.sha256).slice(0, 16)) : ''
      };
    }),
    flags: Array.isArray(r.flags) ? r.flags : [],
    digest: r.evidence_digest ? ('0x' + String(r.evidence_digest).slice(0, 16)) : '',
    reviewedAt: tsFromIso(r.created_at),
    agreement: 'on-chain',
    reviewer: r.reviewer || ''
  };
}

function mapProposal(p, reviews, tallyData) {
  const createdAt = tsFromIso(p.created_at) || tsFromUnix(p.created_unix);
  const finalizedAt = tsFromIso(p.finalized_at) || tsFromUnix(p.finalized_unix);
  const executedAt = tsFromIso(p.executed_at);
  const timelockEnds = tsFromUnix(p.executable_after);
  const ttlEnds = tsFromUnix(p.expires_at);
  const review = reviews && reviews.length ? mapReview(reviews[reviews.length - 1]) : null;
  const status = statusFromContract(p.status);
  const actions = Array.isArray(p.actions) ? p.actions : [];
  const amount = attoToGen(p.amount_atto);
  const timeline = [{ label: 'Proposal created', ts: createdAt, state: 'done' }];
  if (review) timeline.push({ label: 'Guard ' + review.verdict, ts: review.reviewedAt, state: review.verdict === 'veto' ? 'bad' : review.verdict === 'escalate' ? 'warn' : 'done' });
  if (finalizedAt) timeline.push({ label: status === 'approved' ? 'Vote finalized' : 'Vote closed', ts: finalizedAt, state: status === 'approved' ? 'done' : 'bad' });
  if (status === 'approved' && timelockEnds) timeline.push({ label: 'Timelock ends', ts: timelockEnds, state: Date.now() >= timelockEnds ? 'done' : 'warn' });
  if (executedAt) timeline.push({ label: 'Executed', ts: executedAt, state: 'done' });
  if (status === 'cancelled') timeline.push({ label: 'Cancelled', ts: finalizedAt || Date.now(), state: 'bad' });
  if (status === 'expired') timeline.push({ label: 'Expired', ts: ttlEnds, state: 'bad' });
  const recipient = p.recipient || '';
  const recipientMember = memberByAddress(recipient);
  return {
    id: p.id,
    title: p.title || '',
    summary: p.summary || '',
    category: p.category || 'other',
    status: status,
    amount: amount,
    recipient: recipient,
    recipientName: recipientMember ? recipientMember.name : (recipient ? short(recipient) : 'Governance action'),
    proposer: p.proposer || '',
    createdAt: createdAt,
    reviewedAt: review ? review.reviewedAt : null,
    finalizedAt: finalizedAt,
    timelockEnds: timelockEnds,
    ttlEnds: ttlEnds,
    executedAt: executedAt,
    actions: actions.map(function (a) {
      const out = Object.assign({}, a);
      if (out.amount_atto != null) out.amount = attoToGen(out.amount_atto);
      if (out.to) out.to = out.to;
      if (out.address) out.address = out.address;
      return out;
    }),
    votes: {},
    voters: [],
    forVotes: Number(p.for_votes || 0),
    againstVotes: Number(p.against_votes || 0),
    approvers: Number(p.approvers || 0),
    totalWeight: tallyData ? Number(tallyData.total_weight || 0) : 0,
    evidence: (Array.isArray(p.evidence) ? p.evidence : []).map(function (url) {
      return { label: String(url).replace(/^https?:\/\//, ''), url: url, status: 0, sha: '' };
    }),
    review: review,
    timeline: timeline
  };
}

async function fetchMember(address) {
  try {
    const m = await readContract('get_member', [address]);
    const guardian = !!m.guardian;
    const active = !!m.active;
    return {
      address: m.address || address,
      name: short(m.address || address),
      handle: short(m.address || address),
      weight: Number(m.weight || 0),
      role: guardian ? 'Guardian' : 'Member',
      guardian: guardian,
      joinedAt: tsFromIso(m.joined_at),
      active: active,
      hue: hashHue(m.address || address)
    };
  } catch (err) {
    return null;
  }
}

function hashHue(addr) {
  let h = 0;
  const s = String(addr || '');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i);
  return Math.abs(h) % 4;
}

export async function refresh(force) {
  const now = Date.now();
  if (!force && now - lastRefreshAt < 15000) return state;
  lastRefreshAt = now;
  const seq = ++refreshSeq;
  if (!hasContract()) {
    state = emptyState();
    state.loading = false;
    state.error = 'Set a contract address in Settings to load onchain data.';
    emit();
    return state;
  }
  loading = true;
  state.loading = true;
  state.error = '';
  emit();
  try {
    const cfg = getConfig();
    const [stats, constitution, treasury, guardians] = await Promise.all([
      readContract('get_stats', []),
      readContract('get_constitution', []),
      readContract('get_treasury', []),
      readContract('get_guardians', [])
    ]);

    const propCount = Number(stats.proposal_count || 0);
    let ids = [];
    for (let off = 0; off < propCount; off += 100) {
      const chunk = await readContract('get_proposal_ids', [off, Math.min(100, propCount - off)]);
      ids = ids.concat(Array.isArray(chunk) ? chunk : []);
    }
    const proposalDetails = [];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      try {
        const p = await readContract('get_proposal', [id]);
        let reviews = [];
        if (p && p.review_id) {
          reviews = await readContract('get_proposal_reviews', [id]).catch(function () { return []; });
        }
        proposalDetails.push({ p: p, reviews: Array.isArray(reviews) ? reviews : [], tallyData: null });
      } catch (e) { /* skip proposal on transient error */ }
      if (i < ids.length - 1) await new Promise(function (r) { setTimeout(r, 120); });
    }

    if (seq !== refreshSeq) return state;

    // Collect member addresses from known sources
    const addrSet = {};
    const addAddr = function (a) { if (a && /^0x[a-fA-F0-9]{40}$/.test(a) && !/^0x0{40}$/i.test(a)) addrSet[a.toLowerCase()] = a; };
    addAddr(stats.owner);
    (Array.isArray(guardians) ? guardians : []).forEach(addAddr);
    proposalDetails.forEach(function (d) { addAddr(d.p.proposer); addAddr(d.p.recipient); (d.reviews || []).forEach(function (r) { addAddr(r.reviewer); }); });

    const members = (await Promise.all(Object.keys(addrSet).map(function (k) { return fetchMember(addrSet[k]); }))).filter(Boolean);
    // Mark guardians even if get_member missing
    (Array.isArray(guardians) ? guardians : []).forEach(function (g) {
      const m = members.find(function (x) { return same(x.address, g); });
      if (m) { m.guardian = true; if (m.role === 'Member') m.role = 'Guardian'; }
      else members.push({ address: g, name: short(g), handle: short(g), weight: 0, role: 'Guardian', guardian: true, joinedAt: 0, active: false, hue: hashHue(g) });
    });
    if (stats.owner) {
      const owner = members.find(function (m) { return same(m.address, stats.owner); });
      if (owner) owner.role = 'Owner';
    }

    const proposals = proposalDetails.map(function (d) { return mapProposal(d.p, d.reviews, d.tallyData); }).sort(function (a, b) { return b.createdAt - a.createdAt; });

    // claimable for connected wallet
    const claimable = {};
    const acct = getAccount();
    if (acct) {
      try { claimable[acct] = attoToGen(await readContract('get_claim', [acct])); } catch (e) { claimable[acct] = 0; }
    }

    state = {
      version: 2,
      onchain: true,
      loading: false,
      error: '',
      dao: {
        name: stats.dao || 'Aegis',
        tagline: 'Constitutional guardrails for the Aegis treasury',
        owner: stats.owner || '',
        contract: cfg.contract,
        network: cfg.network,
        chainId: 0,
        charter: stats.constitution_title || 'Founding Charter',
        constitutionVersion: Number(stats.constitution_version || 0)
      },
      policy: {
        quorumBps: Number(stats.quorum_bps || 3000),
        approvalBps: Number(stats.approval_bps || 5100),
        overrideBps: Number(stats.override_bps || 6600),
        maxAuto: attoToGen(stats.max_auto_atto || 0),
        minApprovers: Number(stats.min_approvers || 2),
        timelock: Number(stats.timelock_seconds || 3600),
        ttl: Number(stats.proposal_ttl_seconds || 1209600)
      },
      treasury: {
        balance: attoToGen(treasury.treasury_atto || stats.treasury_atto || 0),
        outstanding: 0,
        frozen: !!(treasury.frozen != null ? treasury.frozen : stats.frozen),
        freezeReason: treasury.freeze_reason || stats.freeze_reason || ''
      },
      members: members,
      guardians: Array.isArray(guardians) ? guardians : [],
      clauses: (Array.isArray(constitution.clauses) ? constitution.clauses : []).map(function (c) {
        return { id: c.id, title: c.title, text: c.text, severity: c.severity, active: !!c.active, addedAt: 0, updatedAt: 0 };
      }),
      proposals: proposals,
      ledger: [],
      activity: buildActivity(proposals),
      acting: acct || '',
      claimable: claimable
    };
    loadError = '';
  } catch (err) {
    if (seq !== refreshSeq) return state;
    loadError = normalizeError(err);
    state.loading = false;
    state.error = loadError;
  } finally {
    if (seq === refreshSeq) { loading = false; state.loading = false; emit(); }
  }
  return state;
}

function buildActivity(proposals) {
  const items = [];
  proposals.forEach(function (p) {
    items.push({ kind: 'create', text: '<b>' + esc(p.id) + '</b> filed: ' + esc(p.title), ts: p.createdAt });
    if (p.review) {
      const v = p.review.verdict;
      items.push({ kind: v === 'veto' ? 'veto' : v === 'escalate' ? 'escalate' : 'allow', text: 'Guard ' + v + ' on <b>' + esc(p.id) + '</b> (risk ' + p.review.risk + ')', ts: p.review.reviewedAt });
    }
    if (p.finalizedAt) items.push({ kind: p.status === 'approved' ? 'approve' : 'reject', text: '<b>' + esc(p.id) + '</b> ' + (p.status === 'approved' ? 'approved' : 'closed by vote'), ts: p.finalizedAt });
    if (p.executedAt) items.push({ kind: 'execute', text: '<b>' + esc(p.id) + '</b> executed', ts: p.executedAt });
  });
  return items.filter(function (i) { return i.ts; }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 20);
}

function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function startAutoRefresh(ms) {
  stopAutoRefresh();
  refreshTimer = setInterval(function () { refresh().catch(function () {}); }, ms || 60000);
}

export function stopAutoRefresh() {
  if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
}

// ----- onchain actions -----

async function doTx(fnName, args, opts) {
  const res = await writeContract(fnName, args, opts);
  await refresh();
  return res;
}

export async function createProposal(input) {
  const kind = input.kind || 'transfer';
  const title = String(input.title || '').trim();
  const summary = String(input.summary || '').trim();
  if (title.length < 8) return { ok: false, message: 'Give the proposal a title of at least 8 characters.' };
  if (summary.length < 80) return { ok: false, message: 'Describe the proposal in at least 80 characters.' };

  let recipient = '0x0000000000000000000000000000000000000000';
  let amountAtto = 0n;
  const actions = [];

  if (kind === 'transfer') {
    recipient = String(input.recipient || '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(recipient) || /^0x0{40}$/i.test(recipient)) return { ok: false, message: 'Enter a valid non-zero recipient address.' };
    const amount = Number(input.amount || 0);
    if (!(amount > 0)) return { ok: false, message: 'Enter an amount greater than zero.' };
    amountAtto = genToAtto(amount);
    actions.push({ kind: 'transfer', to: recipient, amount_atto: amountAtto.toString() });
  } else if (kind === 'add_member') {
    const addr = String(input.memberAddress || '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr) || /^0x0{40}$/i.test(addr)) return { ok: false, message: 'Enter a valid non-zero member address.' };
    const weight = Number(input.weight || 1);
    if (!(weight >= 1 && weight <= 1000)) return { ok: false, message: 'Weight must be between 1 and 1000.' };
    actions.push({ kind: 'add_member', address: addr, weight: Math.round(weight) });
  } else if (kind === 'add_clause') {
    const clauseTitle = String(input.clauseTitle || '').trim();
    const clauseText = String(input.clauseText || '').trim();
    const severity = String(input.severity || 'medium').toLowerCase();
    if (clauseTitle.length < 4 || clauseText.length < 20) return { ok: false, message: 'Clause title/text is too short.' };
    const clauseId = String(input.clauseId || ('C' + (state.clauses.length + 1))).trim().toUpperCase();
    actions.push({ kind: 'add_clause', clause_id: clauseId, title: clauseTitle, text: clauseText, severity: severity });
  } else {
    return { ok: false, message: 'Unsupported proposal type for onchain submission.' };
  }

  const evidence = [];
  const url = String(input.evidenceUrl || '').trim();
  if (url) evidence.push(url);

  try {
    const res = await doTx('create_proposal', [title, summary, JSON.stringify(actions), JSON.stringify(evidence), kind === 'transfer' ? 'treasury' : kind === 'add_member' ? 'membership' : 'policy', recipient, amountAtto.toString()]);
    return { ok: true, message: 'Proposal submitted onchain.', tx: res.hash };
  } catch (err) {
    return { ok: false, message: normalizeError(err) };
  }
}

export async function reviewProposal(proposalId) {
  try {
    const res = await doTx('review_proposal', [proposalId]);
    return { ok: true, message: 'Guard review submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function vote(proposalId, support) {
  try {
    const res = await doTx('vote', [proposalId, !!support]);
    return { ok: true, message: 'Vote submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function finalize(proposalId) {
  try {
    const res = await doTx('finalize', [proposalId]);
    return { ok: true, message: 'Finalize submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function execute(proposalId) {
  try {
    const res = await doTx('execute', [proposalId]);
    return { ok: true, message: 'Execution submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function cancelProposal(proposalId) {
  try {
    const res = await doTx('cancel_proposal', [proposalId]);
    return { ok: true, message: 'Cancellation submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function deposit(amount, _source) {
  const value = Number(amount);
  if (!(value > 0)) return { ok: false, message: 'Enter an amount above zero.' };
  try {
    const res = await doTx('deposit', [], { value: genToAtto(value).toString() });
    return { ok: true, message: value + ' GEN deposit submitted.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function claim() {
  try {
    const res = await doTx('claim', []);
    return { ok: true, message: 'Claim submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export async function toggleFreeze(reason) {
  const frozen = state.treasury.frozen;
  try {
    if (frozen) {
      const res = await doTx('unfreeze', []);
      return { ok: true, message: 'Unfreeze submitted onchain.', tx: res.hash };
    }
    const why = String(reason || 'Emergency freeze requested from Aegis console.').trim();
    if (why.length < 10) return { ok: false, message: 'Freeze reason must be at least 10 characters.' };
    const res = await doTx('freeze', [why]);
    return { ok: true, message: 'Freeze submitted onchain.', tx: res.hash };
  } catch (err) { return { ok: false, message: normalizeError(err) }; }
}

export function executeChecks(p) {
  const t = tally(p);
  const now = Date.now();
  return [
    { label: 'Guard review complete', pass: !!p.review, value: p.review ? p.review.verdict.toUpperCase() : 'pending' },
    { label: 'Vote approved', pass: p.status === 'approved' || p.status === 'executed', value: p.finalizedAt ? 'passed' : 'pending' },
    { label: p.status === 'escalated' ? 'Override threshold met' : 'Approval threshold met', pass: t.supportBps >= t.threshold && t.cast > 0, value: t.supportPct + '%' },
    { label: 'Timelock elapsed', pass: p.timelockEnds != null && now >= p.timelockEnds, value: p.timelockEnds ? (now >= p.timelockEnds ? 'ready' : 'running') : 'not started' },
    { label: 'Approver floor (' + state.policy.minApprovers + ')', pass: t.approvers >= state.policy.minApprovers, value: t.approvers + '/' + state.policy.minApprovers },
    { label: 'Vault solvency', pass: state.treasury.balance >= p.amount, value: p.amount ? state.treasury.balance.toFixed(2) + ' >= ' + p.amount.toFixed(2) : 'n/a' }
  ];
}
