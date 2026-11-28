/* Aegis app: hash router, shell, global actions. */

import { icon, openModal, toast, esc, shortAddr, statusPill } from './ui.js';
import { getState, setActing, actingMember } from './store.js';
import * as landingPage from './pages/landing.js';
import * as dashboardPage from './pages/dashboard.js';
import * as proposalsPage from './pages/proposals.js';
import * as proposalPage from './pages/proposal.js';
import * as treasuryPage from './pages/treasury.js';
import * as membersPage from './pages/members.js';
import * as constitutionPage from './pages/constitution.js';
import * as guardPage from './pages/guard.js';
import * as settingsPage from './pages/settings.js';

const root = document.getElementById('root');

const TITLES = {
  dashboard: 'Dashboard',
  proposals: 'Proposals',
  treasury: 'Treasury',
  members: 'Council',
  constitution: 'Constitution',
  guard: 'Guard console',
  settings: 'Settings'
};

function brand() {
  return '<a class="brand" href="#/" aria-label="Aegis home">' +
    '<span class="brand-mark">' + icon('shield') + '</span>' +
    '<span><span class="brand-name">AEGIS</span><span class="brand-sub">Constitutional guard</span></span></a>';
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const segments = raw.split('/').filter(Boolean);
  if (!segments.length) return { name: 'landing' };
  if (segments[0] === 'proposals' && segments[1]) return { name: 'proposal', id: decodeURIComponent(segments[1]) };
  return { name: segments[0] };
}

function navItem(href, label, iconName, active, badge) {
  return '<a class="nav-item' + (active ? ' active' : '') + '" href="' + href + '">' + icon(iconName) + '<span>' + label + '</span>' +
    (badge ? '<span class="nav-badge">' + badge + '</span>' : '') + '</a>';
}

function sidebar(route, state) {
  const pending = state.proposals.filter(function (p) { return p.status === 'pending'; }).length;
  const live = state.proposals.filter(function (p) { return ['pending', 'allowed', 'escalated', 'approved'].indexOf(p.status) !== -1; }).length;
  const active = route.name === 'proposal' ? 'proposals' : route.name;
  return '<aside class="sidebar" aria-label="Main navigation">' +
    '<div class="side-brand">' + brand() + '</div>' +
    '<nav class="side-nav">' +
      '<div class="nav-group"><div class="nav-label">Overview</div>' +
        navItem('#/dashboard', 'Dashboard', 'grid', active === 'dashboard') +
      '</div>' +
      '<div class="nav-group"><div class="nav-label">Governance</div>' +
        navItem('#/proposals', 'Proposals', 'scroll', active === 'proposals', live) +
        navItem('#/guard', 'Guard console', 'radar', active === 'guard', pending) +
        navItem('#/constitution', 'Constitution', 'scale', active === 'constitution') +
        navItem('#/members', 'Council', 'users', active === 'members') +
      '</div>' +
      '<div class="nav-group"><div class="nav-label">Assets</div>' +
        navItem('#/treasury', 'Treasury', 'vault', active === 'treasury') +
      '</div>' +
      '<div class="nav-group"><div class="nav-label">Workspace</div>' +
        navItem('#/settings', 'Settings', 'settings', active === 'settings') +
      '</div>' +
    '</nav>' +
    '<div class="side-spacer"></div>' +
    '<div class="side-guard"><div class="top"><span class="live-dot"></span>Guard status nominal</div>' +
      '<p>5/5 validators agree on the latest ruling. Vault ' + (state.treasury.frozen ? 'frozen' : 'open') + '.</p>' +
      '<div class="weight-bar meter"><i style="width:100%"></i></div></div>' +
    '<div class="side-foot"><span class="side-net"><span class="net-dot"></span>' + esc(state.dao.network) + '</span>' +
      '<a href="#/settings" aria-label="Settings">' + icon('settings') + '</a></div>' +
  '</aside>';
}

function topbar(route, state) {
  const member = actingMember();
  const title = route.name === 'proposal' ? 'Proposal detail' : (TITLES[route.name] || 'Dashboard');
  return '<header class="topbar">' +
    '<button class="icon-btn menu-btn" type="button" data-menu aria-label="Open navigation">' + icon('menu') + '</button>' +
    '<div class="crumb"><span>Aegis</span><span class="sep">/</span><b>' + esc(title) + '</b></div>' +
    '<div class="top-actions">' +
      '<button class="top-search" type="button" data-search aria-label="Search">' + icon('search') + '<span>Search proposals</span><kbd>Ctrl K</kbd></button>' +
      '<div class="acting"><span class="avatar h' + (member ? member.hue + 1 : 1) + '" style="width:24px;height:24px;font-size:8px">' + (member ? esc(member.name[0]) : '?') + '</span>' +
        '<select id="acting-select" aria-label="Acting identity">' + state.members.map(function (m) {
          return '<option value="' + m.address + '"' + (m.address === state.acting ? ' selected' : '') + '>' + esc(m.name) + '</option>';
        }).join('') + '</select><span class="caret">▾</span></div>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-connect>' + icon('wallet') + '<span>Connect</span></button>' +
    '</div>' +
  '</header>';
}

