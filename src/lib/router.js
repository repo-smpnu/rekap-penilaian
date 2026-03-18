/**
 * Lightweight hash-based SPA router
 */

const routes = {};
let currentRoute = null;

export function registerRoute(path, handler) {
  routes[path] = handler;
}

export function navigate(path) {
  window.location.hash = path;
}

export function getCurrentRoute() {
  return currentRoute;
}

function matchRoute(hash) {
  const path = hash.replace('#', '') || '/';
  // Exact match
  if (routes[path]) return { handler: routes[path], params: {} };
  // Param matching e.g. /siswa/:id
  for (const route of Object.keys(routes)) {
    const routeParts = route.split('/');
    const pathParts = path.split('/');
    if (routeParts.length !== pathParts.length) continue;
    const params = {};
    let match = true;
    for (let i = 0; i < routeParts.length; i++) {
      if (routeParts[i].startsWith(':')) {
        params[routeParts[i].slice(1)] = pathParts[i];
      } else if (routeParts[i] !== pathParts[i]) {
        match = false;
        break;
      }
    }
    if (match) return { handler: routes[route], params };
  }
  return null;
}

export function startRouter(container, authGuard) {
  async function handleRoute() {
    const hash = window.location.hash || '#/';
    const matched = matchRoute(hash);

    if (!matched) {
      navigate('/404');
      return;
    }

    // Run auth guard
    const allowed = await authGuard(hash);
    if (!allowed) return;

    currentRoute = hash;
    await matched.handler(container, matched.params);
  }

  window.addEventListener('hashchange', handleRoute);
  handleRoute(); // Initial load
}
