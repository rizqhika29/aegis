/* Aegis demo store. Mirrors the contract's guard -> vote -> timelock flow. */

import { buildSeed } from './seed.js';

const KEY = 'aegis.demo.v1';
let state = load();

function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch (err) { /* storage may be unavailable */ }
  return buildSeed();
}

function save() {
  try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  window.dispatchEvent(new CustomEvent('aegis:change'));
}

export function getState() { return state; }

export function resetDemo() {
  state = buildSeed();
  save();
}

export function actingMember() {
  return state.members.find(function (m) { return m.address === state.acting; }) || state.members[0];
}

export function setActing(address) {
  state.acting = address;
  save();
}

export function updateConfig(patch) {
  Object.keys(patch || {}).forEach(function (key) {
    if (patch[key] != null) state.dao[key] = patch[key];
  });
  save();
}

export function totalWeight() {
  return state.members.filter(function (m) { return m.active; })
    .reduce(function (sum, m) { return sum + m.weight; }, 0);
}

export function memberByAddress(address) {
  return state.members.find(function (m) { return m.address.toLowerCase() === String(address || '').toLowerCase(); });
}

export function proposalById(id) {
  return state.proposals.find(function (p) { return p.id === id; });
}

export function tally(p) {
  let forWeight = 0;
  let againstWeight = 0;
  let approvers = 0;
  const voters = [];
  Object.keys(p.votes || {}).forEach(function (address) {
    const member = memberByAddress(address);
    const weight = member ? member.weight : 0;
    voters.push({ address: address, member: member, support: p.votes[address], weight: weight });
    if (p.votes[address]) { forWeight += weight; approvers += 1; }
    else { againstWeight += weight; }
  });
  const cast = forWeight + againstWeight;
  const quorumMet = cast * 10000 >= totalWeight() * state.policy.quorumBps;
  const supportBps = cast ? Math.round((forWeight / cast) * 10000) : 0;
  const threshold = p.status === 'escalated' ? state.policy.overrideBps : state.policy.approvalBps;
  return {
    forWeight: forWeight,
    againstWeight: againstWeight,
    cast: cast,
    approvers: approvers,
    voters: voters,
    quorumMet: quorumMet,
    supportBps: supportBps,
    threshold: threshold,
    supportPct: cast ? Math.round((forWeight / cast) * 100) : 0,
    quorumPct: Math.min(100, Math.round((cast / Math.max(1, totalWeight())) * 100))
  };
}

export function vote(proposalId, support) {
  const p = proposalById(proposalId);
  const member = actingMember();
  if (!p) return { ok: false, message: 'Proposal not found.' };
  if (p.status !== 'allowed' && p.status !== 'escalated') {
    return { ok: false, message: 'Voting opens only after the guard review passes.' };
  }
  if (!member) return { ok: false, message: 'Select a member identity first.' };
  if (!member.active) return { ok: false, message: 'This member has been removed from the council.' };
  if (Date.now() > p.ttlEnds) return { ok: false, message: 'The voting window has expired.' };
  const previous = p.votes[member.address];
  p.votes[member.address] = !!support;
  if (previous === undefined) {
    p.timeline.push({ label: (support ? 'Yes' : 'No') + ' vote from ' + member.name, ts: Date.now(), state: 'done' });
  }
  p.activity = true;
  state.activity.unshift({
    kind: 'vote',
    text: '<b>' + member.name + '</b> voted ' + (support ? 'yes' : 'no') + ' on <b>' + p.id + '</b>',
    ts: Date.now()
  });
  save();
  return { ok: true, message: 'Vote recorded for ' + member.name + '.' };
}