function shell(route, pageHtml) {
  const state = getState();
  return '<div class="app-shell" id="app-shell">' +
    '<div class="drawer-scrim" data-scrim></div>' +
    sidebar(route, state) +
    '<div class="app-main">' + topbar(route, state) +
      '<main id="main" tabindex="-1">' + pageHtml + '</main>' +
    '</div>' +
  '</div>';
}

function openSearch() {
  const state = getState();
  const links = [
    { href: '#/dashboard', label: 'Dashboard', meta: 'Treasury, pipeline, activity' },
    { href: '#/proposals', label: 'Proposals', meta: 'All filings and votes' },
    { href: '#/guard', label: 'Guard console', meta: 'Rulings and evidence' },
    { href: '#/constitution', label: 'Constitution', meta: 'Clauses and amendments' },
    { href: '#/members', label: 'Council', meta: 'Members and guardians' },
    { href: '#/treasury', label: 'Treasury', meta: 'Vault and ledger' },
    { href: '#/settings', label: 'Settings', meta: 'Connection and identity' }
  ];
  const pages = links.map(function (l) {
    return '<a class="search-result" href="' + l.href + '" data-result><span class="act-ic mint">' + icon('arrow') + '</span>' +
      '<div><div class="small strong">' + l.label + '</div><div class="tiny dim">' + l.meta + '</div></div></a>';
  }).join('');
  const proposals = state.proposals.map(function (p) {
    return '<a class="search-result" href="#/proposals/' + p.id + '" data-result data-search="' + esc((p.id + ' ' + p.title).toLowerCase()) + '">' +
      '<span class="tag">' + p.id + '</span><div><div class="small strong">' + esc(p.title) + '</div><div class="tiny dim">' + esc(p.category) + ' · ' + (p.amount ? p.amount + ' GEN' : 'governance') + '</div></div>' +
      '<span style="margin-left:auto">' + statusPill(p.status) + '</span></a>';
  }).join('');

  openModal({
    title: 'Search Aegis',
    sub: 'Jump to a page or open a proposal.',
    body: '<input class="input" id="search-input" placeholder="Type a title, id or page..." autocomplete="off" />' +
      '<div id="search-pages" style="margin-top:14px"><div class="mini-label">Pages</div>' + pages + '</div>' +
      '<div id="search-proposals" style="margin-top:16px"><div class="mini-label">Proposals</div>' + proposals + '</div>' +
      '<style>.search-result{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:8px;text-decoration:none}.search-result:hover{background:rgba(255,255,255,.045)}</style>',
    onMount: function (backdrop, close) {
      const input = backdrop.querySelector('#search-input');
      const pageBox = backdrop.querySelector('#search-pages');
      const propBox = backdrop.querySelector('#search-proposals');
      const all = Array.from(backdrop.querySelectorAll('[data-result]'));
      backdrop.querySelectorAll('[data-result]').forEach(function (el) { el.addEventListener('click', close); });
      input.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        const first = all.find(function (el) { return el.style.display !== 'none'; });
        if (!first) return;
        event.preventDefault();
        first.click();
      });
      input.addEventListener('input', function () {
        const q = input.value.trim().toLowerCase();
        all.forEach(function (el) {
          const text = (el.textContent + ' ' + (el.getAttribute('data-search') || '')).toLowerCase();
          el.style.display = !q || text.indexOf(q) !== -1 ? 'flex' : 'none';
        });
        const pageHits = Array.from(pageBox.querySelectorAll('[data-result]')).some(function (el) { return el.style.display !== 'none'; });
        const propHits = Array.from(propBox.querySelectorAll('[data-result]')).some(function (el) { return el.style.display !== 'none'; });
        pageBox.style.display = pageHits ? 'block' : 'none';
        propBox.style.display = propHits ? 'block' : 'none';
      });
      input.focus();
    }
  });
}

