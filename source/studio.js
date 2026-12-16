import {command} from './command.js'
import {operator} from "./typing.js"
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export async function studio(host,i,color,state,tap){
 const model=await new GLTFLoader().loadAsync('ops/'+i+'.glb')
 if(!host.isConnected)return
 const robot=model.scene, mixer=new T.AnimationMixer(robot)
 mixer.clipAction(model.animations[0]).play()
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,50)
 const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{antialias:true})
 const render=context?new T.WebGLRenderer({canvas,context,antialias:true}):null
 const output=!render&&canvas.getContext('2d'),ctx=!render&&document.createElement('canvas').getContext('2d')
 host.prepend(canvas)
 scene.background=new T.Color(0x080f1e)
 scene.fog=new T.Fog(0x091328,7,16)
 const ctl=new OrbitControls(cam,canvas)
 ctl.enableDamping=true;ctl.enablePan=false;ctl.minDistance=3;ctl.maxDistance=10;ctl.maxPolarAngle=1.56;ctl.minPolarAngle=.34
 ctl.target.set(0,1.33,.1)
 function resize(){
 const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return
 const r=Math.min(devicePixelRatio,1.6)
 if(canvas.width===Math.floor(w*r)&&canvas.height===Math.floor(h*r))return;canvas.width=w*r;canvas.height=h*r;render?.setSize(canvas.width,canvas.height,false)
 if(ctx){ctx.canvas.width=canvas.width;ctx.canvas.height=canvas.height}
 cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 function home(){
  ctl.target.set(0,i===0?1.57:1.48,0)
  cam.position.set(.08,3.09,Math.max(5.57,6.6/cam.aspect))
  ctl.update()
 }
 const obs=new ResizeObserver(resize);obs.observe(host);resize();home()
 const steel=new T.MeshStandardMaterial({color:0x344863,metalness:.54,roughness:.38}),ink=new T.MeshStandardMaterial({color:0x101a2d}),edge=new T.MeshBasicMaterial({color}),white=new T.MeshBasicMaterial({color:0xc2ebff})
 const box=new T.BoxGeometry(),panel=new RoundedBoxGeometry(1,1,1,1,.09),ring=new T.TorusGeometry(1,.026,6,64),disk=new T.CylinderGeometry(1,1,1,48),ball=new T.SphereGeometry(1,20,16)
 const make=(p,g,m,x,y,z,w=1,h=w,d=w)=>{const a=g?new T.Mesh(g,m):new T.Group();a.position.set(x,y,z);a.scale.set(w,h,d);p.add(a);return a}
 const slab=(...args)=>make(scene,box,...args)
 const fans=[],cores=[],targets=[]
 scene.add(robot,new T.HemisphereLight(0xc6e7ff,0x546181,1.8))
 let sun=new T.DirectionalLight(0xfff8ed,3.3);sun.position.set(3,6,4);scene.add(sun)
 const light=new T.PointLight(color,14,7);light.position.set(-1,2.9,-1.1);scene.add(light)
 const front=new T.PointLight(color,2,3);front.position.set(0,1.52,1.2);scene.add(front)
 slab(ink,0,-.24,0,28,.2,28)
 const walls=[];for(let j=0;j<24;j++){
 const p=make(scene,null,null,0,0,0);p.rotation.y=j*Math.PI/12;walls.push(p)
 make(p,box,steel,0,2,-5,1.28,5,.11)
 make(p,box,ink,0,2,-4.9,1.18,4.7,.1)
 make(p,box,j%3?edge:white,0,2.7,-4.8,.035,3,.04)
 make(p,box,steel,0,-.13,-3,.025,.02,5)
 }
 for(const r of [1.56,2.25,4.72])make(scene,ring,edge,0,-.08,0,r,r,.56).rotation.x=1.571
 make(scene,disk,steel,0,-.09,0,1.51,.18,1.51)
 make(scene,disk,ink,0,-.009,0,1.41,.04,1.41)
 make(scene,ring,edge,0,.02,0,1.33,1.33,.3).rotation.x=1.571
 for(let k of [-1,1]){
 const tower=make(scene,null,null,k*1.71,0,-.81);tower.rotation.y=-k*.4
 const h=3.22
 make(tower,panel,steel,0,h/2,0,1.02,h,.84)
 make(tower,panel,ink,0,h/2,.407,.88,h-.23,.12)
 for(let j=0;j<3;j++){
 const y=h-.59-j*.8
 make(tower,ring,white,0,y,.491,.355)
 const fan=make(tower,null,null,0,y,.5);fans.push(fan)
 for(let b=0;b<8;b++){
 const blade=make(fan,null,null,0,0,0);blade.rotation.z=b*.7854
 make(blade,box,steel,0,.205,0,.09,.22,.042).rotation.z=.32}
 make(fan,ball,white,0,0,0,.071)
 }
 for(let j=0;j<5;j++)make(tower,box,j%2?steel:edge,0,.19+j*.086,.49,.61,.022,.025)
 targets.push(tower)
 }
 const consoles=[];const count=4
 for(let j=0;j<count;j++){
 const x=(j-(count-1)/2)*.97
 const t=make(scene,null,null,x,0,1.04-Math.abs(x)*.29)
 t.rotation.y=-x*.29
 consoles.push(t)
 make(t,box,steel,0,.39,0,.159,.8,.145)
 const tab=make(t,null,null,0,.75,0);tab.rotation.x=-.6
 make(tab,panel,steel,0,0,0,1.02,.56,.14)
 make(tab,panel,ink,0,0,.073,.945,.49,.05)
 targets.push(t)
 }
 const type=operator({i,color,scene,robot,consoles,make,box,ball,steel,ink,edge,white})
 const coreCount=[1,2,4,2,1,5,2,3][i]
 for(let j=0;j<coreCount;j++){
 const x=(j-(coreCount-1)/2)*1.22,r=i===4?.94:i>5?.58:.4
 const p=make(scene,null,null,x,2.73-Math.abs(x)*.27,-2.41,r)
 make(p,ball,edge,0,0,0,.48)
 make(p,new T.IcosahedronGeometry(.75,1),new T.MeshBasicMaterial({color,wireframe:true}),0,0,0)
 for(let k=0;k<3;k++)make(p,ring,k?edge:white,0,0,0,1+k*.13).rotation.x=k*.94
 if([2,3,5,6].includes(i)){
 const y=p.position.y
 slab(steel,x,y/2,-2.43,.84,y,.65)
 for(let m=0;m<8;m++)slab(m%2?edge:ink,x,m*.2+.21,-2.08,.7,.062,.06)
 if(i===5)slab(edge,x,y,-2.55,1.32,.055,.04)
 }
 cores.push(p);targets.push(p)
 }
 const station=command({i,color,scene,robot,make,ring,box,disk,ball,steel,ink,white,edge,fans,cores,consoles,render})
 const wave=make(scene,ring,new T.MeshBasicMaterial({color,transparent:true,opacity:0}),0,.085,0)
 wave.rotation.x=Math.PI/2
 const pos=new Float32Array(480)
 for(let n=0;n<pos.length;n+=3){pos[n]=Math.random()*5-2.5;pos[n+1]=Math.random()*4;pos[n+2]=Math.random()*4-2}
 const dots=new T.BufferGeometry();dots.setAttribute('position',new T.BufferAttribute(pos,3))
 const particles=new T.Points(dots,new T.PointsMaterial({size:.025,color}));scene.add(particles)
 let sweep=false,down,boost=0,focus=null
 canvas.onpointerdown=e=>down=[e.clientX,e.clientY]
 canvas.onpointerup=e=>{
 if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return
 const b=canvas.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
 const hit=ray.intersectObjects(targets,true)[0]
 if(hit){focus=targets.find(t=>t.getObjectById(hit.object.id));boost=2;tap(fans.some(f=>f.parent===focus)?'Cooling fan':cores.includes(focus)?'Energy core':'Control panel')}
 }
 // Software projection of the same moving scene for browsers without WebGL2.
 function software(){
 const w=canvas.width,h=canvas.height
 ctx.fillStyle='#071122';ctx.fillRect(0,0,w,h);scene.updateMatrixWorld();cam.updateMatrixWorld()
 const list=[],vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 scene.traverseVisible(o=>{if(!o.isMesh)return
 const m=new T.Matrix4().multiplyMatrices(vp,o.matrixWorld)
 const center=new T.Vector3().applyMatrix4(m)
 if(center.z>1||center.z<0||o.scale.x===28)return
 const point=(x,y,z)=>{const v=new T.Vector3(x,y,z).applyMatrix4(m);return [(1+v.x)*w/2,(1-v.y)*h/2]}
 const c=o.material.color.getStyle(),p=point(0,0,0)
 list.push([center.z+(o.geometry===disk?.04:o.geometry===ring&&o.position.y<.1&&o.parent===scene?.02:o.geometry.type==="PlaneGeometry"?-.0006:0),()=>{
 ctx.beginPath()
 const type=o.userData.shape||o.geometry.type
 if(type==='PlaneGeometry'&&o.material.map){
 const a=point(-.5,.5,0),b=point(.5,.5,0),d=point(-.5,-.5,0)
 ctx.save();ctx.transform(b[0]-a[0],b[1]-a[1],d[0]-a[0],d[1]-a[1],...a)
 ctx.drawImage(o.material.map.image,0,0,1,1);ctx.restore();return
 }
 if(type==='TorusGeometry'||o.geometry===disk){
 const arc=o.geometry.parameters?.arc||6.283
 const smile=o.userData.shape==='TorusGeometry'&&o.scale.x===1
 const size=smile? .105:1
 for(let j=0;j<=36;j++){
 const angle=j*(smile?2.52:arc)/36,x=size*Math.cos(angle),y=size*Math.sin(angle)
 ctx.lineTo(...(o.geometry===disk?point(x,.5,y):point(x,y,0)))}
 if(type==='TorusGeometry'){
 ctx.strokeStyle=c;ctx.lineWidth=smile?3:o.geometry===ring?2:4;ctx.shadowBlur=8;ctx.shadowColor=c;ctx.stroke();ctx.shadowBlur=0;return}
 }else if(type==='SphereGeometry'){
 const [ax,ay]=point(1,0,0),[bx,by]=point(0,1,0),[cx,cy]=point(0,0,1)
 const r=Math.hypot(ax-p[0],bx-p[0],cx-p[0]),h=Math.hypot(ay-p[1],by-p[1],cy-p[1])
 ctx.ellipse(...p,r,h,0,0,6.284)
 }else if(type==='ConeGeometry'){
 ctx.moveTo(...point(0,.23,0));ctx.lineTo(...point(-.215,-.23,0));ctx.lineTo(...point(.215,-.23,0));ctx.closePath()
 }else if(type==='BoxGeometry'&&o.scale.y<.06&&o.position.y>1&&consoles.includes(o.parent)){
 for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])ctx.lineTo(...point(x*.5,.5,z*.5))
 ctx.closePath()
 }else if(type==='IcosahedronGeometry'){
 {
 const a=o.geometry.attributes.position;ctx.strokeStyle=color+'99';ctx.lineWidth=.7
 for(let k=0;k<a.count;k++)ctx[k%3?'lineTo':'moveTo'](...point(a.getX(k),a.getY(k),a.getZ(k)))
 ctx.stroke()
 }
 return
 }else if(o.userData.shape||o.geometry===panel){
 const [x,y]=point(.5,0,0),[u,v]=point(0,.5,0)
 const w=Math.hypot(x-p[0],y-p[1]),h=Math.hypot(u-p[0],v-p[1])
 ctx.save();ctx.translate(...p);ctx.rotate(Math.atan2(y-p[1],x-p[0]));ctx.roundRect(-w,-h,2*w,2*h,Math.min(w,h)*.61);ctx.restore()
 }else{
 for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])ctx.lineTo(...point(x*.5,y*.5,.5))
 ctx.closePath()}
 ctx.fillStyle=c
 if(o.material===edge||o.material===white||o.material.emissive?.getHex()){ctx.shadowBlur=11;ctx.shadowColor=c}
 else if(o.userData.shape||type==='SphereGeometry'||o.geometry===panel){
 const r=Math.max(1,Math.abs(point(.65,.45,0)[0]-p[0]))
 const grad=ctx.createRadialGradient(p[0]-r*.27,p[1]-r*.42,0,p[0],p[1],r*1.35)
 grad.addColorStop(0,o.material.color.clone().lerp(new T.Color(0xffffff),.12).getStyle())
 grad.addColorStop(.45,c);grad.addColorStop(1,o.material.color.clone().multiplyScalar(.27).getStyle())
 ctx.fillStyle=grad
 }
 ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#6688ab38';ctx.lineWidth=1;ctx.stroke()
 }])})
 list.sort((a,b)=>b[0]-a[0]).forEach(x=>x[1]())
 if(particles.visible)for(let a=0;a<pos.length;a+=3){
 const v=new T.Vector3().fromArray(pos,a).applyMatrix4(vp)
 ctx.fillStyle=color+'88';ctx.fillRect((1+v.x)*w/2,(1-v.y)*h/2,2,2)
 }
 }
 let last=performance.now(),t=0,power=0,id
 const eyes=[0,2].map(n=>robot.getObjectByName('Eye'+n)),ys=eyes.map(o=>o.scale.y)
 function frame(now){
 id=requestAnimationFrame(frame)
 if(document.hidden||now<=last)return
 const dt=Math.min(.05,(now-last)/1000);last=now;t+=dt
 const mode=state(),idle=/Offline|Completed|Standby/.test(mode),hot=/Processing|Reward/.test(mode)
 power+=((idle?.07:hot?1.45:1)-power)*dt*4
 boost=Math.max(0,boost-dt)
 wave.visible=boost>0&&!idle
 wave.material.opacity=boost*.42
 wave.scale.setScalar(.6+(2-boost)*1.2)
 mixer.update(dt*Math.max(0,power-.07)*(.82+i*.057))
 robot.rotation.x=T.MathUtils.damp(robot.rotation.x,idle?.19:mode==='Maintenance'?.26:.02,4,dt)
 robot.rotation.y=Math.sin(t*.83)*.09*power
 robot.position.y=.017+(i===2||i===3?.17+.045*Math.sin(t*2):0)+.012*Math.sin(t*2)*power
 eyes.forEach((eye,j)=>eye.scale.y=ys[j]*(idle?.15:Math.min(1,.07+Math.abs((t%3.93)-2)*10)))
 edge.color.set(color).multiplyScalar(power*(1+.15*Math.sin(t*3)));light.intensity=15*power;front.intensity=power*(2+boost)
 for(const f of fans)f.rotation.z+=dt*power*(i+4+boost*6)
 cores.forEach((o,j)=>{o.rotation.y+=dt*power*(.68+boost);o.rotation.z=t*.49+j})
 type(dt,mode);station.update(t,power)
 for(let n=1;n<pos.length;n+=3)pos[n]=(pos[n]+dt*power*(.49+boost*.75))%4
 particles.visible=!idle;dots.attributes.position.needsUpdate=true
 if(sweep)cam.position.sub(ctl.target).applyAxisAngle(new T.Vector3(0,1,0),dt*.18).add(ctl.target)
 ctl.update()
 for(const wall of walls)wall.visible=cam.position.x*Math.sin(wall.rotation.y)+cam.position.z*Math.cos(wall.rotation.y)>-1.5
 try{if(render)render.render(scene,cam);else {software();output.drawImage(ctx.canvas,0,0)}}catch(e){host.querySelector(".op-note").textContent=e.message;console.error(e)}
 }
 last-=16;frame(performance.now())
 return {home,orbit:on=>sweep=on,pulse:()=>boost=2,zoom:f=>{cam.position.sub(ctl.target).multiplyScalar(f).add(ctl.target);ctl.update()},dispose(){
 cancelAnimationFrame(id);station.dispose();obs.disconnect();ctl.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});render?.dispose();render?.forceContextLoss();canvas.remove()
 }}
}
