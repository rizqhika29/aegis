/* Landing page. */

import { icon } from '../ui.js';

function brand() {
  return '<a class="brand" href="#/" aria-label="Aegis home">' +
    '<span class="brand-mark">' + icon('shield') + '</span>' +
    '<span><span class="brand-name">AEGIS</span><span class="brand-sub">Constitutional guard</span></span>' +
    '</a>';
}

function shieldArt() {
  return '<svg viewBox="0 0 200 220" fill="none" aria-hidden="true">' +
    '<path d="M100 6 190 38v70c0 55-38 91-90 106C48 199 10 163 10 108V38z" stroke="url(#g1)" stroke-width="1.2"/>' +
    '<path d="M100 30 168 55v54c0 41-28 70-68 83-40-13-68-42-68-83V55z" stroke="url(#g1)" stroke-width="0.8" opacity="0.6"/>' +
    '<path d="M100 54 146 71v39c0 28-19 48-46 58-27-10-46-30-46-58V71z" stroke="url(#g1)" stroke-width="0.6" opacity="0.4"/>' +
    '<defs><linearGradient id="g1" x1="10" y1="6" x2="190" y2="214" gradientUnits="userSpaceOnUse">' +
    '<stop stop-color="#64f0c4"/><stop offset="1" stop-color="#82b1ff" stop-opacity="0.2"/></linearGradient></defs></svg>';
}

