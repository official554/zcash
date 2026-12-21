const account=(()=>{
 function start(){
  return synced.connect()
 }
 function changePassword(){
  if(!synced.active)return location.assign('/login')
  pop('Account security','<p>Password recovery is not configured yet. Contact the site administrator for help.</p>')
 }
 return {
  start,
  leave:()=>synced.leave(),
  save:pilot=>synced.save(pilot),
  sync:()=>false,
  changePassword,
  get active(){return synced.active}
 }
})()
