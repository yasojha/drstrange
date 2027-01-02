// A compact quick-access rail and mobile tabs share one destination registry.
import {readAccountSession,renderAccountLinks} from './account-client.js';
export const MOBILE_NAV_QUERY = '(max-width: 760px)';
export const navigationGroups = [
 ['Your workspace', [['profile-section','Open profiles','user'],['explore.html','Explore Profiles','users'],['workspace-overview','Overview','overview'],['unified-headlines','Big turning points','spark'],['life-section','Past and future calendar','calendar'],['insight-dashboard','Life signals','activity'],['maraka-panel','Maraka Windows','activity']]],
 ['Technical charts', [['kundali-output','Your kundali','chart'],['house-lords','House lords','house'],['planetary-strength','Planetary strength','activity'],['classical-yogas','Classical Yoga Explorer','spark'],['divisional-charts','Divisional charts','layers'],['bhav-chalit','Bhav Chalit','chart']]],
 ['Explore', [['birth-universe','Birth perspective','globe'],['appearance','Appearance cues','user'],['mind-map','Mind map','spark'],['time-machine','Time machine','clock'],['prasna.html','Prasna Kundali','spark']]],
 ['Birth time & research', [['birth-time-dial','Birth time dial','clock'],['event-calibration','Event Calibration','calendar'],['family-check','Family count check','users'],['blind-replay','Blind Replay','timeline']]],
 ['Locations', [['astrocartography','Astrocartography','map']]],
];
export const RAIL_DESTINATIONS=Object.freeze(navigationGroups.flatMap(([,entries])=>entries.map(([id])=>id)));
export const MOBILE_TABS=Object.freeze([['birth-universe','Sky'],['kundali-output','Kundali'],['workspace-overview','Overview'],['time-machine','Time machine'],['profile-section','Profile']]);

