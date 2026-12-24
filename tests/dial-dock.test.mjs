import assert from 'node:assert/strict';
import test from 'node:test';
import {readDockPreferences,outputWidgets,minuteClock} from '../src/dial-dock.js';
import {readFileSync} from 'node:fs';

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