export function finalize(proposalId) {
  const p = proposalById(proposalId);
  if (!p) return { ok: false, message: 'Proposal not found.' };
  if (p.status !== 'allowed' && p.status !== 'escalated') {
    return { ok: false, message: 'Only a reviewed proposal can be finalized.' };
  }
  const t = tally(p);
  if (!t.quorumMet) {
    p.status = 'rejected';
    p.finalizedAt = Date.now();
    p.timeline.push({ label: 'Rejected: quorum not met (' + t.quorumPct + '% of ' + state.policy.quorumBps / 100 + '%)', ts: Date.now(), state: 'bad' });
    state.activity.unshift({ kind: 'reject', text: '<b>' + p.id + '</b> was rejected: quorum not met', ts: Date.now() });
    save();
    return { ok: true, message: 'Proposal rejected: quorum not met.' };
  }
  if (t.supportBps < t.threshold) {
    p.status = 'rejected';
    p.finalizedAt = Date.now();
    p.timeline.push({ label: 'Rejected: ' + t.supportPct + '% support, below the ' + Math.round(t.threshold / 100) + '% threshold', ts: Date.now(), state: 'bad' });
    state.activity.unshift({ kind: 'reject', text: '<b>' + p.id + '</b> was rejected on support', ts: Date.now() });
    save();
    return { ok: true, message: 'Proposal rejected on support.' };
  }
  if (t.approvers < state.policy.minApprovers) {
    return { ok: false, message: 'Approval needs at least ' + state.policy.minApprovers + ' distinct approvers; currently ' + t.approvers + '.' };
  }
  p.status = 'approved';
  p.finalizedAt = Date.now();
  p.timelockEnds = Date.now() + state.policy.timelock * 1000;
  p.timeline.push({ label: 'Vote finalized: ' + t.supportPct + '% support, quorum met', ts: Date.now(), state: 'done' });
  p.timeline.push({ label: 'Timelock started (60 minutes)', ts: Date.now(), state: 'warn' });
  state.activity.unshift({ kind: 'approve', text: '<b>' + p.id + '</b> passed with ' + t.supportPct + '% support', ts: Date.now() });
  save();
  return { ok: true, message: 'Proposal approved. Timelock is now running.' };
}

export function execute(proposalId) {
  const p = proposalById(proposalId);
  if (!p) return { ok: false, message: 'Proposal not found.' };
  if (p.status !== 'approved') return { ok: false, message: 'Only an approved proposal can execute.' };
  if (state.treasury.frozen) return { ok: false, message: 'The vault is frozen by a guardian.' };
  if (Date.now() < (p.timelockEnds || 0)) return { ok: false, message: 'The timelock has not elapsed yet.' };
  const t = tally(p);
  if (t.approvers < state.policy.minApprovers) {
    return { ok: false, message: 'Needs at least ' + state.policy.minApprovers + ' distinct approvers.' };
  }
  if (p.amount > 0 && state.treasury.balance < p.amount) {
    return { ok: false, message: 'The treasury balance is too low for this payout.' };
  }

  const actions = p.actions || [];
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    if (action.kind === 'add_member') {
      if (memberByAddress(action.address)) return { ok: false, message: 'That address is already a member.' };
    }
  }

  actions.forEach(function (action) {
    if (action.kind === 'transfer') {
      state.treasury.balance = Math.round((state.treasury.balance - action.amount) * 100) / 100;
      const member = memberByAddress(action.to);
      if (member) {
        state.claimable[action.to] = Math.round(((state.claimable[action.to] || 0) + action.amount) * 100) / 100;
      } else {
        state.treasury.outstanding = Math.round((state.treasury.outstanding + action.amount) * 100) / 100;
      }
      state.ledger.unshift({
        id: 'L-' + (124 + state.ledger.length),
        type: 'claim',
        label: p.id + ' ' + p.title,
        amount: -action.amount,
        ts: Date.now(),
        address: action.to,
        counterparty: p.recipientName
      });
    }
    if (action.kind === 'add_member') {
      const weight = Number(action.weight) || 1;
      state.members.push({
        address: action.address,
        name: action.name || 'New member',
        handle: '@' + String(action.name || 'member').toLowerCase().replace(/[^a-z0-9]+/g, ''),
        weight: weight,
        role: weight >= 3 ? 'Guardian' : 'Member',
        guardian: weight >= 3,
        joinedAt: Date.now(),
        active: true,
        hue: state.members.length % 4
      });
    }
    if (action.kind === 'add_clause') {
      state.clauses.push({
        id: action.clause_id || ('C' + (state.clauses.length + 1)),
        title: action.title || 'New clause',
        text: action.text || '',
        severity: action.severity || 'medium',
        active: true,
        addedAt: Date.now(),
        updatedAt: Date.now()
      });
      state.dao.constitutionVersion += 1;
    }
    if (action.kind === 'set_clause_active') {
      const clause = state.clauses.find(function (c) { return c.id === action.clause_id; });
      if (clause) { clause.active = !!action.active; clause.updatedAt = Date.now(); }
    }
    if (action.kind === 'set_governance' && action.max_auto != null) {
      state.policy.maxAuto = action.max_auto;
      state.dao.constitutionVersion += 1;
    }
  });

  p.status = 'executed';
  p.executedAt = Date.now();
  p.timeline.push({ label: 'Executed by treasury', ts: Date.now(), state: 'done' });
  state.activity.unshift({
    kind: 'execute',
    text: '<b>' + p.id + '</b> executed' + (p.amount ? ' a ' + p.amount + ' GEN payout' : ' a governance action'),
    ts: Date.now()
  });
  save();
  return { ok: true, message: 'Proposal executed.' };
}

