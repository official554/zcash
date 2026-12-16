import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const script=readFileSync(new URL('../public/miner-motion.js',import.meta.url),'utf8')
function scene(){
 const pending=new Map(), visible=new Set(), media={matches:false}
 const img={naturalWidth:2048,style:{removeProperty(key){delete this[key]}}}
 const logo={querySelector:()=>img,append:c=>visible.add(c),isConnected:true}
 const noop=()=>{}
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop})
 const host={
  performance:{now:()=>0},matchMedia:()=>media,Path2D:class {},
  requestAnimationFrame(cb){pending.set(cb,cb);return cb},
  cancelAnimationFrame(id){pending.delete(id)},
  document:{createElement:()=>({style:{},setAttribute:noop,getContext:()=>ctx,remove(){visible.delete(this)}})}
 }
 host.window=host
 vm.runInNewContext(script,host)
 function step(ms){
  const callbacks=[...pending.keys()]
  pending.clear()
  for(const cb of callbacks)cb(ms)
 }
 return {media,img,logo,visible,pending,step,motion:host.minerMotion}
}
test('rapid taps replace the swing and release the canvas when the miner rests',()=>{
 const {logo,img,motion,visible,pending,step}=scene()
 for(let i=0;i<4;i++)motion.strike(logo)
 assert.equal(visible.size,1)
 assert.equal(pending.size,1)
 for(const t of [90,175,280,300,380,480]){step(t);assert.equal(img.style.opacity,0)}
 step(800)
 assert.equal(visible.size,0)
 assert.equal(pending.size,0)
 assert.equal(img.style.opacity,undefined)
})
test('reduced motion, an unloaded image or a detached login view never leave a hidden mascot',()=>{
 const {media,logo,img,motion,visible,pending,step}=scene()
 media.matches=true
 motion.strike(logo)
 assert.equal(visible.size,0)
 media.matches=false
 img.naturalWidth=0
 motion.strike(logo)
 assert.equal(pending.size,0)
 img.naturalWidth=2048
 motion.strike(logo)
 media.matches=true
 step(50)
 assert.equal(visible.size,0)
 media.matches=false
 motion.strike(logo)
 logo.isConnected=false
 step(60)
 assert.equal(visible.size,0)
 assert.equal(img.style.opacity,undefined)
 assert.equal(pending.size,0)
})
