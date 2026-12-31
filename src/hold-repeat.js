// Pointer hold repeats one step at a time; keyboard activation remains native.
export function setupHoldRepeat(button, step, {delay=340, period=125}={}) {
 const view=button.ownerDocument.defaultView;
 let timer, pointer=null, repeated=false;
 function stop(){
  if(timer!==undefined)view.clearTimeout(timer);
  timer=undefined;pointer=null;
 }
 function tick(){
  if(pointer===null||button.disabled||!button.isConnected){stop();return;}
  repeated=true;
  step();
  if(pointer!==null&&!button.disabled)timer=view.setTimeout(tick,period);
  else stop();
 }
 button.addEventListener('pointerdown',event=>{
  if(button.disabled||!event.isPrimary||event.button!==0)return;
  stop();repeated=false;pointer=event.pointerId;
  button.setPointerCapture?.(pointer);
  timer=view.setTimeout(tick,delay);
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,stop);
 button.addEventListener('click',event=>{
  if(event.detail!==0&&repeated){repeated=false;return;}
  repeated=false;
  if(!button.disabled)step();
 });
 view.addEventListener('blur',stop);
 button.ownerDocument.addEventListener('visibilitychange',()=>{if(button.ownerDocument.hidden)stop();});
 button.addEventListener('contextmenu',event=>event.preventDefault());
 return stop;
}