const paths = {
 overview:'M3 3h8v8H3zM14 3h7v5h-7zM14 11h7v10h-7zM3 14h8v7H3z',
 calendar:'M3 5h18v16H3zM3 10h18M7 3v4M17 3v4M7 14h2M12 14h2M7 18h2M12 18h2',
 house:'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 users:'M16 21v-2a5 5 0 0 0-10 0v2M11 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8M21 21v-2a5 5 0 0 0-3-4M17 5a4 4 0 0 1 0 8',
 user: 'M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
 chart: 'M3 3h18v18H3zM3 3l18 18M21 3L3 21M12 3l9 9-9 9-9-9z',
 timeline: 'M5 4v16M5 6h14M5 12h10M5 18h14',
 clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 globe: 'M2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 activity:'M3 12h4l3-7 4 14 3-7h4',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
 spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
};
export const SIDEBAR_NEXT=Object.freeze({collapsed:'minimised',minimised:'expanded',expanded:'collapsed'});
export const SIDEBAR_ICONS=Object.freeze({
 collapsed:'M4 6h16M4 12h16M4 18h16',
 minimised:'M3 4h18v16H3zM9 4v16m4-12 4 4-4 4',
 expanded:'M6 6l12 12M18 6 6 18'
});
const SIDEBAR_LABELS={collapsed:'Show icon sidebar',minimised:'Expand sidebar',expanded:'Hide sidebar'};
export function outsidePanel(rect, x, y) {
 return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

// The tabs follow scroll direction. A visible sidebar always keeps the compact
// header available; once tucked away it stays hidden until explicitly restored.
export function setupBottomTabVisibility(doc,media,bottom,restore,{
 header,sidebar,restoreSidebar,onHide=()=>{},onRestoreCollapsed=()=>{},
 sidebarRestoreGraceMs=10000,now=()=>doc.defaultView.performance.now()
}={}) {
 const view=doc.defaultView,body=doc.body;
 const scrollPosition=()=>Math.max(0,view.scrollY||0);
 let hidden=false,headerHidden=false,sidebarHidden=false,lastY=scrollPosition(),travel=0,sidebarProtectedUntil=0;
 const inWorkspace=()=>!body.classList.contains('single-card-workspace')||body.classList.contains('workspace-started');
 const sidebarVisible=()=>Boolean(sidebar&&inWorkspace()&&body.dataset.sidebarMode!=='collapsed'&&!sidebarHidden);
 function setSurfaceHidden(surface,next) {
  if(!surface)return;
  surface.toggleAttribute('inert',next);
  if(next)surface.setAttribute('aria-hidden','true');
  else surface.removeAttribute('aria-hidden');
 }
 function rebase(){lastY=scrollPosition();travel=0;}
 function syncHeader(){
  const next=Boolean(media.matches&&inWorkspace()&&hidden&&!sidebarVisible());
  if(headerHidden===next)return;
  headerHidden=next;
  if(next&&header?.contains(doc.activeElement))restore.focus({preventScroll:true});
  body.classList.toggle('mobile-header-hidden',next);
  setSurfaceHidden(header,next);
 }
 function syncSidebarRestore(){
  if(!restoreSidebar)return;
  const needsRestore=inWorkspace()&&(body.dataset.sidebarMode==='collapsed'||(media.matches&&sidebarHidden));
  restoreSidebar.hidden=!needsRestore;
  restoreSidebar.setAttribute('aria-expanded',String(!needsRestore));
 }
 function protectSidebar(){
  if(sidebarVisible())sidebarProtectedUntil=now()+sidebarRestoreGraceMs;
 }
 function setHidden(next) {
  if(hidden===next){syncHeader();return;}
  hidden=next;
  const hadFocus=bottom.contains(doc.activeElement);
  body.classList.toggle('mobile-tabs-hidden',hidden);
  restore.hidden=!hidden;
  restore.setAttribute('aria-expanded',String(!hidden));
  if(hidden&&hadFocus)restore.focus({preventScroll:true});
  setSurfaceHidden(bottom,hidden);
  syncHeader();
  rebase();
 }
 function setSidebarHidden(next) {
  if(!sidebar||!restoreSidebar||sidebarHidden===next){syncHeader();syncSidebarRestore();return;}
  sidebarHidden=next;
  const hadFocus=sidebar.contains(doc.activeElement);
  body.classList.toggle('mobile-sidebar-hidden',next);
  syncSidebarRestore();
  if(next&&hadFocus)restoreSidebar.focus({preventScroll:true});
  setSurfaceHidden(sidebar,next);
  if(next)onHide();
  syncHeader();
  // Releasing the rail's layout space can change the document scroll anchor.
  rebase();
 }
 function reset({showSidebar=false,protect=false}={}) {
  rebase();setHidden(false);
  if(!media.matches||!inWorkspace()){sidebarProtectedUntil=0;setSidebarHidden(false);}
  else if(showSidebar)setSidebarHidden(false);
  if(protect)protectSidebar();
  syncHeader();syncSidebarRestore();
 }
 function onScroll() {
  const y=scrollPosition(),delta=y-lastY;
  lastY=y;
  if(!media.matches||!inWorkspace()){reset();return;}
  if(body.classList.contains('mobile-nav-open')||doc.querySelector('dialog[open]')){travel=0;return;}
  if(y<=8){travel=0;setHidden(false);return;}
  if(!delta)return;
  travel=Math.sign(travel)===Math.sign(delta)?travel+delta:delta;
  if(travel>=12&&y>=Math.max(12,header?.offsetHeight||0)){
   setHidden(true);
   if(body.dataset.sidebarMode==='minimised'&&now()>=sidebarProtectedUntil)setSidebarHidden(true);
   travel=0;
  }else if(travel<=-12){setHidden(false);travel=0;}
 }
 restore.addEventListener('click',()=>{
  reset();
  (bottom.querySelector('[aria-current]')||bottom.querySelector('a'))?.focus({preventScroll:true});
 });
 restoreSidebar?.addEventListener('click',()=>{
  if(body.dataset.sidebarMode==='collapsed')onRestoreCollapsed();
  else if(sidebarHidden)setSidebarHidden(false);
  else return;
  protectSidebar();
  syncHeader();syncSidebarRestore();
  (sidebar.querySelector('.quick-rail [aria-current]')||sidebar.querySelector('.quick-rail a')||sidebar.querySelector('a'))?.focus({preventScroll:true});
 });
 // Pointer, keyboard and internal rail scrolls all extend the protection.
 for(const type of ['pointerdown','pointerup','click','focusin','keydown','wheel','scroll']){
  sidebar?.addEventListener(type,protectSidebar,{capture:true,passive:true});
 }
 view.addEventListener('scroll',onScroll,{passive:true});
 // Navigation jumps restore tabs/header, not a tucked-away sidebar.
 doc.addEventListener('workspace:viewchange',()=>{
  reset();
  view.requestAnimationFrame(()=>reset());
 });
 syncSidebarRestore();syncHeader();
 return {reset,protectSidebar};
}

// A tooltip lives outside the overflow-scrolling rail, so labels are never
// clipped by the sidebar. Long presses preview, short taps navigate.
export function setupRailPreview(doc,rail,{holdMs=475,lingerMs=3000}={}){
 const view=doc.defaultView;
 const tip=doc.createElement('div');
 tip.className='rail-preview';tip.setAttribute('role','tooltip');tip.hidden=true;
 doc.body.append(tip);
 let pending=null,anchor=null,suppress=null,linger=null;
 const target=event=>event.target.closest?.('a[data-destination]');
 function clearHoldTimer(){if(pending)view.clearTimeout(pending.timer);}
 function cancelHold(){clearHoldTimer();pending=null;}
 function dismiss(){cancelHold();view.clearTimeout(linger);anchor=null;tip.hidden=true;}
 function show(link){
  if(!link||rail.hidden||rail.closest('[inert]'))return;
  view.clearTimeout(linger);
  anchor=link;tip.textContent=link.getAttribute('aria-label')||link.textContent.trim();
  const rect=link.getBoundingClientRect();
  tip.hidden=false;
  tip.style.left=Math.max(8,Math.min(rect.right+8,view.innerWidth-tip.offsetWidth-8))+'px';
  tip.style.top=Math.max(8,Math.min(rect.top+(rect.height-tip.offsetHeight)/2,view.innerHeight-tip.offsetHeight-8))+'px';
 }
 function activate(link){if(!pending)return;clearHoldTimer();suppress=link;show(link);}
 rail.addEventListener('pointerdown',event=>{
  const link=target(event);
  if(!link||event.isPrimary===false||event.button!==0)return;
  dismiss();suppress=null;
  if(event.pointerType==='mouse')return;
  pending={link,id:event.pointerId,x:event.clientX,y:event.clientY,timer:view.setTimeout(()=>activate(link),holdMs)};
 });
 doc.addEventListener('pointermove',event=>{
  if(pending?.id===event.pointerId&&!anchor&&Math.hypot(event.clientX-pending.x,event.clientY-pending.y)>10)dismiss();
 },{passive:true});
 for(const type of ['pointerup','pointercancel'])doc.addEventListener(type,event=>{
  if(pending?.id!==event.pointerId)return;
  cancelHold();
  if(anchor)linger=view.setTimeout(()=>{dismiss();suppress=null;},lingerMs);
 },{passive:true});
 rail.addEventListener('contextmenu',event=>{
  const link=target(event);
  if(!link||(!pending&&suppress!==link))return;
  event.preventDefault();
  if(pending)activate(link);
 });
 rail.addEventListener('click',event=>{
  const link=target(event);
  if(link&&link===suppress){
   event.preventDefault();event.stopImmediatePropagation();
  }else dismiss();
 },true);
 rail.addEventListener('pointerover',event=>{if(event.pointerType==='mouse')show(target(event));});
 rail.addEventListener('pointerout',event=>{if(event.pointerType==='mouse'&&!target(event)?.contains(event.relatedTarget))dismiss();});
 rail.addEventListener('focusin',event=>{const link=target(event);if(link?.matches(':focus-visible'))show(link);});
 rail.addEventListener('focusout',()=>{if(!pending&&!suppress)dismiss();});
 doc.addEventListener('pointerdown',event=>{if(!rail.contains(event.target)){dismiss();suppress=null;}},true);
 doc.addEventListener('keydown',event=>{if(event.key==='Escape'){dismiss();suppress=null;}else if(event.key==='Enter'||event.key===' '){suppress=null;}});
 view.addEventListener('scroll',()=>{if(!pending&&!suppress)dismiss();else if(pending&&!anchor)dismiss();},{capture:true,passive:true});
 view.addEventListener('resize',dismiss);
 return {dismiss,tip};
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
 const accountLink=account??doc.createElement('a');
 accountLink.setAttribute('data-account-link','');accountLink.href='./signin.html';accountLink.className='header-account-link';accountLink.textContent='Sign in';actions.prepend(accountLink);
 const breadcrumb = doc.createElement('span');
 breadcrumb.className = 'workspace-breadcrumb';
 breadcrumb.textContent = view.location.pathname.endsWith('prasna.html') ? 'Prasna Kundali'
  : view.location.pathname.endsWith('about.html') ? 'About this experiment'
  : view.location.pathname.endsWith('signin.html') ? 'My account' : view.location.pathname.endsWith('explore.html') ? 'Explore Profiles' : 'Your workspace';
 if(!header.querySelector('#workspace-active-profile'))header.insertBefore(breadcrumb, actions);
 const sidebar = doc.createElement('aside');
 sidebar.className = 'app-sidebar';
 sidebar.setAttribute('aria-label', 'Workspace navigation');
 const rail=doc.createElement('div');rail.className='quick-rail';rail.setAttribute('role','navigation');rail.setAttribute('aria-label','Quick navigation');sidebar.append(rail);
 const bottom=doc.createElement('div');bottom.id='mobile-bottom-navigation';bottom.className='mobile-tab-bar';bottom.setAttribute('role','navigation');bottom.setAttribute('aria-label','Bottom navigation');
 nav.replaceChildren();
 const sectionLinks = [];
 function linkTo(href, label, icon, destination) {
  const link = doc.createElement('a');
  link.href = href;
  link.dataset.destination=destination;link.setAttribute('aria-label',label);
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
   const link = linkTo(page ? './' + destination : homeHref(destination), label, icon,destination);
   group.append(link);
   if (page && view.location.pathname.endsWith(destination)) link.setAttribute('aria-current', 'page');
   if (!page && isHome) sectionLinks.push({link, target: doc.getElementById(destination)});
  }
  nav.append(group);
 }
 const footer = doc.createElement('div'); footer.className = 'sidebar-footer';
 const about = linkTo('./about.html', 'About this experiment', 'spark','about.html');
 if (view.location.pathname.endsWith('about.html')) about.setAttribute('aria-current', 'page');
 footer.append(about); nav.append(footer);
 const entries=new Map(navigationGroups.flatMap(([,items])=>items.map(entry=>[entry[0],entry])));
 function quickLink(destination,label){
  const [id,fullLabel,icon]=entries.get(destination);
  const page=id.endsWith('.html'),link=linkTo(page?'./'+id:homeHref(id),label??fullLabel,icon,id);
  link.title=fullLabel;link.setAttribute('aria-label',fullLabel);
  if(page&&view.location.pathname.endsWith(id))link.setAttribute('aria-current','page');
  return link;
 }
 for(const destination of RAIL_DESTINATIONS){const link=quickLink(destination);link.removeAttribute('title');rail.append(link);}
 for(const [destination,label] of MOBILE_TABS)bottom.append(quickLink(destination,label));
 const restoreTabs=doc.createElement('button');
 restoreTabs.type='button';restoreTabs.className='mobile-tabs-restore';restoreTabs.hidden=true;
 header.id ||= 'workspace-header';
 sidebar.id='workspace-sidebar';
 restoreTabs.setAttribute('aria-controls',header.id+' '+bottom.id);
 restoreTabs.setAttribute('aria-expanded','true');
 restoreTabs.setAttribute('aria-label','Show navigation');
 restoreTabs.title='Show navigation';
 const restoreIcon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 restoreIcon.setAttribute('viewBox','0 0 24 24');restoreIcon.setAttribute('aria-hidden','true');
 const restorePath=doc.createElementNS(restoreIcon.namespaceURI,'path');
 restorePath.setAttribute('d','M4 15h16M4 19h16m-13-9 5-5 5 5');
 restoreIcon.append(restorePath);restoreTabs.append(restoreIcon);
 const restoreSidebar=doc.createElement('button');
 restoreSidebar.type='button';restoreSidebar.className='mobile-sidebar-restore';restoreSidebar.hidden=true;
 restoreSidebar.setAttribute('aria-controls',sidebar.id);
 restoreSidebar.setAttribute('aria-expanded','true');
 restoreSidebar.setAttribute('aria-label','Show sidebar');
 restoreSidebar.title='Show sidebar';
 const sidebarArrow=restoreIcon.cloneNode(true);
 sidebarArrow.querySelector('path').setAttribute('d','m9 5 7 7-7 7');
 restoreSidebar.append(sidebarArrow);
 doc.body.append(sidebar,bottom,restoreTabs,restoreSidebar);
 const railPreview=setupRailPreview(doc,rail);
 const bottomVisibility=setupBottomTabVisibility(doc,media,bottom,restoreTabs,{header,sidebar,restoreSidebar,onHide:railPreview.dismiss,onRestoreCollapsed:()=>setMode('minimised',{protect:true})});
 dialog.id = 'mobile-navigation-drawer'; dialog.className = 'mobile-nav-drawer';
 dialog.setAttribute('aria-labelledby', 'mobile-navigation-title');
 const toggle = doc.createElement('button'); toggle.type = 'button'; toggle.className = 'mobile-nav-toggle';
 toggle.setAttribute('aria-controls', sidebar.id+' '+dialog.id);
 const toggleIcon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 toggleIcon.setAttribute('viewBox','0 0 24 24');toggleIcon.setAttribute('aria-hidden','true');
 const togglePath=doc.createElementNS(toggleIcon.namespaceURI,'path');toggleIcon.append(togglePath);toggle.append(toggleIcon);
 const top=doc.createElement('div');top.className='mobile-nav-heading';
 const title=doc.createElement('h2');title.id='mobile-navigation-title';title.textContent='Offplane';
 top.append(title);
 const expanded=doc.createElement('div');expanded.className='expanded-navigation';expanded.append(top,nav);
 const language=actions.querySelector('.language-switch');
 if(language){const prefs=doc.createElement('div');prefs.className='drawer-preferences';const label=doc.createElement('p');label.className='sidebar-group-title';label.textContent='Language';prefs.append(label,language);expanded.append(prefs);}
 header.prepend(toggle);doc.body.append(dialog);
 header.classList.add('mobile-menu-ready');doc.body.classList.add('sidebar-ready');
 let mode='minimised',base=mode;
 function setMode(next,{protect=false}={}){
  if(!(next in SIDEBAR_NEXT))return;
  railPreview.dismiss();
  if(next!=='expanded')base=next;
  mode=next;
  doc.body.dataset.sidebarMode=mode;
  doc.body.dataset.sidebarBase=base;
  toggle.setAttribute('aria-expanded',String(mode==='expanded'));
  toggle.setAttribute('aria-label',SIDEBAR_LABELS[mode]);
  toggle.title=SIDEBAR_LABELS[mode];
  togglePath.setAttribute('d',SIDEBAR_ICONS[mode]);
  rail.hidden=mode!=='minimised';
  expanded.hidden=mode!=='expanded';
  if(media.matches&&mode==='expanded'){
   // The same physical control moves into the modal, where it remains interactive.
   top.prepend(toggle);
   dialog.append(expanded);
   if(!dialog.open)dialog.showModal();
   doc.body.classList.add('mobile-nav-open');
   toggle.focus({preventScroll:true});
  }else{
   if(dialog.open)dialog.close();
   header.prepend(toggle);
   doc.body.classList.remove('mobile-nav-open');
   sidebar.append(expanded);
  }
  bottomVisibility.reset({showSidebar:true,protect});
 }
 function dismiss(){setMode(base,{protect:true});toggle.focus({preventScroll:true});}
 toggle.addEventListener('click',()=>{setMode(SIDEBAR_NEXT[mode],{protect:true});toggle.focus({preventScroll:true});});
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 dialog.addEventListener('close',()=>{if(mode==='expanded'&&media.matches&&!dialog.open)dismiss();});
 dialog.addEventListener('click',event=>{
  if(event.target===dialog&&outsidePanel(dialog.getBoundingClientRect(),event.clientX,event.clientY))dismiss();
 });
 setMode(mode);
 function expand(target) {
  for (let element = target; element; element = element.parentElement) {
   if (element.classList.contains('collapsible-widget')) element.dispatchEvent(new view.Event('expandwidget'));
  }
 }
 function navigate(event) {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  const destination=link.dataset.destination;
  if(isHome&&destination&&!destination.endsWith('.html')&&doc.body.classList.contains('single-card-workspace')){
   event.preventDefault();
   if(media.matches&&mode==='expanded')dismiss();
   doc.dispatchEvent(new view.CustomEvent('workspace:navigate',{cancelable:true,detail:{destination}}));
   return;
  }
  if (link.getAttribute('aria-disabled') === 'true') { event.preventDefault(); return; }
  if (media.matches&&mode==='expanded') dismiss();
  const selected = sectionLinks.find(item => item.link.dataset.destination===link.dataset.destination);
  if (selected?.target) {
   event.preventDefault();
   expand(selected.target);
   view.history.pushState(null, '', link.hash);
   selected.target.setAttribute('tabindex', '-1'); selected.target.focus({preventScroll: true});
   selected.target.scrollIntoView({behavior: media.matches||view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
   setActive(selected.link);
   bottomVisibility.reset();
  }
 }
 for(const container of [nav,rail,bottom])container.addEventListener('click',navigate);
 media.addEventListener('change',()=>{setMode(mode);bottomVisibility.reset();});
 const allLinks=[...nav.querySelectorAll('a[data-destination]'),...rail.querySelectorAll('a'),...bottom.querySelectorAll('a')];
 function setActive(current) {
  const destination=current?.dataset.destination;
  const primary={'life-chart-panel':'workspace-overview','life-section':'workspace-overview','unified-headlines':'workspace-overview','maraka-panel':'workspace-overview','appearance':'kundali-output','mind-map':'kundali-output','house-lords':'kundali-output','planetary-strength':'kundali-output','classical-yogas':'kundali-output','divisional-charts':'kundali-output','bhav-chalit':'kundali-output','insight-dashboard':'workspace-overview','birth-time-dial':'profile-section','event-calibration':'profile-section','family-check':'profile-section','blind-replay':'workspace-overview','astrocartography':'time-machine'};
  for (const link of allLinks) {
   if(link.getAttribute('aria-current')==='page')continue;
   if (destination&&(link.dataset.destination===destination||(bottom.contains(link)&&link.dataset.destination===primary[destination]))) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  }
 }
 let scheduled = false;
 function updateCurrent() {
  scheduled = false;
  if(doc.body.classList.contains('single-card-workspace')){
   const selected=sectionLinks.find(({link})=>link.dataset.destination===(doc.body.dataset.workspaceSection||doc.body.dataset.workspaceView));
   for(const link of allLinks)link.removeAttribute('aria-disabled');
   setActive(selected?.link);
   return;
  }
  let current = sectionLinks.find(({target}) => target && !target.closest('[hidden]'))?.link;
  let nearest = -Infinity;
  for (const {link, target} of sectionLinks) {
   if (!target) continue;
   const hidden = !!target.closest('[hidden]');
   const peers=allLinks.filter(candidate=>candidate.dataset.destination===link.dataset.destination);
   for(const peer of peers){if(hidden)peer.setAttribute('aria-disabled','true');else peer.removeAttribute('aria-disabled');}
   if(hidden)continue;
   const top = target.getBoundingClientRect().top;
   if (top <= 125 && top > nearest) { nearest = top; current = link; }
  }
  setActive(current);
 }
 function schedule() { if (!scheduled) { scheduled = true; view.requestAnimationFrame(updateCurrent); } }
 doc.addEventListener('workspace:viewchange',schedule);
 view.addEventListener('scroll', schedule, {passive: true});
 view.addEventListener('hashchange', () => { if(doc.body.classList.contains('single-card-workspace')){schedule();return;}expand(doc.getElementById(view.location.hash.slice(1))); schedule(); });
 function restoreInitialSection() {
  if(doc.body.classList.contains('single-card-workspace'))return;
  const target = doc.getElementById(view.location.hash.slice(1));
  if (!target || target.closest('[hidden]')) return;
  expand(target);
  target.scrollIntoView({behavior: 'instant', block: 'start'});
  schedule();
 }
 if (doc.readyState === 'complete') restoreInitialSection();
 else view.addEventListener('load', restoreInitialSection, {once: true});
 const observer = new view.MutationObserver(schedule);
 for (const {target} of sectionLinks) if (target) {
  for(let node=target;node&&node!==doc.body;node=node.parentElement)observer.observe(node,{attributes:true,attributeFilter:['hidden']});
 }
 schedule();
 const exploreLinks=[...allLinks.filter(link=>link.dataset.destination==='explore.html'),...doc.querySelectorAll('[data-explore-link]')];
 for(const link of exploreLinks)link.hidden=true;
 if(typeof view.fetch==='function')readAccountSession().then(session=>{renderAccountLinks(doc,session.user);for(const link of exploreLinks)link.hidden=!session.user;}).catch(()=>{});
 return {dialog, toggle, dismiss, sidebar, rail, bottom, restoreTabs, restoreSidebar, setMode, get mode(){return mode;}};
}
if (typeof document !== 'undefined') setupMobileNavigation();