export function render() {
  const heroConsole =
    '<div class="console console-scan">' +
      '<div class="console-top"><div class="console-dots"><i></i><i></i><i></i></div>' +
        '<div class="console-title">guard console · review #R-2041</div>' +
        '<span class="pill mint" style="height:20px;font-size:8.5px">live</span></div>' +
      '<div class="console-body">' +
        '<div class="console-proposal"><div><div class="pid">P-1023 · TREASURY</div>' +
          '<h4>Fund the Q3 protocol audit</h4></div><div class="amt">8.5 GEN</div></div>' +
        '<div class="verdict-row">' +
          '<div class="verdict-box"><div class="v">' + icon('check') + ' ALLOW</div>' +
            '<p>Two sources fetched. Recipient screened. Milestones present.</p></div>' +
          '<div class="risk-box"><div class="n">12</div><div class="l">risk / 100</div></div>' +
        '</div>' +
        '<div class="clause-chips"><span class="clause-chip">C1 treasury safety</span><span class="clause-chip">C2 evidence</span><span class="clause-chip">C3 disclosure</span></div>' +
        '<div class="evidence-list">' +
          '<div class="evidence-row"><span class="ok"></span>audit.halborn.com/aegis-q3-scope<span class="h">0x8f3a91c4</span></div>' +
          '<div class="evidence-row"><span class="ok"></span>forum.aegis.xyz/t/q3-audit-rfp<span class="h">0x1c7e40b9</span></div>' +
        '</div>' +
        '<div class="console-foot"><span>2 APPROVERS · 60 MIN TIMELOCK</span><span>5/5 VALIDATORS AGREE</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="float-card float-a"><span class="ic">' + icon('lock') + '</span><div><b>Second approver required</b><span>Payout blocked until 2 sign</span></div></div>' +
    '<div class="float-card float-b"><span class="ic">' + icon('eye') + '</span><div><b>Evidence digest stored</b><span>SHA-256 on every fetch</span></div></div>';

  const marqueeItems = [
    ['C1', 'Treasury safety ceiling'], ['C2', 'Evidence standard'], ['C3', 'Conflict of interest'],
    ['C4', 'Emergency pause'], ['C5', 'Transparency'], ['2', 'distinct approvers'],
    ['60 min', 'timelock'], ['14 d', 'proposal expiry']
  ];
  const marquee = marqueeItems.map(function (item) {
    return '<span class="marquee-item"><b>' + item[0] + '</b><i></i>' + item[1] + '</span>';
  }).join('');

  const gates = [
    {
      n: 'GATE 01', title: 'Constitutional review',
      body: 'The guard fetches every cited source, hashes it, and reads the proposal against the charter. The verdict is stored on-chain with the evidence manifest, so no one can quietly rewrite the reasoning later.',
      visual: '<div>VERDICT <b>ALLOW</b> · RISK 12</div><div>CLAUSES C1 C2 C3</div><div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i></i><i></i></div>'
    },
    {
      n: 'GATE 02', title: 'Weighted vote',
      body: 'Members vote with the weight the constitution assigns them. Quorum is counted on cast weight, approval on support, and an escalated proposal needs a 66% override rather than a simple majority.',
      visual: '<div>QUORUM <b>61%</b> · SUPPORT 71%</div><div>YES 9.0 · NO 3.0</div><div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i></i></div>'
    },
    {
      n: 'GATE 03', title: 'Timelock and execution',
      body: 'A passed vote starts a 60-minute clock. Execution also requires two distinct approvers and a solvent vault. Within the window, any guardian can freeze the treasury and cancel the payout.',
      visual: '<div>EXECUTES IN <b>17:42</b></div><div>APPROVERS 3 / 2 · VAULT SOLVENT</div><div class="bar"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></div>'
    }
  ].map(function (gate) {
    return '<article class="gate glass reveal">' +
      '<div class="gate-num">' + gate.n + '</div><h3>' + gate.title + '</h3><p>' + gate.body + '</p>' +
      '<div class="gate-visual">' + gate.visual + '</div></article>';
  }).join('');

  const steps = [
    ['01', 'Normalize the action set', 'Amounts, recipients, clause edits and parameter changes are parsed into a closed schema before the guard sees them.'],
    ['02', 'Fetch the evidence', 'Each cited URL is fetched inside the nondeterministic VM. Status codes and content digests go into the manifest.'],
    ['03', 'Reason against the charter', 'An LLM applies the active clauses to the proposal and returns a structured verdict with a risk score.'],
    ['04', 'Apply deterministic overrides', 'Hard limits — the escalation ceiling, related-party addresses, frozen vaults — override the model. Evidence failures veto.'],
    ['05', 'Store and execute', 'The review is persisted with the proposal. Vote, timelock and the two-approver floor stand between the ruling and the money.']
  ].map(function (step) {
    return '<div class="pipe-step"><div class="n">' + step[0] + '</div><div><h4>' + step[1] + '</h4><p>' + step[2] + '</p></div></div>';
  }).join('');

  const clauses = [
    ['C1', 'Treasury safety ceiling', 'critical', 'Transfers above the reviewed ceiling must publish a milestone schedule and a named accountable recipient.'],
    ['C2', 'Evidence standard', 'high', 'At least one public, fetchable source. Unreachable evidence is a veto condition, not a warning.'],
    ['C3', 'Conflict of interest', 'medium', 'Any member or related-party recipient must be disclosed before the vote opens.'],
    ['C4', 'Emergency pause', 'critical', 'A guardian may freeze the vault during suspected fraud. Only the owner can unfreeze it.']
  ].map(function (c) {
    return '<article class="clause-card glass"><div class="top"><span class="clause-id">' + c[0] + '</span>' +
      '<span class="sev ' + c[2] + '">' + c[2] + '</span></div><h3>' + c[1] + '</h3><p>' + c[3] + '</p></article>';
  }).join('');

  return '<main class="landing" id="main" tabindex="-1">' +
    '<div class="land-nav-wrap"><div class="container land-nav">' + brand() +
      '<div class="land-links"><a href="#gates">How it works</a><a href="#guard">Inside the guard</a><a href="#constitution">Constitution</a><a href="#/proposals">Live proposals</a></div>' +
      '<div class="land-actions"><span class="net-chip"><span class="live-dot"></span>studionet</span>' +
        '<a class="btn btn-ghost btn-sm" href="#/guard">Guard console</a>' +
        '<a class="btn btn-primary btn-sm" href="#/dashboard">Launch app ' + icon('arrow') + '</a></div>' +
    '</div></div>' +

    '<header class="hero container">' +
      '<div class="hero-grid">' +
        '<div class="hero-copy reveal">' +
          '<span class="eyebrow">GenLayer · intelligent contracts</span>' +
          '<h1><span class="line">Treasury rules</span><span class="line"><em>refuse</em> to be rushed.</span></h1>' +
          '<p class="hero-lead">Aegis is a DAO with a constitutional guard. Every proposal is checked against the charter, <strong>bound to the evidence it cites</strong>, then slowed by two approvers and a timelock before a single GEN moves.</p>' +
          '<div class="hero-cta"><a class="btn btn-primary" href="#/dashboard">Enter the console ' + icon('arrow') + '</a>' +
            '<a class="btn btn-ghost" href="#guard">Inside the guard</a></div>' +
          '<div class="hero-proof">' +
            '<span class="proof-item">' + icon('check') + '<span><b>106</b> direct tests</span></span>' +
            '<span class="proof-item">' + icon('check') + '<span><b>5/5</b> Studio consensus</span></span>' +
            '<span class="proof-item">' + icon('check') + '<span><b>36</b> contract methods</span></span>' +
          '</div>' +
        '</div>' +
        '<div class="hero-visual reveal reveal-2"><div class="hero-orbit"></div>' + heroConsole + '</div>' +
      '</div>' +
    '</header>' +

    '<div class="marquee"><div class="marquee-track">' + marquee + marquee + '</div></div>' +

    '<section class="section container" id="gates">' +
      '<div class="section-head"><div><span class="eyebrow">Three gates</span><h2>Speed is a feature.<br>Until it isn&rsquo;t.</h2></div>' +
        '<p>A proposal cannot jump the queue. It clears the constitution, then a weighted vote, then a real-time timelock. Each gate writes its own state, so the path is auditable end to end.</p></div>' +
      '<div class="gate-grid">' + gates + '</div>' +
    '</section>' +

    '<section class="section container" id="guard" style="padding-top:24px">' +
      '<div class="pipeline">' +
        '<div><span class="eyebrow">Inside the guard</span>' +
          '<h2 style="font-family:var(--serif);font-size:clamp(32px,3.4vw,46px);line-height:1.08;letter-spacing:-0.028em;font-weight:500;margin-top:14px">A review you can<br>replay, not just trust.</h2>' +
          '<p class="muted" style="margin-top:14px;max-width:430px;font-size:14px;line-height:1.7">The leader proposes a ruling; validators re-run it and compare the verdict. The stored review carries the manifest, the clause set, the risk band and the digest of every document fetched.</p>' +
          '<div class="pipe-steps" style="margin-top:22px">' + steps + '</div>' +
        '</div>' +
        '<div class="code-card">' +
          '<div class="code-top"><span>review.json</span><span>aegis-guard-v0.4</span></div>' +
          '<div class="code-body"><pre>{' +
            '\n  <span class="tok-key">"proposal"</span>: <span class="tok-str">"P-1023"</span>,' +
            '\n  <span class="tok-key">"tier"</span>: <span class="tok-str">"primary"</span>,' +
            '\n  <span class="tok-key">"verdict"</span>: <span class="tok-str">"allow"</span>,' +
            '\n  <span class="tok-key">"risk"</span>: <span class="tok-num">12</span>,' +
            '\n  <span class="tok-key">"clauses"</span>: [<span class="tok-str">"C1"</span>, <span class="tok-str">"C2"</span>, <span class="tok-str">"C3"</span>],' +
            '\n  <span class="tok-key">"flags"</span>: [<span class="tok-str">"evidence_verified"</span>],' +
            '\n  <span class="tok-key">"injection_detected"</span>: <span class="tok-bool">false</span>,' +
            '\n  <span class="tok-key">"manifest"</span>: [' +
            '\n    { <span class="tok-key">"status"</span>: <span class="tok-num">200</span>, <span class="tok-key">"sha256"</span>: <span class="tok-str">"0x8f3a…"</span> },' +
            '\n    { <span class="tok-key">"status"</span>: <span class="tok-num">200</span>, <span class="tok-key">"sha256"</span>: <span class="tok-str">"0x1c7e…"</span> }' +
            '\n  ],' +
            '\n  <span class="tok-key">"approvers_required"</span>: <span class="tok-num">2</span>,' +
            '\n  <span class="tok-key">"timelock_seconds"</span>: <span class="tok-num">3600</span>' +
            '\n}</pre></div>' +
          '<div class="code-foot"><span class="ok"></span><span>5/5 validators agree · digest 0x3f9ac2d1…</span></div>' +
        '</div>' +
      '</div>' +
    '</section>' +

    '<div class="metrics-band"><div class="container" style="display:contents">' +
      '<div class="metric"><div class="n">10<small>GEN</small></div><div class="l">spend ceiling before escalation</div></div>' +
      '<div class="metric"><div class="n">2<small>KEYS</small></div><div class="l">distinct approvers before execution</div></div>' +
      '<div class="metric"><div class="n">60<small>MIN</small></div><div class="l">minimum timelock after a vote</div></div>' +
      '<div class="metric"><div class="n">14<small>DAYS</small></div><div class="l">proposal expiry, enforced on-chain</div></div>' +
    '</div></div>' +

    '<section class="section container" id="constitution">' +
      '<div class="section-head"><div><span class="eyebrow">The charter</span><h2>Rules with a version<br>and a paper trail.</h2></div>' +
        '<p>Clauses are stored on-chain, versioned, and quoted by every review. Changing them requires a proposal, a guard review, a vote and the timelock — the owner cannot edit the charter after launch.</p></div>' +
      '<div class="clause-grid">' + clauses + '</div>' +
      '<div class="row" style="margin-top:22px"><a class="btn btn-ghost" href="#/constitution">Read the full constitution ' + icon('arrow') + '</a>' +
        '<span class="small dim">Version 5 · 4 active clauses · amended through governance</span></div>' +
    '</section>' +

    '<section class="section container" style="padding-top:20px">' +
      '<div class="cta-panel"><div class="cta-shield">' + shieldArt() + '</div>' +
        '<span class="eyebrow">Open the console</span>' +
        '<h2>Give your treasury a second opinion.</h2>' +
        '<p>Explore a live guard feed, vote on the audit escrow, escalate a grant, or file a proposal and watch the three gates do their job.</p>' +
        '<div class="row wrap"><a class="btn btn-primary" href="#/dashboard">Launch Aegis ' + icon('arrow') + '</a>' +
          '<a class="btn btn-ghost" href="#/guard">See guard reviews</a>' +
          '<span class="small dim" style="margin-left:6px">Demo state runs locally · no wallet required</span></div>' +
      '</div>' +
    '</section>' +

    '<footer class="land-footer"><div class="container">' +
      '<div class="footer-grid"><div>' + brand() +
        '<p class="small muted" style="margin-top:14px;max-width:280px">Constitutional guardrails for on-chain treasuries. Built on GenLayer intelligent contracts.</p></div>' +
        '<div class="footer-cols">' +
          '<div class="footer-col"><h5>Product</h5><a href="#/dashboard">Dashboard</a><a href="#/proposals">Proposals</a><a href="#/treasury">Treasury</a><a href="#/members">Council</a></div>' +
          '<div class="footer-col"><h5>Guard</h5><a href="#/guard">Review console</a><a href="#/constitution">Constitution</a><a href="#/settings">Settings</a></div>' +
          '<div class="footer-col"><h5>Project</h5><a href="https://docs.genlayer.com/" target="_blank" rel="noreferrer">GenLayer docs</a><a href="#guard">Architecture</a><a href="#/settings">Contract</a></div>' +
        '</div>' +
      '</div>' +
      '<div class="footer-note"><span>AEGIS · PRIVATE TREASURY, PUBLIC RULES</span><span>GENLAYER v0.4 · STUDIONET · DEMO BUILD</span></div>' +
    '</div></footer>' +
  '</main>';
}

export function mount() {
  document.querySelectorAll('.landing a[href^="#"]').forEach(function (link) {
    const href = link.getAttribute('href');
    if (!href || href === '#/' || href.indexOf('#/') === 0) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    link.addEventListener('click', function (event) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}