function openConnect() {
  const state = getState();
  openModal({
    title: 'Wallet bridge',
    sub: 'This build runs locally. No key touches the page.',
    body: '<div class="stack">' +
      '<div class="note">' + icon('alert') + '<span>The demo store simulates reads and writes so every flow is explorable. To go live, wire the action layer to a deployed Aegis contract through a GenLayer wallet adapter.</span></div>' +
      '<div class="field"><label>Contract address</label><div class="digest-line"><span class="ok"></span><span>' + esc(state.dao.contract) + '</span>' +
        '<button class="btn btn-quiet btn-sm" type="button" id="copy-contract" style="margin-left:auto">Copy</button></div></div>' +
      '<div class="spread"><span class="small dim">Network</span><span class="pill mint">' + esc(state.dao.network) + '</span></div>' +
      '<div class="spread"><span class="small dim">Signer</span><span class="small"><b class="strong">' + esc(actingMember().name) + '</b> · demo identity</span></div>' +
      '<div class="note mint">' + icon('shield') + '<span>Voting, filing and executing are disabled at the contract level until the guard review, vote, timelock and two-approver floor are satisfied.</span></div>' +
    '</div>',
    footer: '<a class="btn btn-quiet" href="#/settings">Open settings</a><button class="btn btn-primary" type="button" data-close-modal>Continue with demo</button>',
    onMount: function (backdrop, close) {
      backdrop.querySelector('#copy-contract').addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(state.dao.contract).then(function () { toast('Copied', 'Contract address copied.'); });
      });
      backdrop.querySelector('[data-close-modal]').addEventListener('click', close);
    }
  });
}

function bindShell(route) {
  const shellEl = root.querySelector('.app-shell');
  const menu = root.querySelector('[data-menu]');
  const scrim = root.querySelector('[data-scrim]');
  const closeDrawer = function () { if (shellEl) shellEl.classList.remove('drawer-open'); };
  if (menu) menu.addEventListener('click', function () { shellEl.classList.toggle('drawer-open'); });
  if (scrim) scrim.addEventListener('click', closeDrawer);
  root.querySelectorAll('.nav-item').forEach(function (el) { el.addEventListener('click', closeDrawer); });

  root.querySelector('[data-search]').addEventListener('click', openSearch);
  root.querySelector('[data-connect]').addEventListener('click', openConnect);
  const select = root.querySelector('#acting-select');
  if (select) select.addEventListener('change', function () {
    setActing(select.value);
    toast('Identity switched', 'Now acting as ' + select.options[select.selectedIndex].text + '.');
  });
}

function renderRoute(scroll) {
  const route = parseRoute();
  if (route.name === 'landing') {
    root.innerHTML = landingPage.render();
    landingPage.mount(root);
    document.title = 'Aegis — Constitutional guardrails for on-chain treasuries';
  } else {
    let html = '';
    let page = null;
    if (route.name === 'proposal') {
      page = proposalPage; html = proposalPage.render({ id: route.id });
      document.title = 'Proposal ' + route.id + ' · Aegis';
    } else if (route.name === 'dashboard') { page = dashboardPage; html = dashboardPage.render(); document.title = 'Dashboard · Aegis'; }
    else if (route.name === 'proposals') { page = proposalsPage; html = proposalsPage.render(); document.title = 'Proposals · Aegis'; }
    else if (route.name === 'treasury') { page = treasuryPage; html = treasuryPage.render(); document.title = 'Treasury · Aegis'; }
    else if (route.name === 'members') { page = membersPage; html = membersPage.render(); document.title = 'Council · Aegis'; }
    else if (route.name === 'constitution') { page = constitutionPage; html = constitutionPage.render(); document.title = 'Constitution · Aegis'; }
    else if (route.name === 'guard') { page = guardPage; html = guardPage.render(); document.title = 'Guard console · Aegis'; }
    else if (route.name === 'settings') { page = settingsPage; html = settingsPage.render(); document.title = 'Settings · Aegis'; }
    else { window.location.hash = '#/dashboard'; return; }

    root.innerHTML = shell(route, html);
    bindShell(route);
    if (page && page.mount) page.mount(root, { route: route });
  }
  if (scroll) window.scrollTo(0, 0);
  const main = document.getElementById('main');
  if (main && scroll) main.focus({ preventScroll: true });
}

let lastHash = window.location.hash;
window.addEventListener('hashchange', function () {
  lastHash = window.location.hash;
  renderRoute(true);
});

window.addEventListener('aegis:change', function () {
  renderRoute(false);
});

document.addEventListener('keydown', function (event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSearch();
  }
});

const skipLink = document.querySelector('.skip-link');
if (skipLink) skipLink.addEventListener('click', function (event) {
  const main = document.getElementById('main');
  if (!main) return;
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView();
});

renderRoute(true);
