import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MOBILE_NAV_QUERY,outsidePanel,setupBottomTabVisibility,setupRailPreview,navigationGroups,setupMobileNavigation,RAIL_DESTINATIONS,MOBILE_TABS,SIDEBAR_ICONS,SIDEBAR_NEXT} from '../src/mobile-nav.js';
import {JSDOM} from 'jsdom';
import {renderAccountLinks} from '../src/account-client.js';
import {translateText} from '../src/i18n.js';
import {setupWorkspaceView} from '../src/workspace-view.js';
test('all four routes load a single shared responsive navigation module',()=>{
 for(const page of ['index.html','prasna.html','about.html','signin.html']){
  const html=readFileSync(new URL('../src/'+page,import.meta.url),'utf8');
  assert.equal((html.match(/src="\.\/mobile-nav\.js"/g)||[]).length,1);
  assert.equal((html.match(/<nav aria-label="Main navigation">/g)||[]).length,1);
  const dom=new JSDOM(html);
  assert.equal(dom.window.document.querySelectorAll('.brand').length,1,page);
  assert.ok(dom.window.document.querySelector('header .brand'),page);
  dom.window.close();
 }
 const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
 assert.ok(css.includes('@media'+MOBILE_NAV_QUERY.replace(/: /,':')));
 assert.match(css,/\.mobile-nav-drawer:not\(\[open\]\)\{display:none\}/);
});
test('backdrop dismissal detects outside panel without closing on drawer whitespace',()=>{
 const rect={left:50,right:390,top:0,bottom:840};
 assert.equal(outsidePanel(rect,25,100),true);
 assert.equal(outsidePanel(rect,180,100),false);
 assert.equal(outsidePanel(rect,389,839),false);
});
test('menu labels are available in Hindi',()=>{
 for(const label of ['Navigation','Open navigation menu','Close navigation menu','Open profiles','Quick navigation','Bottom navigation','Show bottom navigation','Show navigation','Show sidebar','Sky','Timeline','Profile','Overview','Show icon sidebar','Expand sidebar','Hide sidebar','Your birth chart, in perspective.','Explore Prasna Kundali','Return to my chart']){
  assert.notEqual(translateText(label,'hi'),label);
 }
});

