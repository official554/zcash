import {Vector3,MeshStandardMaterial,MathUtils} from 'three'

// Two independent articulated arms. Resolve targets in each panel's local frame.
export function operator({i,color,scene,robot,consoles,make,box,ball,steel,ink,edge,white}){
 const gold=new MeshStandardMaterial({color:i===7?0xffae23:color,roughness:.28,metalness:.58})
 const banks=consoles.map(p=>{
  make(p,box,steel,0,1.015,-.168,.94,.052,.32)
  return Array.from({length:9},(_,n)=>make(p,box,ink,(n-4)*.099,1.055,-.157,.082,.035,.174))
 })
 const V=Vector3,up=new V(0,1,0)
 const hands=[-1,1].map((sign,j)=>{
  const arm=robot.getObjectByName('Arm'+2*j)
  arm.children.slice(1).forEach(mesh=>mesh.visible=false)
  const wrist=make(scene,null,null,0,0,0)
  make(wrist,ball,ink,0,0,0,.163,.113,.15)
  make(wrist,ball,gold,0,.063,-.015,.155,.079,.137)
  make(wrist,ball,edge,0,.14,-.015,.063,.013,.057)
  const fingers=[-1,0,1].map(n=>{
   const pivot=make(wrist,null,null,n*.096,0,.061)
   make(pivot,ball,steel,0,-.05,.045,.046,.081,.065)
   make(pivot,ball,gold,0,-.12,.079,.042,.064,.049)
   return pivot
  })
  const shoulder=new V(),elbow=new V(),tip=new V(),axis=new V(),bend=new V()
  const joint=make(scene,ball,ink,0,0,0,.13)
  function link(m,r){
   const shell=make(scene,ball,m,0,0,0)
   const trim=make(scene,ball,steel,0,0,0)
   return (a,b)=>{
    axis.subVectors(b,a)
    shell.scale.set(r,axis.length()*.59,r)
    shell.position.lerpVectors(a,b,.5)
    shell.quaternion.setFromUnitVectors(up,axis.normalize())
    trim.position.lerpVectors(a,b,.72)
    trim.scale.set(r*.97,.047,r*.97)
    trim.quaternion.copy(shell.quaternion)
   }
  }
  const upper=link(steel,.116),lower=link(gold,.128)
  let phase=j*5.38,speed=0,pressure=0
  const local=new V()
  return (dt,mode)=>{
   const off=mode==='Offline',rest=off||mode==='Target Completed'
   const fast=/Processing|Reward/.test(mode)
   speed=MathUtils.damp(speed,off?0:rest?1.6:fast?6.7:4.9,5,dt)
   pressure=MathUtils.damp(pressure,off?0:rest?.43:1,6,dt)
   phase+=speed*dt*(1+.045*Math.sin(phase*.76+j))
   const beat=Math.floor(phase),part=phase-beat,step=phase%24
   // Reserve three beats for a minimum-jerk reach, with zero end velocity.
   const reach=MathUtils.smootherstep(step,9,12)-MathUtils.smootherstep(step,21,24)
   const lift=4*reach*(1-reach)
   const index=(j?2:1)+(reach>.5?sign:0)
   const strike=pressure*(1-lift)**3*Math.sin(Math.PI*part)**2
   const slide=1.65*Math.sin(phase*.69+j)
   const col=4+Math.round(slide),digit=(beat*2+j)%3
   local.set(slide*.099,1.284-.043*strike+.132*lift+.012*Math.cos(phase*1.6),-.30-.052*lift+.015*Math.sin(phase))
   tip.copy(local);consoles[j?2:1].localToWorld(tip)
   wrist.position.copy(tip).lerp(consoles[j?3:0].localToWorld(local),reach)
   wrist.rotation.y=-sign*(.14+.28*reach)+.08*Math.cos(phase*.69+j)
   wrist.rotation.z=.062*Math.sin(phase*1.4+j)-sign*.18*lift
   wrist.rotation.x=.07*strike-.16*lift
   fingers.forEach((p,n)=>p.rotation.x=-.81+(n===digit?.86:.13)*strike+.07*Math.sin(phase*2+n))
   if(strike>.54){
    const key=banks[index][col+digit-1]
    key.material=white;key.position.y-=.016*MathUtils.smoothstep(strike,.54,1)
   }
   arm.getWorldPosition(shoulder)
   axis.subVectors(wrist.position,shoulder)
   const distance=axis.length()
   axis.normalize()
   bend.set(sign,-.63,-.32);bend.addScaledVector(axis,-bend.dot(axis)).normalize()
   elbow.lerpVectors(shoulder,wrist.position,.5).addScaledVector(bend,Math.sqrt(Math.max(.001,.63**2-distance**2/4)))
   joint.position.copy(elbow)
   upper(shoulder,elbow);lower(elbow,wrist.position)
  }
 })
 return (dt,mode)=>{
  for(const keys of banks)for(const key of keys){key.material=ink;key.position.y=1.055}
  for(const move of hands)move(dt,mode)
 }
}
