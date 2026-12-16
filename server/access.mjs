// The initial owner comes from the hosting project's verified owner record.
// After enrollment, only the original site-scoped identity can administer it.
export async function isOwner(user,env) {
 if(!user?.userId || !user.email || !env.DB) return false
 const owner=()=>env.DB.prepare("SELECT uid FROM admin_accounts WHERE role='owner'").first()
 const current=await owner()
 if(current)return current.uid===user.userId
 if(!env.FLEET_OWNER_EMAIL || user.email.trim().toLowerCase()!==env.FLEET_OWNER_EMAIL.trim().toLowerCase())return false
 await env.DB.prepare("INSERT OR IGNORE INTO admin_accounts(role,uid,email,created) VALUES('owner',?,?,?)").bind(user.userId,user.email,Date.now()).run()
 return (await owner())?.uid===user.userId
}