test('sidebar destinations are unique, resolve to sections, and have translated group labels',()=>{
 const dom=new JSDOM(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const destinations=navigationGroups.flatMap(([,entries])=>entries.map(([id])=>id));
 assert.equal(new Set(destinations).size,destinations.length);
 for(const id of destinations)if(!id.endsWith('.html'))assert.ok(dom.window.document.getElementById(id),id);
 for(const [title] of navigationGroups)assert.notEqual(translateText(title,'hi'),title);
 const profile=dom.window.document.getElementById('profile-section');
 for(const id of ['edit-birth-details','save-my-details','delete-profile'])assert.ok(profile.contains(dom.window.document.getElementById(id)),id);
 assert.equal(dom.window.document.getElementById('chart-section').contains(profile),false);
 dom.window.close();
});
test('one full drawer and both quick navigation surfaces use the same destinations',()=>{
 const dom=new JSDOM(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://example.test/',pretendToBeVisual:true});
 const {window}=dom,doc=window.document;
 doc.body.classList.remove('single-card-workspace');
 let change;
 const media={matches:true,addEventListener(_name,listener){change=listener;}};
 window.matchMedia=()=>({matches:false});
 window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 window.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new window.Event('close'));};
 window.HTMLElement.prototype.scrollIntoView=function(){};
 const target=doc.getElementById('kundali-output');
 target.classList.add('collapsible-widget','widget-collapsed');
 target.addEventListener('expandwidget',()=>target.classList.remove('widget-collapsed'));
 const ui=setupMobileNavigation(doc,media),nav=doc.querySelector('nav');
 try{
  assert.equal(doc.querySelectorAll('nav').length,1);
  assert.equal(ui.mode,'minimised');
  assert.equal(ui.sidebar.contains(nav),true);
  assert.deepEqual([...ui.rail.querySelectorAll('a')].map(a=>a.dataset.destination),RAIL_DESTINATIONS);
  assert.deepEqual([...ui.bottom.querySelectorAll('a')].map(a=>a.dataset.destination),MOBILE_TABS.map(([id])=>id));
  assert.equal(ui.bottom.lastElementChild.dataset.destination,'profile-section');
  assert.equal(doc.querySelector('header').firstElementChild,ui.toggle);
  assert.ok(ui.sidebar.querySelector('.drawer-preferences .language-switch'));
  assert.equal(doc.querySelector('header .language-switch'),null);
  assert.equal(nav.querySelectorAll('button,input,select,[data-account-link]').length,0);
  const account=doc.querySelector('.header-actions [data-account-link]');
  assert.ok(account);
  renderAccountLinks(doc,{firstName:'Yash'});
  assert.equal(account.textContent,'');
  assert.equal(account.getAttribute('aria-label'),'My account');
  assert.ok(account.querySelector('svg[aria-hidden="true"]'));
  assert.equal(doc.getElementById('profile-account-link').textContent,'Yash');
  renderAccountLinks(doc,null);
  assert.equal(account.textContent,'Sign in');
  assert.equal(account.hasAttribute('data-account-icon'),false);
  assert.equal(account.querySelector('svg'),null);
  ui.toggle.click();
  assert.equal(ui.dialog.open,true);
  assert.equal(ui.dialog.contains(nav),true);
  assert.equal(ui.dialog.querySelector('#mobile-navigation-title').textContent,'Offplane');
  assert.equal(ui.toggle.getAttribute('aria-expanded'),'true');
  assert.equal(ui.dialog.contains(ui.toggle),true);
  assert.equal(ui.toggle.querySelector('path').getAttribute('d'),SIDEBAR_ICONS.expanded);
  nav.querySelector('a[href="#kundali-output"]').click();
  assert.equal(ui.dialog.open,false);
  assert.equal(ui.sidebar.contains(nav),true);
  assert.equal(window.location.hash,'#kundali-output');
  assert.equal(target.classList.contains('widget-collapsed'),false);
  assert.equal(doc.activeElement,target);
  ui.bottom.querySelector('[data-destination="profile-section"]').click();
  assert.equal(window.location.hash,'#profile-section');
  assert.equal(ui.bottom.lastElementChild.getAttribute('aria-current'),'location');
  assert.equal(ui.mode,'minimised');assert.equal(ui.rail.hidden,false);
  assert.equal(ui.restoreSidebar.hidden,true);
  assert.equal(ui.restoreSidebar.getAttribute('aria-controls'),ui.sidebar.id);
  assert.ok(!ui.restoreTabs.getAttribute('aria-controls').split(' ').includes(ui.sidebar.id));
  assert.equal(ui.toggle.querySelector('path').getAttribute('d'),SIDEBAR_ICONS.minimised);
  ui.toggle.click();assert.equal(ui.dialog.open,true);
  ui.toggle.click();assert.equal(ui.mode,'collapsed');assert.equal(ui.dialog.open,false);
  assert.equal(ui.rail.hidden,true);assert.equal(doc.querySelector('header').contains(ui.toggle),true);
  assert.equal(ui.toggle.querySelector('path').getAttribute('d'),SIDEBAR_ICONS.collapsed);
  assert.equal(ui.restoreSidebar.hidden,false);
  ui.restoreSidebar.click();assert.equal(ui.mode,'minimised');assert.equal(ui.restoreSidebar.hidden,true);
  ui.toggle.click();assert.equal(ui.mode,'expanded');
  media.matches=false;change({matches:false});
  assert.equal(ui.mode,'expanded');assert.equal(ui.dialog.open,false);
  assert.equal(ui.sidebar.contains(nav),true);assert.equal(ui.rail.hidden,true);
  assert.equal(doc.querySelector('header').contains(ui.toggle),true);
  ui.toggle.click();assert.equal(ui.mode,'collapsed');assert.equal(ui.toggle.getAttribute('aria-expanded'),'false');
  assert.equal(ui.restoreSidebar.hidden,false);
  ui.restoreSidebar.click();assert.equal(ui.mode,'minimised');assert.equal(ui.restoreSidebar.hidden,true);
  assert.equal(doc.querySelector('.sidebar-mode-actions,.rail-hide,.mobile-nav-close'),null);
  assert.deepEqual(Object.values(SIDEBAR_NEXT),['minimised','expanded','collapsed']);
  assert.equal(setupMobileNavigation(doc,media),undefined);
 }finally{dom.window.close();}
});

