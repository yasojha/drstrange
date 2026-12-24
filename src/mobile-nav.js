// Move the existing navigation into a native modal dialog on small screens.
// Keep one link set, so desktop/mobile navigation and widget listeners cannot drift.
export const MOBILE_NAV_QUERY = '(max-width: 1024px)';

export function outsidePanel(rect, x, y) {
 return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

export function setupMobileNavigation(doc = document, media = window.matchMedia(MOBILE_NAV_QUERY)) {
 const header = doc.querySelector('header');
 const actions = header?.querySelector('.header-actions');
 const nav = actions?.querySelector('nav');
 if (!header || !actions || !nav || header.classList.contains('mobile-menu-ready')) return;
 const dialog = doc.createElement('dialog');
 // Keep the original navigation usable in older browsers without dialog support.
 if (typeof dialog.showModal !== 'function') return;
 dialog.id = 'mobile-navigation-drawer';
 dialog.className = 'mobile-nav-drawer';
 dialog.setAttribute('aria-labelledby', 'mobile-navigation-title');
 const toggle = doc.createElement('button');
 toggle.type = 'button';
 toggle.className = 'mobile-nav-toggle';
 toggle.setAttribute('aria-label', 'Open navigation menu');
 toggle.setAttribute('aria-controls', dialog.id);
 toggle.setAttribute('aria-expanded', 'false');
 for (let i = 0; i < 3; i++) {
  const line = doc.createElement('span');
  line.setAttribute('aria-hidden', 'true');
  toggle.append(line);
 }
 const top = doc.createElement('div');
 top.className = 'mobile-nav-heading';
 const title = doc.createElement('h2');
 title.id = 'mobile-navigation-title';
 title.textContent = 'Navigation';
 const close = doc.createElement('button');
 close.type = 'button';
 close.className = 'mobile-nav-close';
 close.setAttribute('aria-label', 'Close navigation menu');
 close.textContent = '×';
 top.append(title, close);
 dialog.append(top);
 actions.append(toggle);
 header.append(dialog);
 header.classList.add('mobile-menu-ready');

 function restore() {
  actions.prepend(nav);
  toggle.setAttribute('aria-expanded', 'false');
  doc.body.classList.remove('mobile-nav-open');
 }
 function dismiss() {
  if (dialog.open) dialog.close();
  restore();
 }
 toggle.addEventListener('click', () => {
  if (!media.matches || dialog.open) return;
  dialog.append(nav);
  dialog.showModal();
  toggle.setAttribute('aria-expanded', 'true');
  doc.body.classList.add('mobile-nav-open');
  close.focus({preventScroll: true});
 });
 close.addEventListener('click', dismiss);
 // Native Escape/cancel and focus trapping are provided by <dialog>.
 dialog.addEventListener('close', () => { if (!dialog.open) restore(); });
 dialog.addEventListener('click', event => {
  if (event.target === dialog && outsidePanel(dialog.getBoundingClientRect(), event.clientX, event.clientY)) dismiss();
 });
 nav.addEventListener('click', event => {
  if (event.target.closest?.('a[href]') && dialog.open) dismiss();
 });
 // Restoring the same node also preserves aria-current and other dynamic state.
 media.addEventListener('change', event => {
  if (!event.matches && dialog.open) dismiss();
 });
 return {dialog, toggle, dismiss};
}
if (typeof document !== 'undefined') setupMobileNavigation();