export function reviewProposal(proposalId, verdict) {
  const p = proposalById(proposalId);
  const member = actingMember();
  if (!p) return { ok: false, message: 'Proposal not found.' };
  if (p.status !== 'pending') return { ok: false, message: 'This proposal has already been reviewed.' };
  if (!member || (!member.guardian && member.address !== p.proposer)) {
    return { ok: false, message: 'Only a guardian or the proposer can request a review.' };
  }
  const risk = verdict === 'veto' ? 84 : verdict === 'escalate' ? 58 : (p.amount > state.policy.maxAuto ? 34 : 12);
  const clauseSet = verdict === 'veto' ? ['C1', 'C3'] : verdict === 'escalate' ? ['C2', 'C3'] : ['C2'];
  const reason = verdict === 'veto'
    ? 'The guard found a treasury-safety violation: the proposal moves value without a documented recipient or compensating control. The action set is rejected before voting opens.'
    : verdict === 'escalate'
      ? 'Evidence could not be fully verified and the counterparty disclosure is incomplete. The proposal is escalated to a 66% override instead of being vetoed outright.'
      : 'All cited evidence resolves, the recipient is disclosed, and the amount sits within the reviewed ceiling. The proposal advances to a token-weighted vote.';
  p.review = {
    id: 'R-' + (2042 + state.proposals.length),
    tier: 'primary',
    verdict: verdict,
    risk: risk,
    clauses: clauseSet,
    reason: reason,
    manifest: p.evidence || [],
    flags: verdict === 'veto' ? ['policy violation', 'manual review'] : verdict === 'escalate' ? ['partial evidence', 'disclosure gap'] : ['evidence verified', 'recipient screened'],
    digest: '0x' + Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10),
    reviewedAt: Date.now(),
    agreement: '5/5 validators',
    reviewer: 'aegis-guard-v0.4'
  };
  p.reviewedAt = Date.now();
  p.status = verdict === 'allow' ? 'allowed' : verdict === 'veto' ? 'vetoed' : 'escalated';
  p.timeline.push({
    label: 'Guard ' + (verdict === 'allow' ? 'allowed' : verdict === 'veto' ? 'vetoed' : 'escalated') + ' the proposal',
    ts: Date.now(),
    state: verdict === 'veto' ? 'bad' : verdict === 'escalate' ? 'warn' : 'done'
  });
  state.activity.unshift({
    kind: verdict === 'veto' ? 'veto' : verdict === 'escalate' ? 'escalate' : 'allow',
    text: 'Guard ' + (verdict === 'veto' ? 'vetoed' : verdict === 'escalate' ? 'escalated' : 'allowed') + ' <b>' + p.id + '</b> at risk ' + risk,
    ts: Date.now()
  });
  save();
  return { ok: true, message: 'Review recorded: ' + verdict.toUpperCase() + '.' };
}

