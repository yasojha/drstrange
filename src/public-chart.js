// Public profile metadata is never a calculation input. Only these birth fields
// enter the same form, engine and history worker as a normal saved profile.
export function isDisputedBirth(profile){return profile?.rating==='DD'&&profile.disputedTime===true;}
export function hasTimedBirth(profile){
 return !!profile?.birth&&profile.birth.unknownTime===false&&/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.birth.time)&&(isDisputedBirth(profile)||(['AA','A','B'].includes(profile.rating)&&profile.disputedTime===undefined));
}
export function publicBirthInput(profile){
 if(!hasTimedBirth(profile))throw Error('A sourced or explicitly disputed birth time is required.');
 const {date,time,gender,city,lat,lon,offset}=profile.birth;
 return {name:profile.name,gender,date,time,city,lat,lon,offset,unknownTime:false,returnLocation:'birth',returnLat:'',returnLon:''};
}
export function publicProfileHref(id){return './?publicProfile='+encodeURIComponent(id)+'#workspace-overview';}
export async function exploreRequest(path='',method='GET',body,fetcher=fetch){
 const res=await fetcher('/api/explore'+path,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(!res.ok){const error=new Error(res.status===401?'Sign in to explore profiles.':res.status===404?'Public profile unavailable.':'Explore request failed. Please retry.');error.status=res.status;throw error;}
 return res.json();
}
export async function loadPublicProfile(id,fetcher=fetch){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))throw Error('Public profile unavailable.');
 const profile=await exploreRequest('/'+encodeURIComponent(id),'GET',undefined,fetcher);
 if(profile.id!==id||!hasTimedBirth(profile))throw Error('Public profile unavailable.');
 return profile;
}
