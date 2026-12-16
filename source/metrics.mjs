export function packetValid(p,unit,level,now){
 const age=now-Date.parse(p.synced_at)
 return p.unit===unit&&p.level===level&&age>=-5000&&age<=90000&&
 Number.isSafeInteger(p.revision)&&p.revision>0&&Number.isFinite(p.sol_s)&&p.sol_s>=0&&
 Number.isSafeInteger(p.accepted_shares)&&p.accepted_shares>=0&&Array.isArray(p.events)
}
export function simulatedRate(second,level,seed){
 let n=Math.imul(second+seed,0x45d9f3b)
 n=Math.imul(n^(n>>>16),0x45d9f3b)
 return Math.round([48,110,255,490,860,1400,2300,4150][level]*(.85+.10*Math.sin(second*.62)+.18*((n>>>0)/4294967296)))
}
