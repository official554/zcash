// A short, articulated pickaxe strike for the Cash mascot. All distances use
// half-size source coordinates. The normal WebP stays in place between taps.
window.minerMotion = (() => {
 const clamp = t => Math.max(0, Math.min(1, t))
 const smooth = t => clamp(t)**2 * (3 - 2*clamp(t))
 const hit = 300, duration = 730
 const radians = Math.PI/180
 const shoulder = [703,524], elbow = [655,584], hand = [560,625]
 const length = ([x,y],[u,v]) => Math.hypot(x-u,y-v)
 const heading = ([x,y],[u,v]) => Math.atan2(v-y,u-x)
 const upper = length(shoulder,elbow), lower = length(elbow,hand)

 // Both hands grip a single rigid handle. Solve the visible elbow from the
 // two fixed arm lengths, rather than stretching the forearm as the pick rises.
 function pose(time){
  const t = time-hit
  const lift = time < 175 ? 1-(1-clamp(time/175))**3 :
   t < 0 ? 1-((time-175)/(hit-175))**2 :
   t < 140 ? .105*Math.sin(t*Math.PI/140) : 0
  const wrist = [hand[0]-32*lift,hand[1]-61*lift]
  const d = length(shoulder,wrist)
  const angle = heading(shoulder,wrist)-Math.acos(Math.max(-1,Math.min(1,(upper**2+d**2-lower**2)/(2*d*upper))))
  const joint = [shoulder[0]+upper*Math.cos(angle),shoulder[1]+upper*Math.sin(angle)]
  const nod = 4.2*lift - (t>0 ? 4.7*Math.sin(clamp(t/215)*Math.PI)*Math.exp(-t/180) : 0)
  return {wrist,joint,angle:lift*19*radians,nod:nod*radians}
 }

 // Partition the supplied artwork at the cuff seams, neck and tool silhouette.
 const cuts = {
  head: 'M390 50H810V431L735 460L714 476Q667 509 602 511Q548 513 518 500Q475 485 446 451L428 426L390 389Z',
  body: 'M529 491L689 455L713 475Q777 512 780 659L781 780H517V669L512 636L512 609L514 565Z',
  upper: 'M637 563Q660 536 689 516Q708 502 719 523Q731 550 674 610L666 614Q670 585 637 563Z',
  lower: 'M570 594Q571 584 616 567Q641 554 654 570Q668 586 668 604Q670 616 608 644Q591 652 584 640Q570 624 570 594Z',
  tool: 'M342 486L369 488Q392 456 435 442L438 445Q404 484 399 506Q408 511 406 519L451 546Q478 522 502 550Q513 562 510 584L545 603Q552 592 570 596Q570 624 591 645L598 644L622 651Q628 665 610 675L575 655Q544 664 535 632L493 604Q473 626 444 604Q433 593 436 574L392 543Q388 548 380 546Q363 573 352 626Q337 584 349 528L338 519Z',
  chips: 'M224 548H326L331 593L300 598L270 633L224 635Z M372 574H419L462 630L456 659L427 647L405 617L371 609Z',
  coin: 'M157 847V654L260 651Q295 593 343 598L370 602L378 612L393 614Q425 642 433 685L474 688L552 779L549 841Z'
 }
 function rig(img){
  const paths = Object.fromEntries(Object.entries(cuts).map(([name,d])=>[name,new Path2D(d)]))
  return (ctx,time) => {
   const {joint,wrist,angle,nod} = pose(time)
   const t = time-hit
   function group(x,y,rotation,ox,oy,draw){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(rotation)
    ctx.translate(-ox,-oy)
    draw()
    ctx.restore()
   }
   function part(name){
    ctx.save()
    ctx.clip(paths[name])
    ctx.drawImage(img,0,0,1024,1024)
    ctx.restore()
   }
   function paint(shape,fill){
    ctx.fillStyle=fill
    ctx.fill(typeof shape==='string'?new Path2D(shape):shape)
   }
   function disc(x,y,r,fill){
    ctx.beginPath()
    ctx.arc(x,y,r,0,2*Math.PI)
    ctx.fillStyle=fill
    ctx.fill()
   }
   function light(x,y,r,colors){
    const glow=ctx.createRadialGradient(x,y,0,x,y,r)
    colors.forEach(([at,color])=>glow.addColorStop(at,color))
    return glow
   }
   ctx.clearRect(0,0,680,800)
   ctx.save()
   ctx.translate(-142,-46)
   // Loose ore vibrates on contact, while the ground stays still.
   const kick=t>0 ? Math.sin(t*.079)*Math.exp(-t/54)*5 : 0
   group(348+kick,746,kick*.002,348,746,()=>{
    part('coin')
    // The gold fragments on the original coin lift away at impact.
    ctx.save()
    ctx.globalAlpha=t<0 ? 1-smooth(time/90) : smooth(t/35)
    const expansion=t<0 ? 1 : .38+.62*smooth(t/90)+.16*Math.sin(Math.PI*clamp((t-90)/200))
    ctx.translate(352,619)
    ctx.scale(expansion,expansion)
    ctx.translate(-352,-619)
    part('chips')
    ctx.restore()
    paint('M343 601L361 602L355 625L349 625Z',light(354,620,23,[[0,'#fff8ad'],[1,'#f6b337']]))
   })
   part('body')
   // Continue the chest surface behind the raised glove.
   ctx.save()
   ctx.clip(paths.body)
   paint('M508 568L540 583L576 581L650 549L705 525Q723 554 706 583L668 624L625 649L622 673L606 679L508 624Z',
    light(561,584,120,[[0,'#d9edf7'],[.57,'#a2adb9'],[1,'#747e8c']]))
   disc(581,595,56,light(581,595,56,[[0,'#efffff'],[.6,'#99ffff'],[.78,'#69ebfb'],[.81,'#8db5d6'],[1,'#85bed900']]))
   ctx.restore()
   // Far arm connects the shoulder to the second grip, behind the handle.
   const fx=wrist[0]-88*Math.cos(angle)+49*Math.sin(angle)
   const fy=wrist[1]-88*Math.sin(angle)-49*Math.cos(angle)
   ctx.lineCap='round'
   ctx.lineWidth=56
   ctx.strokeStyle=light(fx-8,fy-26,99,[[0,'#f6fbff'],[.55,'#bbc3d0'],[1,'#627387']])
   ctx.beginPath()
   ctx.moveTo(533,518)
   ctx.lineTo(fx,fy)
   ctx.stroke()
   group(599,498,nod,599,498,()=>part('head'))
   disc(...shoulder,26,'#313744')
   disc(...joint,21,'#303a47')
   group(...shoulder,heading(shoulder,joint)-heading(shoulder,elbow),...shoulder,()=>part('upper'))
   group(...wrist,angle,...hand,()=>part('tool'))
   group(...joint,heading(joint,wrist)-heading(elbow,hand),...elbow,()=>part('lower'))
   if(t>=0)impact(ctx,t)
   ctx.restore()
  }
 }

 // Bright contact, glints and falling flecks all originate at the pick tip.
 function impact(ctx,t){
  ctx.save()
  ctx.translate(352,619)
  ctx.globalCompositeOperation='lighter'
  if(t<200){
   const f=1-t/200, radius=135-56*f
   const flare=ctx.createRadialGradient(0,0,0,0,0,radius)
   flare.addColorStop(0,'#fffadb')
   flare.addColorStop(.28,'#ffb016ab')
   flare.addColorStop(1,'#ff8e0000')
   ctx.globalAlpha=f*f
   ctx.fillStyle=flare
   ctx.fillRect(-radius,-radius,2*radius,2*radius)
   ctx.fillStyle='#fff9ce'
   ctx.rotate(.25+t*.002)
   for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/2)
    ctx.beginPath()
    ctx.moveTo(-10,0);ctx.lineTo(0,-(i%2?104:78)*f);ctx.lineTo(10,0)
    ctx.fill()
   }
   ctx.rotate(-.25-t*.002)
  }
  for(let i=0;i<15;i++){
   const p=clamp(t/(285+i%5*34))
   const a=(188+i*10.7)*radians, v=142+((i*43)%135)
   const dx=v*Math.cos(a), dy=v*Math.sin(a)-72
   ctx.save()
   ctx.translate(dx*p,dy*p+150*p*p)
   ctx.rotate(Math.atan2(dy+300*p,dx))
   ctx.globalAlpha=1-smooth((p-.38)/.62)
   ctx.fillStyle=i%3?'#ffbd33':'#fff5bb'
   const w=(i%3?16:32)*(1-p)+3
   ctx.beginPath()
   ctx.moveTo(-w,0);ctx.lineTo(0,-4);ctx.lineTo(6,0);ctx.lineTo(0,4)
   ctx.fill()
   ctx.restore()
  }
  ctx.restore()
 }

 let active
 function strike(node,elapsed=0){
  const img=node?.querySelector('img')
  if(!img?.naturalWidth||elapsed>=duration||!window.Path2D||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  canvas.width=680
  canvas.height=800
  canvas.setAttribute('aria-hidden','true')
  let draw
  try{draw=rig(img)}catch{return}
  active?.stop()
  let frame
  const start=performance.now()-elapsed
  function stop(){
   cancelAnimationFrame(frame)
   canvas.remove()
   img.style.removeProperty('opacity')
   active=null
  }
  function tick(now){
   const t=Math.max(0,now-start)
   if(!node.isConnected||t>=duration||matchMedia('(prefers-reduced-motion: reduce)').matches)return stop()
   try{
    draw(ctx,t)
    canvas.style.opacity=1-smooth((t-495)/180)
    img.style.opacity=smooth((t-495)/180)
    frame=requestAnimationFrame(tick)
   }catch{stop()}
  }
  active={stop,start}
  node.append(canvas)
  tick(start+elapsed)
  if(active)return hit
 }
 function carry(node){
  if(active)strike(node,performance.now()-active.start)
 }
 return {strike,carry}
})()

