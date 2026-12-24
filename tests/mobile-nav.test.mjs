import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MOBILE_NAV_QUERY,outsidePanel} from '../src/mobile-nav.js';
import {translateText} from '../src/i18n.js';
test('all three routes load a single shared responsive navigation module',()=>{
 for(const page of ['index.html','prasna.html','about.html']){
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
 for(const label of ['Navigation','Open navigation menu','Close navigation menu']){
  assert.notEqual(translateText(label,'hi'),label);
 }
});