export function createProposal(input) {
  const title = String(input.title || '').trim();
  const summary = String(input.summary || '').trim();
  if (title.length < 8) return { ok: false, message: 'Give the proposal a title of at least 8 characters.' };
  if (summary.length < 80) return { ok: false, message: 'Describe the proposal in at least 80 characters.' };
  const kind = input.kind || 'transfer';
  const amount = Number(input.amount || 0);
  if (kind === 'transfer') {
    if (!input.recipient || !/^0x[a-fA-F0-9]{40}$/.test(input.recipient) || /^0x0{40}$/i.test(input.recipient)) {
      return { ok: false, message: 'Enter a 40-character, non-zero 0x recipient address.' };
    }
    if (!(amount > 0)) return { ok: false, message: 'Enter an amount greater than zero.' };
    if (amount > state.treasury.balance) return { ok: false, message: 'Amount exceeds the treasury balance.' };
  }
  if (kind === 'add_member') {
    if (!input.memberAddress || !/^0x[a-fA-F0-9]{40}$/.test(input.memberAddress) || /^0x0{40}$/i.test(input.memberAddress)) {
      return { ok: false, message: 'Enter a 40-character, non-zero member address.' };
    }
    if (memberByAddress(input.memberAddress)) return { ok: false, message: 'That address is already a member.' };
    const weight = Number(input.weight || 1);
    if (!(weight >= 1 && weight <= 1000)) return { ok: false, message: 'Weight must be between 1 and 1000.' };
  }
  if (kind === 'add_clause') {
    if (!String(input.clauseText || '').trim()) return { ok: false, message: 'Clause text is required.' };
  }
  const next = state.proposals.reduce(function (max, p) {
    const n = Number(String(p.id).replace(/[^0-9]/g, ''));
    return n > max ? n : max;
  }, 1000) + 1;
  const evidence = input.evidenceUrl ? [{
    label: input.evidenceUrl.replace(/^https?:\/\//, ''),
    url: input.evidenceUrl,
    status: 200,
    sha: '0x' + Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10)
  }] : [];
  const actions = [];
  let actionSummary = 'Governance action';
  if (kind === 'transfer') {
    actions.push({ kind: 'transfer', to: input.recipient, amount: amount, note: input.note || 'Treasury transfer' });
    actionSummary = amount + ' GEN to ' + (input.recipientName || input.recipient);
  } else if (kind === 'add_member') {
    actions.push({ kind: 'add_member', address: input.memberAddress, name: input.memberName, weight: Number(input.weight || 1), note: 'Council membership' });
    actionSummary = 'Add ' + (input.memberName || input.memberAddress) + ' at weight ' + Number(input.weight || 1);
  } else if (kind === 'add_clause') {
    actions.push({ kind: 'add_clause', title: input.clauseTitle, text: input.clauseText, severity: input.severity || 'medium', note: 'Constitution amendment' });
    actionSummary = 'Amend the constitution';
  }
  const p = {
    id: 'P-' + next,
    title: title,
    summary: summary,
    category: input.category || (kind === 'transfer' ? 'Treasury' : kind === 'add_member' ? 'Membership' : 'Constitution'),
    status: 'pending',
    amount: kind === 'transfer' ? amount : 0,
    recipient: input.recipient || input.memberAddress || null,
    recipientName: input.recipientName || input.memberName || 'Governance action',
    proposer: state.acting,
    createdAt: Date.now(),
    reviewedAt: null,
    finalizedAt: null,
    timelockEnds: null,
    ttlEnds: Date.now() + state.policy.ttl * 1000,
    executedAt: null,
    actions: actions,
    votes: {},
    evidence: evidence,
    review: null,
    timeline: [{ label: 'Proposal created at ' + actionSummary, ts: Date.now(), state: 'done' }]
  };
  state.proposals.unshift(p);
  state.activity.unshift({ kind: 'create', text: '<b>' + p.id + '</b> was filed: ' + title, ts: Date.now() });
  save();
  return { ok: true, message: p.id + ' filed. It now enters guard review.', proposal: p };
}

export function deposit(amount, source) {
  const value = Number(amount);
  if (!(value > 0)) return { ok: false, message: 'Enter an amount above zero.' };
  state.treasury.balance = Math.round((state.treasury.balance + value) * 100) / 100;
  state.ledger.unshift({
    id: 'L-' + (124 + state.ledger.length),
    type: 'deposit',
    label: source || 'Treasury deposit',
    amount: value,
    ts: Date.now(),
    address: state.acting,
    counterparty: source || 'Council member'
  });
  state.activity.unshift({ kind: 'deposit', text: '<b>' + value + ' GEN</b> was deposited into the vault', ts: Date.now() });
  save();
  return { ok: true, message: value + ' GEN deposited.' };
}

