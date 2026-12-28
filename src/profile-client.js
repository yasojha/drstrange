export function sortProfilesByUpdatedAt(profiles){
 return [...profiles].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
}

export function createProfileClient(fetcher=fetch){
 async function request(path='',method='GET',body){
  const response=await fetcher('/api/profiles'+path,{
   method,credentials:'same-origin',cache:'no-store',
   headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},
   ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  if(response.status===401)throw new Error('Sign in to manage profiles.');
  if(!response.ok)throw new Error('Could not complete the profile request.');
  return response.json();
 }
 const segment=id=>'/'+encodeURIComponent(id);
 return {
  list:()=>request(),
  create:input=>request('','POST',input),
  update:(id,input)=>request(segment(id),'PUT',input),
  remove:id=>request(segment(id),'DELETE')
 };
}
