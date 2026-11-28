/* Aegis UI primitives: icons, formatting, modal, toast, tiny charts. */

const paths = {
  shield: '<path d="M12 3 20 6v6c0 5.2-3.4 9.1-8 10.8C7.4 21.1 4 17.2 4 12V6z"/><path d="m9 12 2 2 4-4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  scroll: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  scale: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 6a3.5 3.5 0 0 0 6 0z"/><path d="m19 7-3 6a3.5 3.5 0 0 0 6 0z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.4A5.5 5.5 0 0 1 21 20"/>',
  vault: '<rect x="3" y="4" width="18" height="16" rx="2.4"/><circle cx="12" cy="12" r="3.4"/><path d="M7 4v16M17 4v16"/>',
  radar: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.4"/><path d="M12 12 17 7"/><circle cx="12" cy="12" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.88l-.06-.06A2 2 0 1 1 7.08 4.1l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.22.62.8 1.04 1.56 1.04H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m4 12.5 5 5L20 6.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  up: '<path d="M7 17 17 7M8 7h9v9"/>',
  alert: '<path d="M10.3 3.9 2.5 17.2A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17h.01"/>',
  octagon: '<path d="M8.3 2.5h7.4l5.8 5.8v7.4l-5.8 5.8H8.3L2.5 15.7V8.3z"/><path d="M12 7v6M12 16.5h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M16 12h4"/><path d="M3 9h18"/>',
  activity: '<path d="M3 12h4l2.5-7 4 14 2.5-7H21"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-1-2.6c3.1-.3 6.4-1.5 6.4-7A5.4 5.4 0 0 0 20 4.8 5 5 0 0 0 19.9 1S18.7.6 16 2.5a13.4 13.4 0 0 0-7 0C6.3.6 5.1 1 5.1 1A5 5 0 0 0 5 4.8 5.4 5.4 0 0 0 3.6 8.5c0 5.5 3.3 6.7 6.4 7a3.4 3.4 0 0 0-1 2.6V22"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  filter: '<path d="M4 4h16l-6 7v6l-4 2v-8z"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  home: '<path d="m3 10 9-8 9 8v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>'
};

export function icon(name, cls) {
  const d = paths[name] || paths.shield;
  return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
}

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function fmtGen(n, digits) {
  const v = Number(n) || 0;
  return v.toLocaleString('en-US', { minimumFractionDigits: digits == null ? (v % 1 === 0 ? 0 : 2) : digits, maximumFractionDigits: 2 });
}

export function shortAddr(addr) {
  if (!addr) return '';
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

export function timeAgo(ts) {
  if (!ts) return '—';
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return s + 's ago';
  const m = Math.round(s / 60);
  if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60);
  if (h < 24) return h + 'h ago';
  return Math.round(h / 24) + 'd ago';
}

export function timeLeft(ts) {
  if (!ts) return '—';
  const s = Math.round((ts - Date.now()) / 1000);
  if (s <= 0) return 'ready';
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm ' + (s % 60) + 's';
  const h = Math.floor(m / 60);
  return h + 'h ' + (m % 60) + 'm';
}

export function fmtDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const statuses = {
  pending: { label: 'Guard review', tone: 'amber' },
  allowed: { label: 'Voting open', tone: 'blue' },
  escalated: { label: 'Escalated', tone: 'violet' },
  approved: { label: 'Timelock', tone: 'mint' },
  executed: { label: 'Executed', tone: 'mint' },
  rejected: { label: 'Rejected', tone: 'rose' },
  vetoed: { label: 'Vetoed', tone: 'rose' },
  cancelled: { label: 'Cancelled', tone: 'dim' },
  expired: { label: 'Expired', tone: 'dim' }
};

export function statusPill(status) {
  const meta = statuses[status] || { label: status, tone: 'dim' };
  return '<span class="pill ' + meta.tone + '">' + meta.label + '</span>';
}

export function riskBand(score) {
  if (score == null) return { label: 'unreviewed', cls: 'dim' };
  if (score < 35) return { label: 'low risk', cls: 'mint' };
  if (score < 65) return { label: 'medium risk', cls: 'amber' };
  return { label: 'high risk', cls: 'rose' };
}

export function initials(name) {
  return String(name || '?').split(' ').filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
}

export function sparkline(values, width, height, color) {
  const w = width || 120;
  const h = height || 40;
  const max = Math.max.apply(null, values.concat([1]));
  const min = Math.min.apply(null, values);
  const span = max - min || 1;
  const pts = values.map(function (v, i) {
    const x = (i / (values.length - 1)) * w;
    const y = h - ((v - min) / span) * (h - 5) - 2;
    return x.toFixed(1) + ',' + y.toFixed(1);
  });
  const line = pts.join(' ');
  const id = 'sg' + Math.random().toString(36).slice(2, 8);
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="' + (color || '#64f0c4') + '" stop-opacity="0.35"/>' +
    '<stop offset="100%" stop-color="' + (color || '#64f0c4') + '" stop-opacity="0"/>' +
    '</linearGradient></defs>' +
    '<polygon points="0,' + h + ' ' + line + ' ' + w + ',' + h + '" fill="url(#' + id + ')"/>' +
    '<polyline points="' + line + '" fill="none" stroke="' + (color || '#64f0c4') + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
}

/* ---------- toast ---------- */

export function toast(title, message, type) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.innerHTML = '<div><strong>' + esc(title) + '</strong><p>' + esc(message || '') + '</p></div>' +
    '<button class="toast-close" aria-label="Dismiss">' + icon('x') + '</button>';
  const close = function () { el.remove(); };
  el.querySelector('.toast-close').addEventListener('click', close);
  root.appendChild(el);
  setTimeout(close, type === 'error' ? 6500 : 4400);
}

/* ---------- modal ---------- */

let lastFocus = null;

export function openModal(options) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  lastFocus = document.activeElement;
  const wide = options.wide ? ' wide' : '';
  root.innerHTML = '<div class="modal-backdrop" data-close="1">' +
    '<div class="modal' + wide + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
    '<div class="modal-head"><div><div class="modal-title" id="modal-title">' + esc(options.title) + '</div>' +
    (options.sub ? '<div class="modal-sub">' + esc(options.sub) + '</div>' : '') +
    '</div><button class="modal-close" data-close="1" aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' + options.body + '</div>' +
    (options.footer ? '<div class="modal-foot">' + options.footer + '</div>' : '') +
    '</div></div>';
  const backdrop = root.firstElementChild;
  const close = function () {
    root.innerHTML = '';
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  const onKey = function (event) { if (event.key === 'Escape') close(); };
  backdrop.addEventListener('click', function (event) {
    if (event.target.getAttribute('data-close')) close();
  });
  document.addEventListener('keydown', onKey);
  if (options.onMount) options.onMount(backdrop, close);
  const focusable = backdrop.querySelector('input, textarea, select, button:not(.modal-close)');
  if (focusable) focusable.focus();
  return close;
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}
