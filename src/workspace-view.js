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
export function setupWorkspaceView(doc=document){
 const view=doc.defaultView,root=doc.body,landing=doc.getElementById('workspace-landing');
 const cards=new Map([...doc.querySelectorAll('[data-workspace-card]')].map(card=>[card.id,card]));
 let active=null,started=false;
 function render(id,{history=true,focus=true}={}){
  if(id==='life-chart-panel'||id==='chart-section')id=id==='life-chart-panel'?'life-section':'kundali-output';
  if(id!=='workspace-landing'&&!cards.has(id))return false;
  if(!started&&id!=='profile-section'&&id!=='workspace-landing')return false;
  active=id;
  root.dataset.workspaceView=id;
  root.classList.toggle('workspace-started',started);
  landing.hidden=id!=='workspace-landing';
  for(const [key,card] of cards){
   card.classList.toggle('workspace-inactive',key!==id);
   if(key===id){
    card.dispatchEvent(new view.Event('expandwidget'));
    card.dispatchEvent(new view.Event('widgetchange'));
   }
  }
  if(history&&view.location.hash!=='#'+id)view.history.pushState(null,'',id==='workspace-landing'?view.location.pathname:'#'+id);
  view.scrollTo({top:0,behavior:'instant'});
  if(focus&&id!=='workspace-landing'){
   const card=cards.get(id);card.setAttribute('tabindex','-1');card.focus({preventScroll:true});
  }
  doc.dispatchEvent(new view.CustomEvent('workspace:viewchange',{detail:{destination:id,started}}));
  return true;
 }
 function start(id='kundali-output'){
  started=true;
  const hash=view.location.hash.slice(1);
  render(cards.has(id)?id:cards.has(hash)?hash:'kundali-output');
 }
 doc.addEventListener('workspace:navigate',event=>{
  if(render(event.detail.destination))event.preventDefault();
 });
 view.addEventListener('popstate',()=>render(view.location.hash.slice(1)|| (started?'kundali-output':'workspace-landing'),{history:false}));
 view.addEventListener('hashchange',()=>render(view.location.hash.slice(1)|| (started?'kundali-output':'workspace-landing'),{history:false}));
 for(const link of doc.querySelectorAll('[data-workspace-open]'))link.addEventListener('click',event=>{
  event.preventDefault();render('profile-section');
  if(link.dataset.workspaceOpen==='profiles'&&!doc.getElementById('profile-select').disabled)doc.getElementById('profile-select').focus();
 });
 render(view.location.hash==='#profile-section'?'profile-section':'workspace-landing',{history:false,focus:false});
 return {show:render,start,get active(){return active;},get started(){return started;}};
}
