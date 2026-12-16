import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs'
global.FileReader=class{async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend()}}
for(let i=0;i<8;i++){
 const color=['#96ff20','#129aff','#ffca18','#ff3947','#ba50ff','#00eced','#ff8214','#ffbf35'][i]
 const mat=(color,glow=false)=>new T.MeshStandardMaterial({color,metalness:.42,roughness:.24,emissive:glow?color:0})
 const dark=mat(0x132036),visor=mat(0x030916),accent=mat(color),lit=mat(color,true),shell=i===7?dark:i===2||i===3?accent:mat(0xf3f7ff)
 const root=new T.Group(),sphere=new T.SphereGeometry(1,24,16),cube=new RoundedBoxGeometry(1,1,1,2,.24),circle=new T.TorusGeometry(1,.12,8,32)
 sphere.name='sphere';cube.name='cube';circle.name='circle'
 function add(p,g,m,x,y,z,w=1,h=w,d=w,name=''){
 let o=g?new T.Mesh(g,m):new T.Group();if(g)o.userData.shape=g.type;o.position.set(x,y,z);o.scale.set(w,h,d);o.name=name;p.add(o);return o}
 const joint=(p,n,x,y,z)=>add(p,null,null,x,y,z,1,1,1,n)
 const torso=joint(root,'Hull',0,1.13,0), head=joint(torso,'Head',0,i===0?.93:.76,0)
 const fat=i===4?1.38:i===6?1.21:1
 add(torso,sphere,shell,0,0,0,.45*fat,.52,.39)
 add(torso,sphere,dark,0,.49,0,.16,.33,.16)
 for(let j=0;j<4;j++)add(torso,sphere,dark,0,.51+j*.063,0,.185,.05,.18)
 add(torso,circle,accent,0,.04,.39,.165)
 add(torso,sphere,lit,0,.04,.398,.119,.119,.032)
 add(head,cube,shell,0,0,0,1.24,.91,.91)
 add(head,cube,accent,0,0,.295,1.15,.77,.4)
 add(head,cube,visor,0,0,.35,1.08,.71,.39)
 for(const k of [-1,1]){
 let eye=add(head,sphere,lit,k*.214,.035,.55,i===7?.14:.067,i===7?.041:.114,.025,'Eye'+(k+1))
 eye.rotation.z=k*.35
 add(head,sphere,accent,k*.606,0,0,.115,.25,.25)
 add(head,circle,lit,k*.704,0,0,.139).rotation.y=1.57
 if(i===1||i===7)add(head,new T.ConeGeometry(.224,.46,4),accent,k*.418,.52,0).rotation.z=-k*.24
 if(i===0||i===2||i===3||i===5){add(head,sphere,dark,k*.38,.49,0,.025,.15,.025);add(head,sphere,lit,k*.38,.64,0,.064)}
 const shoulder=joint(torso,'Arm'+(k+1),k*.45*fat,.18,0)
 add(shoulder,sphere,accent,0,0,0,.182)
 add(shoulder,sphere,dark,k*.09,-.19,.05,.121,.29,.122).rotation.z=k*.38
 add(shoulder,sphere,shell,k*.16,-.35,.29,.16,.163,.33)
 add(shoulder,sphere,lit,k*.16,-.35,.55,.137,.137,.04)
 add(shoulder,sphere,dark,k*.16,-.35,.65,.136)
 for(let a=-1;a<=1;a++)add(shoulder,sphere,dark,k*.16+a*.079,-.416,.735,.042,.086,.068)
 if(i===2||i===3){add(torso,sphere,lit,k*.2,-.54,0,.08,.18,.08);continue}
 for(let z of i===1?[.21,-.48]:[0]){
 add(root,sphere,dark,k*.251,.52,z,.142,.37,.14)
 add(root,sphere,shell,k*.251,.323,z,.181,.26,.18)
 add(root,cube,accent,k*.251,.14,z+.054,.421,.242,.54)
 add(root,cube,dark,k*.251,.06,z+.054,.426,.105,.55)
 }}
 if(i!==7)add(head,new T.TorusGeometry(.105,.016,8,24,2.52),lit,0,-.068,.545).rotation.z=3.45
 if(i===1)add(root,sphere,shell,0,1,-.4,.43,.39,.59)
 if(i===7)add(head,cube,accent,0,.39,.27,.22,.15,.49)
 const tracks=[]
 for(let [name,values] of [['Head',[0,-.28,.16,.31,0]],['Arm0',[0,-.29,.19,-.09,0]],['Arm2',[.1,.28,-.24,.15,.1]]]){
 tracks.push(new T.QuaternionKeyframeTrack(name+'.quaternion',[0,1,1.8,3,4],values.flatMap(v=>new T.Quaternion().setFromEuler(new T.Euler(name==='Head'?.105:v,name==='Head'?v:0,0)).toArray())))}
 const data=await new GLTFExporter().parseAsync(root,{binary:true,animations:[new T.AnimationClip('Operate',4,tracks)]})
 fs.writeFileSync('public/ops/'+i+'.glb',Buffer.from(data))
}
