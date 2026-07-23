// Router: tiny hash-based router mapping patterns like '#/plan/:id' to view renderers.
(function () {

const routes = [
  { pattern: /^#\/home$/, view: 'renderHome' },
  { pattern: /^#\/plan\/new$/, view: 'renderPlanEditor', params: () => ({ planId: null }) },
  { pattern: /^#\/plan\/([^/]+)$/, view: 'renderPlanEditor', params: (m) => ({ planId: m[1] }) },
  { pattern: /^#\/workout\/([^/]+)$/, view: 'renderActiveWorkout', params: (m) => ({ planId: m[1] }) },
  { pattern: /^#\/history$/, view: 'renderHistory' },
  { pattern: /^#\/history\/([^/]+)$/, view: 'renderSessionDetail', params: (m) => ({ sessionId: m[1] }) },
  { pattern: /^#\/settings$/, view: 'renderSettings' },
];

let currentCleanup = null;

function setCleanup(fn) {
  currentCleanup = fn;
}

function navigate(route) {
  if (location.hash === route) {
    render();
  } else {
    location.hash = route;
  }
}

function render() {
  if (currentCleanup) {
    try { currentCleanup(); } catch (e) { /* noop */ }
    currentCleanup = null;
  }

  const hash = location.hash || '#/home';
  const app = document.getElementById('app');
  app.scrollTop = 0;
  window.scrollTo(0, 0);

  for (const route of routes) {
    const m = hash.match(route.pattern);
    if (m) {
      const params = route.params ? route.params(m) : {};
      app.innerHTML = '';
      Views[route.view](app, params);
      updateTabbar(hash);
      return;
    }
  }

  // Unknown route -> home
  location.hash = '#/home';
}

function updateTabbar(hash) {
  const base = '#/' + hash.replace('#/', '').split('/')[0];
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.route === base);
  });
}

window.addEventListener('hashchange', render);

document.getElementById('tabbar').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (btn) navigate(btn.dataset.route);
});

window.App = { navigate, setCleanup };

// Register service worker for offline support.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {
      /* offline support unavailable, app still works online */
    });
  });
}

render();

})();
