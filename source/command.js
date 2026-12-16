import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function command({i,color,scene,robot,make,ring,box,disk,ball,steel,ink,white,edge,fans,cores,consoles,render}){
 const blue=['#bfffc1','#9cfaff','#fff2aa','#ffb5be','#e4c8ff','#95fff8','#ffdaa2','#90eeff'][i],gold=i===7?'#ffda83':color,maps=[],screens=[]
 const plane=new T.PlaneGeometry()
 function texture(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;maps.push(map)
  const ctx=c.getContext('2d')
  return {ctx,map,mat:new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})}
 }
 let env
 if(render){
  const room=new RoomEnvironment(),gen=new T.PMREMGenerator(render)
  env=gen.fromScene(room,.035);scene.environment=env.texture;scene.environmentIntensity=.7
  gen.dispose();room.dispose()
 }
 steel.color.set(0x526270);steel.metalness=.8;ink.color.set(0x10151b)
 white.color.set(blue)
 robot.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(m.emissive?.getHex()){m.emissive.set(i===7?0xffc53e:color);m.emissiveIntensity=1.75;return}
  m.metalness=.77;m.roughness=.26
  if(i!==7){m.metalness=.48;return}
  m.color.set(m.color.r>.55?0xeeb04c:m.color.b<.012?0x080a0e:0x25272c)
 })
 const glow=texture(128,128)
 const grad=glow.ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#fff');grad.addColorStop(.28,'#ffffff66');grad.addColorStop(1,'#ffffff00')
 glow.ctx.fillStyle=grad;glow.ctx.fillRect(0,0,128,128)
 function halo(p,x,y,z,w,h,c){
  const s=new T.Sprite(new T.SpriteMaterial({map:glow.map,color:c,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.52}))
  p.add(s);s.position.set(x,y,z);s.scale.set(w,h,1)
 }
 const head=robot.getObjectByName('Head'),body=robot.getObjectByName('Hull')
 for(const side of [-1,1]){
  halo(head,.214*side,.035,.59,.55,.23,gold)
  for(const v of [-1,1]){
   make(head,box,edge,.397*side,.22*v,.549,.096,.009,.005)
   make(head,box,edge,.445*side,.178*v,.549,.009,.086,.005)
  }
 }
 halo(body,0,.04,.46,.62,.62,gold)
 make(body,ring,edge,0,.04,.413,.143)
 if(i!==7){
  // Reinforced wrist-height chassis and visor details follow the model joints.
  for(const side of [-1,1]){
   const cheek=make(head,box,edge,side*.364,-.105,.552,.092,.012,.012)
   cheek.rotation.z=side*.18
   make(head,ring,steel,side*.69,0,0,.178).rotation.y=Math.PI/2
   make(body,ring,white,side*.256,.055,.33,.043)
   const shoulder=robot.getObjectByName('Arm'+(side+1))
   make(shoulder,ring,steel,0,0,.122,.142)
   make(shoulder,ball,white,0,0,.174,.045,.045,.018)
  }
  make(body,ring,steel,0,.04,.385,.204)
  const crest=make(head,box,edge,0,.389,.471,.19,.033,.036)
  if(i===3||i===6)crest.rotation.z=Math.PI/4
 }
 const grille=texture(256,256),g=grille.ctx
 g.beginPath();g.arc(128,128,122,0,7);g.clip()
 g.fillStyle='#06122088';g.fillRect(0,0,256,256)
 g.strokeStyle='#6fbace88';g.lineWidth=1.5
 for(let j=0;j<23;j++)for(let k=0;k<20;k++){
  g.beginPath()
  for(let a=0;a<=6;a++)g.lineTo(k*13.856+(j%2)*6.928+8*Math.sin(a*Math.PI/3),j*12+8*Math.cos(a*Math.PI/3))
  g.stroke()
 }
 for(const r of [110,119]){
  g.beginPath();g.arc(128,128,r,0,7);g.strokeStyle=blue;g.shadowBlur=17;g.shadowColor=blue;g.lineWidth=5;g.stroke();g.stroke()
 }
 for(const f of fans){
  const p=f.parent,y=f.position.y
  make(p,plane,grille.mat,0,y,.581,.65,.65)
  make(p,ring,steel,0,y,.54,.387)
  make(p,ring,white,0,y,.565,.34)
  halo(p,0,y,.59,.95,.95,i===7?'#21678c':new T.Color(color).multiplyScalar(.26))
  if(f===fans[0]||f===fans[3]){
   const x=Math.sign(p.position.x)*.545
   for(let j=0;j<2;j++){
    make(p,disk,j?white:edge,x,1.4+j*.89,.2,.037,.84,.037)
    make(p,disk,steel,x,.955+j*.89,.2,.064,.1,.064)
    halo(p,x,1.4+j*.89,.24,.24,1.32,j?blue:gold)
   }
  }
 }
 cores.forEach((p,j)=>{
  if(i===7){
  p.position.y=j===1?2.61:2.29
  p.position.z=-1.68
  p.position.x*=.75
  p.scale.setScalar(j===1?.52:.44)
  }else{
   const offset=j-(cores.length-1)/2
   p.position.set(offset*[0,1.45,.65,1.64,0,.49,1.72][i], [2.88,2.84,2.95,2.72,2.8,2.94,2.65][i]-.24*Math.abs(offset),-1.68)
   p.scale.setScalar([.43,.44,.31,.47,.68,.245,.51][i])
   if(i===5&&j)make(scene,box,edge,p.position.x-.245,p.position.y+(offset>0?.12:-.12),-1.68,.55,.024,.024).rotation.z=offset>0?-.46:.46
  }
  halo(p,0,0,.34,2.7,2.7,gold)
  make(p,ball,edge,0,0,.01,.29)
 })
 for(const r of [1.26,1.48,1.84,2.12]){
  make(scene,ring,r===1.48?white:steel,0,.012,0,r,r,.45).rotation.x=Math.PI/2
 }
 for(let j=0;j<24;j++){
  const p=make(scene,null,null,0,0,0);p.rotation.y=j*Math.PI/12
  make(p,box,steel,0,.025,1.48,.074,.042,.3)
  make(p,box,j%3?white:edge,0,.05,1.48,.026,.008,.088)
 }
 consoles.forEach((p,j)=>{
  const tab=p.children[1],screen=texture(384,192);screen.map.generateMipmaps=false;screen.map.minFilter=T.LinearFilter
  screens.push(screen)
  make(tab,plane,screen.mat,0,0,.128,.918,.456)
  make(p,box,white,0,1.039,-.065,.905,.008,.018)
 })
 let previous=-1
 function update(t,power){
  if(Math.floor(t*15)===previous)return
  previous=Math.floor(t*15)
  screens.forEach(({ctx:c,map},j)=>{
   c.fillStyle='#071a22';c.fillRect(0,0,384,192)
   c.strokeStyle='#163a44';c.lineWidth=1;c.beginPath()
   for(let x=12;x<380;x+=18){c.moveTo(x,40);c.lineTo(x,178)}
   for(let y=40;y<180;y+=18){c.moveTo(12,y);c.lineTo(372,y)}
   c.stroke();c.fillStyle=blue;c.font='bold 17px monospace'
   c.fillText([['MICRO SCAN','SIGNAL MAP','HASH CLUSTER','SPEED TRACE','ORBIT SCAN','LINK SCAN','THERMAL SCAN','TERRAIN SCAN'][i],'CORE DEPTH','NODE MATRIX','PROCESSING'][j],13,24)
   c.fillStyle=gold;c.fillText('SIM 0'+(j+1),302,24)
   c.lineWidth=2
   for(let n=0;n<12;n++){
    c.strokeStyle=c.fillStyle=n%2?blue:gold
    const a=t*1.6+n*.524
    if(j===3){c.fillRect(21+n*29,172,17,-18-power*(47+37*Math.sin(a*2)));continue}
    c.beginPath()
    if(j===2){
     for(const b of [a,a+2.094,a+3.142,a]){
      const x=195+129*Math.cos(b),y=106+58*Math.sin(b)
      c.lineTo(x,y);c.fillRect(x-4,y-4,8,8)
     }
    }else for(let x=0;x<=340;x+=5){
     const y=52+n*9+(j?23*Math.abs(x-170)/170:14*Math.sin(x*.043+t+n*.18)+7*Math.cos(.09*x-t))
     c.lineTo(x+22,y)
    }
    c.stroke()
   }
   if(j===1){c.fillStyle=gold;c.fillRect(188,37,7,67+30*Math.sin(t*2))}
   if(power<.5){c.fillStyle='#03121bc0';c.fillRect(0,0,384,192)};map.needsUpdate=true
  })
 }
 return {update,dispose(){maps.forEach(m=>m.dispose());env?.dispose()}}
}
