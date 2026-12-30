import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MOBILE_NAV_QUERY,outsidePanel,navigationGroups,setupMobileNavigation,RAIL_DESTINATIONS,MOBILE_TABS} from '../src/mobile-nav.js';
import {JSDOM} from 'jsdom';
import {translateText} from '../src/i18n.js';
test('all four routes load a single shared responsive navigation module',()=>{
 for(const page of ['index.html','prasna.html','about.html','signin.html']){
  const html=readFileSync(new URL('../src/'+page,import.meta.url),'utf8');
  assert.equal((html.match(/src="\.\/mobile-nav\.js"/g)||[]).length,1);
  assert.equal((html.match(/<nav aria-label="Main navigation">/g)||[]).length,1);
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
 for(const label of ['Navigation','Open navigation menu','Close navigation menu','Open profiles','Quick navigation','Bottom navigation','Sky','Timeline','Profile']){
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
  assert.equal(ui.dialog.contains(nav),true);
  assert.equal(ui.sidebar.contains(nav),false);
  assert.deepEqual([...ui.rail.querySelectorAll('a')].map(a=>a.dataset.destination),RAIL_DESTINATIONS);
  assert.deepEqual([...ui.bottom.querySelectorAll('a')].map(a=>a.dataset.destination),MOBILE_TABS.map(([id])=>id));
  assert.equal(ui.bottom.lastElementChild.dataset.destination,'profile-section');
  assert.equal(doc.querySelector('header').firstElementChild,ui.toggle);
  assert.ok(ui.dialog.querySelector('.drawer-preferences .language-switch'));
  assert.equal(doc.querySelector('header .language-switch'),null);
  assert.equal(nav.querySelectorAll('button,input,select,[data-account-link]').length,0);
  assert.ok(doc.querySelector('.header-actions [data-account-link]'));
  ui.toggle.click();
  assert.equal(ui.dialog.open,true);
  assert.equal(ui.dialog.contains(nav),true);
  assert.equal(ui.toggle.getAttribute('aria-expanded'),'true');
  nav.querySelector('a[href="#kundali-output"]').click();
  assert.equal(ui.dialog.open,false);
  assert.equal(ui.dialog.contains(nav),true);
  assert.equal(window.location.hash,'#kundali-output');
  assert.equal(target.classList.contains('widget-collapsed'),false);
  assert.equal(doc.activeElement,target);
  ui.bottom.querySelector('[data-destination="profile-section"]').click();
  assert.equal(window.location.hash,'#profile-section');
  assert.equal(ui.bottom.lastElementChild.getAttribute('aria-current'),'location');
  media.matches=false;ui.toggle.click();assert.equal(ui.dialog.open,true);change({matches:false});
  assert.equal(ui.dialog.open,false);
  assert.equal(ui.dialog.contains(nav),true);
  assert.equal(ui.toggle.getAttribute('aria-expanded'),'false');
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
 assert.ok(doc.getElementById('workspace-active-profile'));
 dom.window.close();
});
