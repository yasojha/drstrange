const storageKey='v-dimensions.last-chart.v1';
export function readLastChart(storage){
 try{
  const saved=JSON.parse(storage.getItem(storageKey));
  if(saved?.kind==='profile'&&typeof saved.id==='string'&&saved.id)return saved;
  if(saved?.kind==='guest'&&saved.birth?.date&&(saved.birth.time||saved.birth.unknownTime))return saved;
 }catch{}
 return null;
}
export function writeLastChart(storage,value){try{if(value)storage.setItem(storageKey,JSON.stringify(value));else storage.removeItem(storageKey);}catch{}}
export const overviewSections=Object.freeze(['unified-headlines','life-section','insight-dashboard']);
export function workspaceDestination(id){
 if(id==='life-chart-panel')return 'life-section';
 if(id==='chart-section')return 'kundali-output';
 return id;
}
export function workspaceCard(id){return overviewSections.includes(id)?'workspace-overview':id;}
export function setupWorkspaceView(doc=document){
 const view=doc.defaultView,root=doc.body,landing=doc.getElementById('workspace-landing');
 const cards=new Map([...doc.querySelectorAll('[data-workspace-card]')].map(card=>[card.id,card]));
 let active=null,started=false;
 function render(destination,{history=true,focus=true}={}){
  destination=workspaceDestination(destination);
  const id=workspaceCard(destination);
  if(id!=='workspace-landing'&&!cards.has(id))return false;
  if(!started&&id!=='profile-section'&&id!=='workspace-landing')return false;
  active=id;
  root.dataset.workspaceView=id;
  root.dataset.workspaceSection=destination;
  root.classList.toggle('workspace-started',started&&id!=='workspace-landing');
  const resume=doc.getElementById('landing-continue');
  if(resume)resume.hidden=!started;
  const details=doc.getElementById('landing-details');
  if(details){
   details.classList.toggle('primary',!started);
   details.classList.toggle('text-button',started);
  }
  landing.hidden=id!=='workspace-landing';
  for(const [key,card] of cards){
   card.classList.toggle('workspace-inactive',key!==id);
   if(key===id){
    card.dispatchEvent(new view.Event('expandwidget'));
    card.dispatchEvent(new view.Event('widgetchange'));
   }
  }
  if(history&&view.location.hash!=='#'+destination)view.history.pushState(null,'','#'+destination);
  doc.dispatchEvent(new view.CustomEvent('workspace:viewchange',{detail:{destination,card:id,started}}));
  const section=overviewSections.includes(destination)?doc.getElementById(destination):null;
  if(section&&typeof section.scrollIntoView==='function')section.scrollIntoView({block:'start',behavior:'instant'});
  else view.scrollTo({top:0,behavior:'instant'});
  if(focus){
   const target=id==='workspace-landing'?doc.getElementById('landing-title'):section||cards.get(id);
   target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});
  }
  return true;
 }
 function start(id='workspace-overview'){
  started=true;
  const hash=workspaceDestination(view.location.hash.slice(1));
  render(id==='workspace-landing'||cards.has(workspaceCard(id))?id:cards.has(workspaceCard(hash))?hash:'workspace-overview');
 }
 doc.addEventListener('workspace:navigate',event=>{
  if(render(event.detail.destination))event.preventDefault();
 });
 view.addEventListener('popstate',()=>render(view.location.hash.slice(1)||'workspace-landing',{history:false}));
 view.addEventListener('hashchange',()=>render(view.location.hash.slice(1)||'workspace-landing',{history:false}));
 for(const link of doc.querySelectorAll('[data-workspace-home]'))link.addEventListener('click',event=>{event.preventDefault();render('workspace-landing');});
 for(const link of doc.querySelectorAll('[data-workspace-continue]'))link.addEventListener('click',()=>{if(started)render('workspace-overview');});
 for(const link of doc.querySelectorAll('[data-overview-link]'))link.addEventListener('click',event=>{event.preventDefault();render(link.dataset.overviewLink);});
 for(const link of doc.querySelectorAll('[data-workspace-open]'))link.addEventListener('click',event=>{
  event.preventDefault();render('profile-section');
  if(link.dataset.workspaceOpen==='profiles'&&!doc.getElementById('profile-select').disabled)doc.getElementById('profile-select').focus();
 });
 render(view.location.hash==='#profile-section'?'profile-section':'workspace-landing',{history:false,focus:false});
 return {show:render,start,get active(){return active;},get started(){return started;}};
}
