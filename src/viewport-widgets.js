// Keep widget DOM and interactive state, but only refresh dirty results near the viewport.
// Each job retains just the latest chart snapshot; offscreen controls never show stale results.
export function createViewportWidgets(doc=document,view=doc.defaultView) {
 const byPanel=new Map();
 const observer=typeof view.IntersectionObserver==='function'?new view.IntersectionObserver(entries=>{
  for(const entry of entries){
   const job=byPanel.get(entry.target);
   if(!job)continue;
   if(entry.isIntersecting)job.near.add(entry.target);
   else job.near.delete(entry.target);
   request(job);
  }
 },{rootMargin:'240px 0px'}):null;
 function eligible(job){
  return job.panels.some(panel=>!panel.classList.contains('widget-collapsed')&&!panel.classList.contains('workspace-inactive')&&!panel.closest('[hidden]')&&(!observer||job.near.has(panel)));
 }
 function flush(job){
  if(!job.work||!eligible(job))return;
  const work=job.work;job.work=null;
  try{work();for(const panel of job.panels){panel.classList.remove('widget-pending');panel.style.removeProperty('--pending-height');panel.removeAttribute('aria-busy');}}
  catch(error){
   console.error('Widget update failed',error);
   for(const panel of job.panels){
    panel.classList.add('widget-pending');
    panel.removeAttribute('aria-busy');
    panel.querySelector('.widget-pending-message').textContent='Could not refresh this widget. Recalculate to retry.';
   }
  }
 }
 function request(job){
  if(job.frame!=null||!job.work||!eligible(job))return;
  job.frame=view.requestAnimationFrame(()=>{job.frame=null;flush(job);});
 }
 function register(ids){
  const panels=ids.map(id=>doc.getElementById(id)).filter(Boolean);
  const job={panels,near:new Set(),work:null,frame:null};
  for(const panel of panels){
   byPanel.set(panel,job);
   const message=doc.createElement('p');message.className='widget-pending-message muted';message.textContent='Updating chart…';message.setAttribute('role','status');panel.append(message);
   observer?.observe(panel);
   panel.addEventListener('widgetchange',()=>request(job));
  }
  return work=>{
   job.work=work;
   for(const panel of panels){
    if(!panel.hidden&&!panel.classList.contains('widget-collapsed')&&!panel.classList.contains('widget-pending'))panel.style.setProperty('--pending-height',panel.offsetHeight+'px');
    panel.hidden=false;
    panel.classList.add('widget-pending');panel.setAttribute('aria-busy','true');
    panel.querySelector('.widget-pending-message').textContent='Updating chart…';
   }
   request(job);
  };
 }
 return {register};
}
