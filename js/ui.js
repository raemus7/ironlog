// Small DOM / UX helpers shared across views.
(function () {

function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined) el.setAttribute(k, v);
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

function fmtDate(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

function fmtRelative(ts) {
  const diffMs = Date.now() - ts;
  const days = Math.floor(diffMs / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return '1 week ago';
  if (weeks < 5) return `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  return months <= 1 ? '1 month ago' : `${months} months ago`;
}

function fmtDuration(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

let toastTimer = null;
function showToast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast' });
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function confirmDialog(message) {
  return new Promise((resolve) => {
    const tpl = document.getElementById('tpl-confirm');
    const node = tpl.content.cloneNode(true);
    node.querySelector('.modal-msg').textContent = message;
    document.body.appendChild(node);
    const liveBackdrop = document.body.lastElementChild;
    function close(result) {
      liveBackdrop.remove();
      resolve(result);
    }
    liveBackdrop.addEventListener('click', (e) => {
      if (e.target === liveBackdrop) close(false);
    });
    liveBackdrop.querySelector('[data-action="cancel"]').addEventListener('click', () => close(false));
    liveBackdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => close(true));
  });
}

window.UI = { h, fmtDate, fmtRelative, fmtDuration, showToast, confirmDialog };

})();