test('chart is the first output and birth adjustment tools are secondary',()=>{
 const dom=new JSDOM(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const doc=dom.window.document,chart=doc.getElementById('kundali-output'),profile=doc.getElementById('profile-section');
 assert.equal(doc.querySelector('.chart-column').firstElementChild,chart);
 assert.ok(profile.compareDocumentPosition(chart)&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
 for(const id of ['birth-universe','birth-time-dial','event-calibration','blind-replay'])
  assert.ok(chart.compareDocumentPosition(doc.getElementById(id))&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
 assert.ok(doc.querySelector('header #workspace-active-profile'));
 assert.equal(doc.getElementById('profile-name'),null);
 assert.equal(doc.getElementById('edit-birth-details').parentElement,doc.getElementById('delete-profile').parentElement);
 assert.ok(doc.getElementById('life-chart-panel').compareDocumentPosition(doc.getElementById('birth-universe'))&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
 assert.equal(doc.querySelector('main').lastElementChild.id,'astrocartography');
 assert.equal(navigationGroups.find(([name])=>name==='Technical charts')[1].length,5);
 dom.window.close();
});

test('single-card workspace starts at landing, only displays selected card and supports navigation',()=>{
 const dom=new JSDOM(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://example.test/'});
 const {window}=dom,doc=window.document;
 window.scrollTo=()=>{};
 const ui=setupWorkspaceView(doc);
 const visible=()=>[...doc.querySelectorAll('[data-workspace-card]:not(.workspace-inactive)')].map(el=>el.id);
 assert.equal(ui.active,'workspace-landing');assert.deepEqual(visible(),[]);
 const landing=doc.getElementById('workspace-landing');
 assert.equal(landing.querySelector('.brand'),null);
 assert.equal(landing.querySelector('a[href="./prasna.html"]').textContent.trim(),'Explore Prasna Kundali ↗');
 assert.equal(doc.getElementById('landing-continue').hidden,true);
 assert.equal(doc.getElementById('landing-profiles').hidden,true);
 assert.equal(doc.body.classList.contains('workspace-started'),false);
 assert.equal(ui.show('time-machine'),false);
 doc.querySelector('[data-workspace-open="details"]').click();
 assert.deepEqual(visible(),['profile-section']);
 ui.start();
 assert.deepEqual(visible(),['workspace-overview']);
 const overview=doc.getElementById('workspace-overview');
 for(const id of ['unified-headlines','insight-dashboard','life-section']){
  const section=doc.getElementById(id);
  assert.ok(overview.contains(section));assert.equal(section.hasAttribute('data-workspace-card'),false);
 }
 doc.querySelector('[data-overview-link]').click();assert.deepEqual(visible(),['kundali-output']);
 assert.equal(doc.body.classList.contains('workspace-started'),true);
 doc.dispatchEvent(new window.CustomEvent('workspace:navigate',{cancelable:true,detail:{destination:'life-section'}}));
 assert.deepEqual(visible(),['workspace-overview']);
 assert.equal(doc.body.dataset.workspaceSection,'life-section');
 ui.show('astrocartography');assert.deepEqual(visible(),['astrocartography']);
 doc.querySelector('[data-workspace-home]').click();
 assert.equal(ui.active,'workspace-landing');assert.deepEqual(visible(),[]);
 assert.equal(window.location.hash,'#workspace-landing');
 assert.equal(doc.body.classList.contains('workspace-started'),false);
 assert.equal(ui.started,true);
 assert.equal(doc.getElementById('landing-continue').hidden,false);
 doc.getElementById('landing-continue').click();
 assert.deepEqual(visible(),['workspace-overview']);
 assert.equal(doc.body.classList.contains('workspace-started'),true);
 ui.start('workspace-landing');
 assert.equal(ui.active,'workspace-landing');
 assert.equal(doc.body.classList.contains('workspace-started'),false);
 dom.window.close();
});

test('mobile tabs hide on downward scroll, show on upward scroll or restore tap, and ignore jitter',()=>{
 const dom=new JSDOM('<body class="sidebar-ready"><div id="tabs"><a href="#one">One</a></div><button id="restore" hidden>Show navigation</button></body>',{url:'https://example.test',pretendToBeVisual:true});
 const {window}=dom,doc=window.document,media={matches:true};
 const bottom=doc.getElementById('tabs'),restore=doc.getElementById('restore');
 const controller=setupBottomTabVisibility(doc,media,bottom,restore);
 const scroll=y=>{Object.defineProperty(window,'scrollY',{configurable:true,value:y});window.dispatchEvent(new window.Event('scroll'));};
 const hidden=()=>doc.body.classList.contains('mobile-tabs-hidden');
 try{
  scroll(5);assert.equal(hidden(),false);
  scroll(10);assert.equal(hidden(),false);
  scroll(26);assert.equal(hidden(),true);assert.equal(restore.hidden,false);assert.equal(bottom.hasAttribute('inert'),true);
  scroll(23);assert.equal(hidden(),true);
  scroll(9);assert.equal(hidden(),false);assert.equal(restore.hidden,true);
  scroll(40);assert.equal(hidden(),true);
  restore.click();assert.equal(hidden(),false);assert.equal(bottom.hasAttribute('inert'),false);
  scroll(53);assert.equal(hidden(),true);
  media.matches=false;controller.reset();assert.equal(hidden(),false);scroll(110);assert.equal(hidden(),false);
  media.matches=true;controller.reset();scroll(140);assert.equal(hidden(),true);scroll(0);assert.equal(hidden(),false);
 }finally{dom.window.close();}
});


test('mobile sidebar stays hidden through scroll-up, top and navigation until the left arrow restores it',()=>{
 const dom=new JSDOM('<body class="sidebar-ready single-card-workspace" data-sidebar-mode="minimised"><header><button>Menu</button></header><aside id="rail"><a href="#one">One</a></aside><nav id="tabs"><a href="#one">One</a></nav><button id="restore" hidden>Show navigation</button><button id="restore-sidebar" hidden>Show sidebar</button></body>',{url:'https://example.test',pretendToBeVisual:true});
 const {window}=dom,doc=window.document,media={matches:true};
 const header=doc.querySelector('header'),sidebar=doc.querySelector('aside'),bottom=doc.querySelector('nav'),restore=doc.querySelector('#restore'),restoreSidebar=doc.querySelector('#restore-sidebar');
 Object.defineProperty(header,'offsetHeight',{value:60});
 let hides=0,clock=0;
 const controller=setupBottomTabVisibility(doc,media,bottom,restore,{header,sidebar,restoreSidebar,onHide:()=>hides++,now:()=>clock});
 const scroll=y=>{Object.defineProperty(window,'scrollY',{configurable:true,value:y});window.dispatchEvent(new window.Event('scroll'));};
 const hidden=()=>doc.body.classList.contains('mobile-tabs-hidden');
 const railHidden=()=>doc.body.classList.contains('mobile-sidebar-hidden');
 try{
  scroll(100);assert.equal(hidden(),false);assert.equal(railHidden(),false);
  doc.body.classList.add('workspace-started');scroll(0);scroll(30);assert.equal(hidden(),false);
  header.querySelector('button').focus();scroll(75);assert.equal(hidden(),true);
  assert.equal(doc.activeElement,restore);assert.equal(hides,1);
  for(const surface of [header,sidebar,bottom]){assert.equal(surface.hasAttribute('inert'),true);assert.equal(surface.getAttribute('aria-hidden'),'true');}
  assert.equal(doc.body.dataset.sidebarMode,'minimised');assert.equal(restoreSidebar.hidden,false);
  scroll(60);assert.equal(hidden(),false);assert.equal(railHidden(),true);
  scroll(0);assert.equal(railHidden(),true);
  doc.dispatchEvent(new window.Event('workspace:viewchange'));assert.equal(railHidden(),true);
  scroll(100);restore.click();assert.equal(hidden(),false);assert.equal(railHidden(),true);
  assert.equal(sidebar.hasAttribute('inert'),true);
  for(const surface of [header,bottom]){assert.equal(surface.hasAttribute('inert'),false);assert.equal(surface.hasAttribute('aria-hidden'),false);}
  restoreSidebar.click();assert.equal(railHidden(),false);assert.equal(restoreSidebar.hidden,true);
  assert.equal(sidebar.hasAttribute('inert'),false);assert.equal(doc.activeElement,sidebar.querySelector('a'));
  doc.body.classList.add('mobile-nav-open');scroll(110);assert.equal(hidden(),false);assert.equal(railHidden(),false);
  doc.body.classList.remove('mobile-nav-open');scroll(130);assert.equal(hidden(),true);assert.equal(railHidden(),false);
  assert.equal(header.hasAttribute('inert'),false);
  assert.equal(doc.body.classList.contains('mobile-header-hidden'),false);
  clock=9999;scroll(150);assert.equal(railHidden(),false);
  sidebar.dispatchEvent(new window.Event('pointerdown',{bubbles:true}));
  clock=19998;scroll(170);assert.equal(railHidden(),false);
  clock=19999;scroll(190);assert.equal(railHidden(),true);
  assert.equal(header.hasAttribute('inert'),true);
  restoreSidebar.click();assert.equal(hidden(),true);assert.equal(railHidden(),false);
  assert.equal(header.hasAttribute('inert'),false);
  scroll(210);assert.equal(railHidden(),false);
  clock=29999;scroll(230);assert.equal(railHidden(),true);assert.equal(hides,3);
  controller.reset({showSidebar:true});assert.equal(hidden(),false);assert.equal(railHidden(),false);
  doc.body.dataset.sidebarMode='collapsed';scroll(250);assert.equal(hidden(),true);assert.equal(railHidden(),false);
  controller.reset({showSidebar:true});assert.equal(doc.body.dataset.sidebarMode,'collapsed');assert.equal(restoreSidebar.hidden,false);
  doc.body.dataset.sidebarMode='minimised';scroll(270);assert.equal(railHidden(),true);
  media.matches=false;controller.reset();assert.equal(hidden(),false);assert.equal(railHidden(),false);assert.equal(restoreSidebar.hidden,true);
  media.matches=true;scroll(300);assert.equal(railHidden(),true);
  doc.body.classList.remove('workspace-started');controller.reset();assert.equal(railHidden(),false);assert.equal(restoreSidebar.hidden,true);
 }finally{dom.window.close();}
});

test('rail long press previews the accessible label without navigating; short taps and swipes behave normally',async()=>{
 const dom=new JSDOM('<body><aside><div id="rail"><a href="#calendar" data-destination="calendar" aria-label="Past and future calendar"><span>Calendar</span></a></div></aside></body>',{url:'https://example.test',pretendToBeVisual:true});
 const {window}=dom,doc=window.document,rail=doc.querySelector('#rail'),link=rail.querySelector('a');
 const {tip,dismiss}=setupRailPreview(doc,rail,{holdMs:10,lingerMs:60});
 let clicks=0;rail.addEventListener('click',event=>{event.preventDefault();clicks++;});
 const pointer=(type,target=link,x=0)=>{const e=new window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperties(e,{pointerType:{value:'touch'},pointerId:{value:1},isPrimary:{value:true}});target.dispatchEvent(e);};
 const click=()=>link.dispatchEvent(new window.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 try{
  pointer('pointerdown');await pause(30);
  assert.equal(tip.hidden,false);assert.equal(tip.textContent,'Past and future calendar');assert.equal(tip.parentElement,doc.body);
  pointer('pointerup');click();assert.equal(clicks,0);assert.equal(tip.hidden,false);
  pointer('pointerdown');pointer('pointerup');click();assert.equal(clicks,1);assert.equal(tip.hidden,true);
  pointer('pointerdown');pointer('pointermove',link,30);await pause(30);assert.equal(tip.hidden,true);pointer('pointercancel');
  pointer('pointerdown');await pause(30);assert.equal(tip.hidden,false);
  link.dispatchEvent(new window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await pause(90);assert.equal(tip.hidden,false,'native contextmenu must not start the release timer early');
  pointer('pointermove',link,15);assert.equal(tip.hidden,false);
  pointer('pointerup');click();assert.equal(tip.hidden,false);
  await pause(85);assert.equal(tip.hidden,true,'tooltip lingers after release then dismisses');
  pointer('pointerdown');await pause(30);assert.equal(tip.hidden,false);
  dismiss();assert.equal(tip.hidden,true);
 }finally{dom.window.close();}
});