export function claim() {
  const member = actingMember();
  const amount = state.claimable[member.address] || 0;
  if (state.treasury.frozen) return { ok: false, message: 'The treasury is frozen. Claims wait for the owner to unfreeze it.' };
  if (!(amount > 0)) return { ok: false, message: 'No claimable balance for this member.' };
  if (state.treasury.balance < amount) return { ok: false, message: 'The vault cannot cover this claim.' };
  state.treasury.balance = Math.round((state.treasury.balance - amount) * 100) / 100;
  state.claimable[member.address] = 0;
  state.ledger.unshift({
    id: 'L-' + (124 + state.ledger.length),
    type: 'claim',
    label: 'Claim by ' + member.name,
    amount: -amount,
    ts: Date.now(),
    address: member.address,
    counterparty: member.name
  });
  state.activity.unshift({ kind: 'claim', text: '<b>' + member.name + '</b> claimed ' + amount + ' GEN', ts: Date.now() });
  save();
  return { ok: true, message: amount + ' GEN claimed.' };
}

export function cancelProposal(proposalId) {
  const p = proposalById(proposalId);
  const member = actingMember();
  if (!p) return { ok: false, message: 'Proposal not found.' };
  if (['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) === -1) {
    return { ok: false, message: 'This proposal can no longer be cancelled.' };
  }
  if (member.address !== p.proposer) {
    return { ok: false, message: 'Only the proposer can cancel this proposal.' };
  }
  p.status = 'cancelled';
  p.timeline.push({ label: 'Cancelled by ' + member.name, ts: Date.now(), state: 'bad' });
  state.activity.unshift({ kind: 'cancel', text: '<b>' + p.id + '</b> was cancelled', ts: Date.now() });
  save();
  return { ok: true, message: 'Proposal cancelled.' };
}

export function toggleFreeze() {
  const member = actingMember();
  if (state.treasury.frozen) {
    if (member.address !== state.dao.owner) return { ok: false, message: 'Only the owner can unfreeze the vault.' };
  } else if (!member.guardian) {
    return { ok: false, message: 'Only a guardian can freeze the vault.' };
  }
  state.treasury.frozen = !state.treasury.frozen;
  state.activity.unshift({
    kind: state.treasury.frozen ? 'freeze' : 'unfreeze',
    text: '<b>' + member.name + '</b> ' + (state.treasury.frozen ? 'froze' : 'unfroze') + ' the treasury',
    ts: Date.now()
  });
  save();
  return { ok: true, message: state.treasury.frozen ? 'Vault frozen.' : 'Vault unfrozen.' };
}

export function skipTimelock(proposalId) {
  const p = proposalById(proposalId);
  if (!p || p.status !== 'approved') return { ok: false, message: 'Only an approved proposal has a timelock to skip.' };
  p.timelockEnds = Date.now() - 1000;
  p.timeline.push({ label: 'Timelock fast-forwarded (demo)', ts: Date.now(), state: 'warn' });
  state.activity.unshift({ kind: 'execute', text: '<b>' + p.id + '</b> timelock was fast-forwarded in the demo', ts: Date.now() });
  save();
  return { ok: true, message: 'Timelock cleared. The execution button is armed.' };
}

export function executeChecks(p) {
  const t = tally(p);
  return [
    { label: 'Guard review complete', pass: p.review != null, value: p.review ? p.review.verdict.toUpperCase() : 'pending' },
    { label: 'Vote approved', pass: p.status === 'approved' || p.status === 'executed', value: p.finalizedAt ? 'passed' : 'pending' },
    { label: p.status === 'escalated' ? 'Override threshold met' : 'Approval threshold met', pass: t.supportBps >= t.threshold && t.cast > 0, value: t.supportPct + '%' },
    { label: 'Timelock elapsed', pass: p.timelockEnds != null && Date.now() >= p.timelockEnds, value: p.timelockEnds ? (Date.now() >= p.timelockEnds ? 'ready' : 'running') : 'not started' },
    { label: 'Approver floor (' + state.policy.minApprovers + ')', pass: t.approvers >= state.policy.minApprovers, value: t.approvers + '/' + state.policy.minApprovers },
    { label: 'Vault solvency', pass: state.treasury.balance >= p.amount, value: p.amount ? state.treasury.balance.toFixed(1) + ' ≥ ' + p.amount.toFixed(1) : 'n/a' }
  ];
}
