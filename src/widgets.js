// Collapse panels independently without destroying chart controls or state.
const key='v-dimensions.collapsed-widgets';
const definitions=[
 ['#birth-universe','.universe-heading','Birth perspective'],
 ['.birth-card','.profile-heading, h2','Profiles & birth details'],['#birth-time-dial','.birth-time-heading','Birth time dial'],
 ['#event-calibration','.birth-time-heading','Event Calibration'],['#blind-replay','.reading-heading','Blind Replay'],['#appearance','.profile-panel-heading','Appearance cues'],
 ['#mind-map','.profile-panel-heading','Mind map'],['#kundali-output','.card-heading','Kundali'],['#house-lords','.card-heading','House lords & Graha Drishti'],['#planetary-strength','.card-heading','Planetary dignity & strength'],['#classical-yogas','.card-heading','Classical Yoga Explorer'],['#divisional-charts','.card-heading','Divisional kundalis'],['#bhav-chalit','.card-heading','Bhav Chalit'],
 ['#time-machine','.reading-heading','Kundali time machine'],['#family-check','h2','Family count check'],['#astrocartography','.reading-heading','Astrocartography'],
 ['#insight-dashboard','.reading-heading','Life signals'],['#life-section','.reading-heading','Life timeline'],
 ['.unified-headlines','.reading-heading','Big turning points'],['.life-chart-panel','.life-chart-heading','Past and future calendar']
];
export const birthAdjustmentWidgets=Object.freeze(['birth-time-dial','event-calibration','family-check']);
export function defaultWidgetCollapsed(id,hash){return (id==='blind-replay'||birthAdjustmentWidgets.includes(id))&&hash!=='#'+id;}
export function setupWidgets(){
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{}
 const panels=new Map();
 for(const [selector,headingSelector,label] of definitions){
  const panel=document.querySelector(selector),heading=panel?.querySelector(headingSelector);
  if(!panel||!heading)continue;
  const id=panel.id||selector.slice(1);
  if(!panel.id)panel.id=id;
  panel.classList.add('collapsible-widget');
  heading.classList.add('widget-heading');
  const button=document.createElement('button');
  button.type='button';
  button.className='widget-toggle';
  button.setAttribute('aria-controls',id);
  const text=document.createElement('span');
  const icon=document.createElement('span');
  icon.setAttribute('aria-hidden','true');
  button.append(text,icon);
  panel.prepend(button);
  function set(collapsed,persist=true){
   panel.classList.toggle('widget-collapsed',collapsed);
   button.setAttribute('aria-expanded',String(!collapsed));
   text.textContent=collapsed?'Expand':'Collapse';
   button.setAttribute('aria-label',(collapsed?'Expand':'Collapse')+' · '+label);
   icon.textContent=collapsed?'＋':'−';
   panel.dispatchEvent(new Event('widgetchange'));
   if(persist){
    saved[id]=collapsed;
    try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
   }
  }
  button.addEventListener('click',()=>set(!panel.classList.contains('widget-collapsed')));
  panel.addEventListener('expandwidget',()=>set(false));
  set(document.body.classList.contains('single-card-workspace')?false:['birth-card','profile-section'].includes(id)&&location.hash==='#profile-section'?false:saved[id]===undefined?defaultWidgetCollapsed(id,location.hash):saved[id]===true,false);
  if(id==='blind-replay')for(const link of document.querySelectorAll('a[href="#blind-replay"]'))link.addEventListener('click',()=>set(false));
  if(['birth-card','profile-section'].includes(id))for(const link of document.querySelectorAll('a[href$="#profile-section"]'))link.addEventListener('click',()=>set(false));
  panels.set(id,set);
 }
 return {set:(id,collapsed,persist=true)=>panels.get(id)?.(collapsed,persist)};
}
