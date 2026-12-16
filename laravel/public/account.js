const account=(()=>{
 function start(){
  if(synced.shouldStart())return synced.connect()
  location.replace('/sync')
 }
 function changePassword(){
  if(!synced.active)return location.assign('/sync')
  pop('Account security','<p>Password recovery for Laravel accounts is not configured yet. Contact the site administrator for help.</p>')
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
