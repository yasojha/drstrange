import assert from 'node:assert/strict';
import test from 'node:test';
import {readDockPreferences,outputWidgets,minuteClock,setupDialDock} from '../src/dial-dock.js';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const stored = value => ({getItem:()=>JSON.stringify(value)});
test('pinned dial remembers the selected output and handles bad or unavailable storage',()=>{
 assert.deepEqual(readDockPreferences(stored({pinned:true,favorite:'mind-map'})),{pinned:true,favorite:'mind-map'});
 assert.deepEqual(readDockPreferences(stored({pinned:'true',favorite:'missing'})),{pinned:false,favorite:'appearance'});
 assert.deepEqual(readDockPreferences({getItem(){throw Error('unavailable')}}),{pinned:false,favorite:'appearance'});
 assert.deepEqual(readDockPreferences({getItem:()=>'{bad'}),{pinned:false,favorite:'appearance'});
});
test('all output destinations are unique and present in the page',()=>{
 const page=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 assert.equal(new Set(outputWidgets.map(([id])=>id)).size,outputWidgets.length);
 for(const [id] of outputWidgets) assert.ok(page.includes('id="'+id+'"'),id);
});
test('dock minute clock formats the full birth day',()=>{
 assert.equal(minuteClock(0),'00:00');
 assert.equal(minuteClock(720),'12:00');
 assert.equal(minuteClock(1439),'23:59');
});

test('the first valid dial interaction pins the dock; refresh alone does not',()=>{
 const dom=new JSDOM(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://example.test'});
 const doc=dom.window.document,dock=doc.getElementById('dial-dock'),pin=doc.getElementById('pin-birth-dial');
 const calls=[];
 const ui=setupDialDock(minute=>calls.push(minute),doc);
 const selection={minute:720,lagna:'Leo',nakshatra:'Magha'};
 try{
  assert.equal(dock.hidden,true);
  ui.pinOnInteraction();
  assert.equal(dock.hidden,true);
  ui.sync(selection);
  assert.equal(dock.hidden,true);
  ui.pinOnInteraction();
  assert.equal(dock.hidden,false);
  assert.equal(pin.getAttribute('aria-pressed'),'true');
  assert.ok(doc.body.classList.contains('dial-docked'));
  assert.equal(readDockPreferences(dom.window.localStorage).pinned,true);
  ui.pinOnInteraction();
  assert.equal(dock.hidden,false);
  doc.getElementById('dock-time-plus').click();
  assert.deepEqual(calls,[721]);
  doc.getElementById('unpin-birth-dial').click();
  assert.equal(dock.hidden,true);
  ui.sync(selection);
  assert.equal(dock.hidden,true);
  ui.pinOnInteraction();
  assert.equal(dock.hidden,false);
 }finally{dom.window.close();}
});
test('dock width subtracts reserved sidebar space and does not use a competing left inset',()=>{
 const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
 assert.match(css,/width:min\(var\(--dial-dock-ideal-width\),calc\(100% - var\(--sidebar-width,0px\) - var\(--dial-dock-left-gap\) - var\(--dial-dock-right-gap\)\)\)/);
 assert.doesNotMatch(css,/\.sidebar-ready\[data-sidebar-mode=minimised\] \.dial-dock\{left:/);
});
