import test from 'node:test';
import assert from 'node:assert/strict';
import {setupHoldRepeat} from '../src/hold-repeat.js';

function harness(){
 const view=new EventTarget(),doc=new EventTarget(),button=new EventTarget();
 let timer=0,callbacks=new Map(),steps=0;
 view.setTimeout=callback=>{callbacks.set(++timer,callback);return timer;};
 view.clearTimeout=id=>callbacks.delete(id);
 doc.defaultView=view;button.ownerDocument=doc;button.isConnected=true;button.disabled=false;
 setupHoldRepeat(button,()=>steps++);
 const fire=(type,props={})=>button.dispatchEvent(Object.assign(new Event(type),props));
 const down=()=>fire('pointerdown',{isPrimary:true,button:0,pointerId:1});
 const tick=()=>{const next=callbacks.entries().next().value;if(next){callbacks.delete(next[0]);next[1]();}};
 return {view,button,fire,down,tick,steps:()=>steps,pending:()=>callbacks.size};
}
test('tap and keyboard activate once while hold repeats without a trailing click',()=>{
 const h=harness();
 h.down();h.fire('pointerup');h.fire('click',{detail:1});assert.equal(h.steps(),1);
 h.fire('click',{detail:0});assert.equal(h.steps(),2);
 h.down();h.tick();h.tick();h.fire('pointerup');h.fire('click',{detail:1});
 assert.equal(h.steps(),4);assert.equal(h.pending(),0);
});
test('release, cancellation, window blur and disabled boundary stop repetition',()=>{
 const h=harness();
 h.down();h.fire('pointercancel');h.tick();assert.equal(h.steps(),0);
 h.down();h.tick();h.view.dispatchEvent(new Event('blur'));h.tick();assert.equal(h.steps(),1);
 h.down();h.button.disabled=true;h.tick();assert.equal(h.pending(),0);assert.equal(h.steps(),1);
});
