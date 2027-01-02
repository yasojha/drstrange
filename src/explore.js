import {exploreRequest,hasTimedBirth,isDisputedBirth,publicProfileHref} from './public-chart.js';
export {exploreRequest} from './public-chart.js';
export function filterProfiles(profiles,{query='',category='',favouritesOnly=false,favourites=[]}={}){
 const q=query.trim().toLocaleLowerCase();
 return profiles.filter(p=>hasTimedBirth(p)&&(!category||p.category===category)&&(!favouritesOnly||favourites.includes(p.id))&&(!q||[p.name,p.country,p.birth.city].some(s=>s.toLocaleLowerCase().includes(q))));
}
function element(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
export async function setupExplore(){
 const $=id=>document.getElementById(id);
 const status=$('explore-status'),dir=$('explore-directory'),grid=$('explore-grid'),disputedGrid=$('explore-disputed-grid');
 let profiles=[],favourites=[];
 function render(){
  const list=filterProfiles(profiles,{query:$('explore-search').value,category:$('explore-category').value,favouritesOnly:$('explore-favourites').checked,favourites});
  const disputed=list.filter(isDisputedBirth),regular=list.filter(p=>!isDisputedBirth(p));
  $('explore-count').textContent=regular.length+' profiles';grid.replaceChildren();disputedGrid.replaceChildren();
  $('explore-disputed').hidden=!disputed.length;
  for(const p of list){
   const uncertain=isDisputedBirth(p),card=element('article','',uncertain?'explore-card explore-card-disputed':'explore-card');
   card.append(element('h2',p.name),element('p',p.category+' · '+p.country),element('p',p.birth.date+' · '+p.birth.time+' (UTC '+(p.birth.offset>=0?'+':'')+p.birth.offset+')'),element('p',p.birth.city),element('p',uncertain?'Disputed birth time (DD)':'Rodden '+p.rating,uncertain?'explore-disputed-badge':'explore-badge'));
   const actions=element('div','','explore-card-actions'),open=element('a',uncertain?'Open experimental chart':'Open kundali','primary'),star=element('button',favourites.includes(p.id)?'★':'☆','explore-star');
   open.href=publicProfileHref(p.id);star.type='button';star.setAttribute('aria-label','Favourite '+p.name);star.setAttribute('aria-pressed',String(favourites.includes(p.id)));
   star.addEventListener('click',async()=>{
    star.disabled=true;const enabled=!favourites.includes(p.id);
    try{await exploreRequest('/favourites/'+encodeURIComponent(p.id),'PUT',{enabled});favourites=enabled?[...favourites,p.id]:favourites.filter(id=>id!==p.id);status.textContent='';render();}
    catch(error){status.textContent=error.message;star.disabled=false;}
   });actions.append(open,star);card.append(actions);(uncertain?disputedGrid:grid).append(card);
  }
  if(!list.length)grid.append(element('p','No matching profiles. Try another search or category.','small'));
  else if(!regular.length)grid.append(element('p','No reliable-time profiles match.','small'));
 }
 for(const id of ['explore-search','explore-category','explore-favourites'])$(id).addEventListener(id==='explore-search'?'input':'change',render);
 async function load(){
  const data=await exploreRequest();profiles=data.profiles.filter(hasTimedBirth);favourites=data.favourites;
  const cats=$('explore-category');cats.replaceChildren(new Option('All categories',''));for(const c of [...new Set(profiles.map(p=>p.category))].sort())cats.add(new Option(c,c));
  $('explore-admin').hidden=!data.canPublish;status.textContent='';dir.hidden=false;render();
  // Older bookmarked detail routes now open the shared workspace.
  const p=profiles.find(p=>p.id===location.hash.slice(1));if(p)location.replace(publicProfileHref(p.id));
 }
 $('explore-publish').addEventListener('click',async()=>{
  const btn=$('explore-publish');btn.disabled=true;try{const p=JSON.parse($('explore-json').value);await exploreRequest('/publish/'+encodeURIComponent(p.id),'PUT',p);$('explore-publish-status').textContent='Published.';await load();}catch(error){$('explore-publish-status').textContent=error.message;}finally{btn.disabled=false;}
 });
 try{await load();}catch(error){dir.hidden=true;status.textContent=error.message;$('explore-signin').hidden=error.status!==401;}
}
if(typeof document!=='undefined'&&document.getElementById('explore-directory'))setupExplore();
