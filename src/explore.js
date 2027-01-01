import './vendor/astronomy.js';
import {calculate,SIGNS} from './engine.js';
import {northIndianChart} from './kundali-chart.ts';
import {divisionalChart} from './divisional.js';
export function filterProfiles(profiles,{query='',category='',favouritesOnly=false,favourites=[]}={}){
 const q=query.trim().toLocaleLowerCase();
 return profiles.filter(p=>(!category||p.category===category)&&(!favouritesOnly||favourites.includes(p.id))&&(!q||[p.name,p.country,p.description,p.birth.city].some(s=>s.toLocaleLowerCase().includes(q))));
}
export async function exploreRequest(path='',method='GET',body,fetcher=fetch){
 const res=await fetcher('/api/explore'+path,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(!res.ok){const error=new Error(res.status===401?'Sign in to explore profiles.':'Explore request failed. Please retry.');error.status=res.status;throw error;}
 return res.json();
}
function element(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
function link(text,url){const a=element('a',text,'explore-source');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function photo(p){
 const box=element('div'),img=element('img');img.className='explore-portrait';img.src=p.portrait.url;img.alt=p.name;img.loading='lazy';img.referrerPolicy='no-referrer';
 img.addEventListener('error',()=>{img.hidden=true;box.prepend(element('p',p.name,'explore-photo-credit'));},{once:true});
 const credit=element('div','','explore-photo-credit');credit.append(link(p.portrait.credit,p.portrait.source),document.createTextNode(' · '),link(p.portrait.license,p.portrait.licenseUrl));box.append(img,credit);return box;
}
export async function setupExplore(){
 const $=id=>document.getElementById(id);
 const status=$('explore-status'),dir=$('explore-directory'),detail=$('explore-detail'),grid=$('explore-grid');
 let profiles=[],favourites=[],selected=null;
 function render(){
  const list=filterProfiles(profiles,{query:$('explore-search').value,category:$('explore-category').value,favouritesOnly:$('explore-favourites').checked,favourites});
  $('explore-count').textContent=list.length+' profiles';grid.replaceChildren();
  for(const p of list){
   const card=element('article','','explore-card');card.append(photo(p),element('h2',p.name),element('p',p.category+' · '+p.country),element('p',p.rating+' · '+(p.birth.unknownTime?'Birth time unknown':'Reported birth time'),'explore-badge'));
   const actions=element('div','','explore-card-actions'),open=element('button','View profile','primary'),star=element('button',favourites.includes(p.id)?'★':'☆','explore-star');
   open.type=star.type='button';star.setAttribute('aria-label','Favourite '+p.name);star.setAttribute('aria-pressed',String(favourites.includes(p.id)));
   open.addEventListener('click',()=>show(p));star.addEventListener('click',async()=>{
    star.disabled=true;const enabled=!favourites.includes(p.id);
    try{await exploreRequest('/favourites/'+encodeURIComponent(p.id),'PUT',{enabled});favourites=enabled?[...favourites,p.id]:favourites.filter(id=>id!==p.id);status.textContent='';render();}
    catch(error){status.textContent=error.message;star.disabled=false;}
   });actions.append(open,star);card.append(actions);grid.append(card);
  }
  if(!list.length)grid.append(element('p','No matching profiles. Try another search or category.','small'));
 }
 function show(p){
  selected=p;dir.hidden=true;detail.hidden=false;
  const bio=element('div','','explore-bio'),text=element('div');text.append(element('h2',p.name),element('p',p.description),element('p',p.category+' · '+p.country,'small'));
  const dl=element('dl');for(const [label,value] of [['Birth date',p.birth.date],['Birth time',p.birth.unknownTime?'Unknown':p.birth.time+' (UTC '+(p.birth.offset>=0?'+':'')+p.birth.offset+')'],['Birthplace',p.birth.city],['Rodden scale',p.rating]]){const cell=element('div');cell.append(element('dt',label),element('dd',value));dl.append(cell);}
  text.append(dl,element('p',p.ratingNote,'small'));for(const s of p.sources){const line=element('p');line.append(link(s.label,s.url));text.append(line);}
  bio.append(photo(p),text);$('explore-bio').replaceChildren(bio);
  const events=$('explore-events');events.replaceChildren();for(const e of [...p.events].sort((a,b)=>a.date.localeCompare(b.date))){const li=element('li');li.append(element('time',e.date),element('strong',e.title),link(e.source.label,e.source.url));events.append(li);}
  const charts=$('explore-charts');charts.replaceChildren();
  if(p.birth.unknownTime||['C','DD','X'].includes(p.rating)){charts.append(element('p','Timed charts are unavailable because the birth time is unknown or insufficiently reliable. No time has been assumed.'));}else{
   try{
    const natal=calculate(p.birth,window.Astronomy),chartGrid=element('div','','explore-chart-grid');
    for(const [title,chart] of [['D1 · Rashi',natal],['D9 · Navamsha',divisionalChart(natal,9)],['D7 · Saptamsha',divisionalChart(natal,7)]]){const article=element('article');article.append(element('h3',title));const wrap=element('div');wrap.innerHTML=northIndianChart(chart,{title,label:title+' chart'});article.append(wrap);chartGrid.append(article);}
    const stats=element('p','Lagna: '+SIGNS[natal.ascSign]+' · Nakshatra: '+natal.nakshatra,'explore-badge');
    const tableWrap=element('div','','explore-table'),table=element('table'),head=element('tr');for(const label of ['Planet','Sign','Degree','House'])head.append(element('th',label));const thead=element('thead');thead.append(head);table.append(thead);const tbody=element('tbody');
    for(const planet of natal.planets){const tr=element('tr');for(const val of [planet.name,SIGNS[planet.sign],planet.degree.toFixed(2)+'°',String(planet.house)])tr.append(element('td',val));tbody.append(tr);}table.append(tbody);tableWrap.append(table);charts.append(stats,chartGrid,tableWrap);
   }catch{charts.append(element('p','Chart calculation unavailable for this birth record.'));}
  }
  location.hash=p.id;window.scrollTo(0,0);$('explore-back').focus({preventScroll:true});
 }
 function back(){selected=null;detail.hidden=true;dir.hidden=false;render();if(location.hash)history.replaceState(null,'',location.pathname+location.search);}
 $('explore-back').addEventListener('click',back);
 window.addEventListener('hashchange',()=>{const p=profiles.find(p=>p.id===location.hash.slice(1));if(p&&selected?.id!==p.id)show(p);else if(!p&&selected)back();});
 for(const id of ['explore-search','explore-category','explore-favourites'])$(id).addEventListener(id==='explore-search'?'input':'change',render);
 async function load(){
  const data=await exploreRequest();profiles=data.profiles;favourites=data.favourites;const cats=$('explore-category');cats.replaceChildren(new Option('All categories',''));for(const c of [...new Set(profiles.map(p=>p.category))].sort())cats.add(new Option(c,c));$('explore-admin').hidden=!data.canPublish;status.textContent='';dir.hidden=false;render();const p=profiles.find(p=>p.id===location.hash.slice(1));if(p)show(p);
 }
 $('explore-publish').addEventListener('click',async()=>{
  const btn=$('explore-publish');btn.disabled=true;try{const p=JSON.parse($('explore-json').value);await exploreRequest('/publish/'+encodeURIComponent(p.id),'PUT',p);$('explore-publish-status').textContent='Published.';await load();}catch(error){$('explore-publish-status').textContent=error.message;}finally{btn.disabled=false;}
 });
 try{await load();}catch(error){status.textContent=error.message;$('explore-signin').hidden=error.status!==401;}
}
if(typeof document!=='undefined'&&document.getElementById('explore-directory'))setupExplore();
