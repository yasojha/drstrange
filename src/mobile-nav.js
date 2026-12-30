// One navigation tree moves between the desktop sidebar and the mobile dialog.
export const MOBILE_NAV_QUERY = '(max-width: 1200px)';

export const navigationGroups = [
 ['Your workspace', [['birth-universe','Birth perspective','globe'],['profile-section','Profiles','user'],['kundali-output','Your kundali','chart'],['insight-dashboard','Life signals','timeline'],['life-section','Your timeline','timeline']]],
 ['Explore', [['time-machine','Time machine','clock'],['astrocartography','Astrocartography','globe'],['prasna.html','Prasna Kundali','spark']]],
 ['Chart insights', [['appearance','Appearance cues','user'],['mind-map','Mind map','spark'],['house-lords','House lords','chart'],['planetary-strength','Planetary strength','spark'],['divisional-charts','Divisional charts','chart'],['bhav-chalit','Bhav Chalit','chart']]],
 ['Birth time & research', [['birth-time-dial','Birth time dial','clock'],['event-calibration','Event Calibration','clock'],['family-check','Family count check','user'],['blind-replay','Blind Replay','timeline']]],
];
const paths = {
 user: 'M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
 chart: 'M3 3h18v18H3zM3 3l18 18M21 3L3 21M12 3l9 9-9 9-9-9z',
 timeline: 'M5 4v16M5 6h14M5 12h10M5 18h14',
 clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 globe: 'M2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
};
export function outsidePanel(rect, x, y) {
 return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

export function setupMobileNavigation(doc = document, media = window.matchMedia(MOBILE_NAV_QUERY)) {
 const view = doc.defaultView;
 const header = doc.querySelector('header');
 const actions = header?.querySelector('.header-actions');
 const nav = actions?.querySelector('nav');
 if (!header || !actions || !nav || doc.body.classList.contains('sidebar-ready')) return;
 const dialog = doc.createElement('dialog');
 if (typeof dialog.showModal !== 'function') return;
 const isHome = ['/', '/index.html'].includes(view.location.pathname);
 const homeHref = id => isHome ? '#' + id : './#' + id;
 const account = nav.querySelector('[data-account-link]');
 if (account) { account.className = 'header-account-link'; actions.prepend(account); }
 const breadcrumb = doc.createElement('span');
 breadcrumb.className = 'workspace-breadcrumb';
 breadcrumb.textContent = view.location.pathname.endsWith('prasna.html') ? 'Prasna Kundali'
  : view.location.pathname.endsWith('about.html') ? 'About this experiment'
  : view.location.pathname.endsWith('signin.html') ? 'My account' : 'Your workspace';
 header.insertBefore(breadcrumb, actions);
 const sidebar = doc.createElement('aside');
 sidebar.className = 'app-sidebar';
 sidebar.setAttribute('aria-label', 'Workspace navigation');
 const brand = header.querySelector('.brand')?.cloneNode(true);
 if (brand) { brand.classList.add('sidebar-brand'); brand.setAttribute('href', './'); sidebar.append(brand); }
 nav.replaceChildren();
 const sectionLinks = [];
 function linkTo(href, label, icon) {
  const link = doc.createElement('a');
  link.href = href;
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[icon]); svg.append(path);
  const text = doc.createElement('span'); text.textContent = label;
  link.append(svg, text);
  return link;
 }
 for (const [title, entries] of navigationGroups) {
  const group = doc.createElement('div'); group.className = 'sidebar-group';
  const heading = doc.createElement('p'); heading.className = 'sidebar-group-title'; heading.textContent = title;
  group.append(heading);
  for (const [destination, label, icon] of entries) {
   const page = destination.endsWith('.html');
   const link = linkTo(page ? './' + destination : homeHref(destination), label, icon);
   group.append(link);
   if (page && view.location.pathname.endsWith(destination)) link.setAttribute('aria-current', 'page');
   if (!page && isHome) sectionLinks.push({link, target: doc.getElementById(destination)});
  }
  nav.append(group);
 }
 const footer = doc.createElement('div'); footer.className = 'sidebar-footer';
 const about = linkTo('./about.html', 'About this experiment', 'spark');
 if (view.location.pathname.endsWith('about.html')) about.setAttribute('aria-current', 'page');
 footer.append(about); nav.append(footer);
 sidebar.append(nav); doc.body.append(sidebar);
 dialog.id = 'mobile-navigation-drawer'; dialog.className = 'mobile-nav-drawer';
 dialog.setAttribute('aria-labelledby', 'mobile-navigation-title');
 const toggle = doc.createElement('button'); toggle.type = 'button'; toggle.className = 'mobile-nav-toggle';
 toggle.setAttribute('aria-label', 'Open navigation menu'); toggle.setAttribute('aria-controls', dialog.id); toggle.setAttribute('aria-expanded', 'false');
 for (let i = 0; i < 3; i++) { const line = doc.createElement('span'); line.setAttribute('aria-hidden', 'true'); toggle.append(line); }
 const top = doc.createElement('div'); top.className = 'mobile-nav-heading';
 const title = doc.createElement('h2'); title.id = 'mobile-navigation-title'; title.textContent = 'Navigation';
 const close = doc.createElement('button'); close.type = 'button'; close.className = 'mobile-nav-close'; close.setAttribute('aria-label', 'Close navigation menu'); close.textContent = '×';
 top.append(title, close); dialog.append(top); actions.append(toggle); header.append(dialog);
 header.classList.add('mobile-menu-ready'); doc.body.classList.add('sidebar-ready');
 function restore() {
  sidebar.append(nav); toggle.setAttribute('aria-expanded', 'false'); doc.body.classList.remove('mobile-nav-open');
 }
 function dismiss() { if (dialog.open) dialog.close(); restore(); }
 toggle.addEventListener('click', () => {
  if (!media.matches || dialog.open) return;
  dialog.append(nav); dialog.showModal(); toggle.setAttribute('aria-expanded', 'true'); doc.body.classList.add('mobile-nav-open'); close.focus({preventScroll: true});
 });
 close.addEventListener('click', dismiss);
 dialog.addEventListener('close', () => { if (!dialog.open) restore(); });
 dialog.addEventListener('click', event => {
  if (event.target === dialog && outsidePanel(dialog.getBoundingClientRect(), event.clientX, event.clientY)) dismiss();
 });
 function expand(target) {
  for (let element = target; element; element = element.parentElement) {
   if (element.classList.contains('collapsible-widget')) element.dispatchEvent(new view.Event('expandwidget'));
  }
 }
 nav.addEventListener('click', event => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  if (link.getAttribute('aria-disabled') === 'true') { event.preventDefault(); return; }
  if (dialog.open) dismiss();
  const selected = sectionLinks.find(item => item.link === link);
  if (selected?.target) {
   event.preventDefault();
   expand(selected.target);
   view.history.pushState(null, '', link.hash);
   selected.target.setAttribute('tabindex', '-1'); selected.target.focus({preventScroll: true});
   selected.target.scrollIntoView({behavior: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
   setActive(link);
  }
 });
 media.addEventListener('change', event => { if (!event.matches && dialog.open) dismiss(); });
 function setActive(current) {
  for (const {link} of sectionLinks) {
   if (link === current) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  }
 }
 let scheduled = false;
 function updateCurrent() {
  scheduled = false;
  let current = sectionLinks.find(({target}) => target && !target.hidden)?.link;
  let nearest = -Infinity;
  for (const {link, target} of sectionLinks) {
   if (!target) continue;
   const hidden = !!target.closest('[hidden]');
   if (hidden) { link.setAttribute('aria-disabled', 'true'); link.title = 'Calculate a kundali to open this section.'; continue; }
   link.removeAttribute('aria-disabled'); link.removeAttribute('title');
   const top = target.getBoundingClientRect().top;
   if (top <= 140 && top > nearest) { nearest = top; current = link; }
  }
  setActive(current);
 }
 function schedule() { if (!scheduled) { scheduled = true; view.requestAnimationFrame(updateCurrent); } }
 view.addEventListener('scroll', schedule, {passive: true});
 view.addEventListener('hashchange', () => { expand(doc.getElementById(view.location.hash.slice(1))); schedule(); });
 function restoreInitialSection() {
  const target = doc.getElementById(view.location.hash.slice(1));
  if (!target || target.closest('[hidden]')) return;
  expand(target);
  target.scrollIntoView({behavior: 'instant', block: 'start'});
  schedule();
 }
 if (doc.readyState === 'complete') restoreInitialSection();
 else view.addEventListener('load', restoreInitialSection, {once: true});
 const observer = new view.MutationObserver(schedule);
 for (const {target} of sectionLinks) if (target) observer.observe(target, {attributes: true, attributeFilter: ['hidden']});
 schedule();
 return {dialog, toggle, dismiss, sidebar};
}
if (typeof document !== 'undefined') setupMobileNavigation();
