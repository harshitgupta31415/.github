import {poses, matrix, sizes} from './forms.mjs'

export function mount(scene, env=window) {
  const document=env.document
  const viewer=document.querySelector('.viewer')
  const groups=Array.from(document.querySelectorAll('.collection[data-group]'))
  const filters=Array.from(document.querySelectorAll('button[data-filter]'))
  const link=document.querySelector('#area-link')
  const toggle=document.querySelector('#motion')
  const media=env.matchMedia('(prefers-reduced-motion: reduce)')
  const {canvas}=scene
  if(groups.length!==poses.length)throw Error('Expected a form for every category')
  let current=Math.max(0,groups.findIndex(g=>g.dataset.group===new URL(env.location.href).searchParams.get('area')))
  let paused=media.matches, onscreen=true, lost=false
  let request=0, then=0, time=0, drag=null
  let pitch=0,yaw=0,hoverX=0,hoverY=0,x=0,y=0

  function draw(){
    if(lost)return
    const [a,b,c]=poses[current]
    const rot=matrix(a+pitch+.29*Math.sin(time*.52)+y,
      b+yaw+.36*Math.sin(time*.36)+x, c+time*.095)
    scene.render(current,rot,sizes[current])
  }
  function frame(now){
    if(!then)then=now
    if(now-then>=scene.interval-1){
      const dt=Math.min(.08,(now-then)/1000)
      then=now
      if(!drag)time+=dt
      const k=1-Math.exp(-6*dt)
      x+=(hoverX-x)*k
      y+=(hoverY-y)*k
      draw()
    }
    request=env.requestAnimationFrame(frame)
  }
  function playback(){
    env.cancelAnimationFrame(request)
    then=0
    const label=paused?'Play motion':'Pause motion'
    toggle.title=label
    toggle.setAttribute('aria-label',label)
    viewer.classList.toggle('paused',paused)
    viewer.classList.toggle('stopped',!onscreen||lost||document.hidden)
    if(!paused&&onscreen&&!lost&&!document.hidden)request=env.requestAnimationFrame(frame)
  }
  function show(index){
    current=(index+groups.length)%groups.length
    pitch=yaw=x=y=hoverX=hoverY=time=0
    const group=groups[current]
    const name=group.querySelector('h3').textContent
    link.href='?area='+group.dataset.group+'#projects'
    document.getElementById('area-name').textContent=name
    document.getElementById('position').textContent=String(current+1).padStart(2,'0')+' / '+String(groups.length).padStart(2,'0')
    canvas.setAttribute('aria-label','Rotate the 3D form for '+name)
    draw()
    if(viewer.classList.contains('ready') && !paused && !media.matches && canvas.animate){
      canvas.getAnimations().forEach(animation=>animation.cancel())
      canvas.animate([{opacity:.5,transform:'scale(.91)'},{opacity:1,transform:'scale(1)'}],
        {duration:350,easing:'cubic-bezier(.2,.75,.2,1)'})
    }
  }
  function reset(){
    time=pitch=yaw=hoverX=hoverY=x=y=0
    draw()
  }
  toggle.onclick=()=>{
    paused=!paused
    if(paused)canvas.getAnimations?.().forEach(a=>a.finish())
    playback()
  }
  document.getElementById('prev-form').onclick=()=>show(current-1)
  document.getElementById('next-form').onclick=()=>show(current+1)
  // The href also works as a deep link. Keep the existing search and
  // category controls in charge of filtering on ordinary same-page clicks.
  link.addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    const filter=filters.find(b=>b.dataset.filter===groups[current].dataset.group)
    if(!filter||document.querySelector('.categories').hidden)return
    event.preventDefault()
    document.getElementById('search').value=''
    filter.click()
    env.location.hash='projects'
    filter.focus({preventScroll:true})
    document.getElementById('projects').scrollIntoView()
  })
  for(const filter of filters){
    filter.addEventListener('click',()=>{
      const index=groups.findIndex(g=>g.dataset.group===filter.dataset.filter)
      if(index>=0&&index!==current)show(index)
    })
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,pitch,yaw}
    canvas.classList.add('dragging')
  })
  canvas.addEventListener('pointermove',e=>{
    if(!e.isPrimary)return
    const bounds=canvas.getBoundingClientRect()
    if(drag){
      yaw=drag.yaw+5*(e.clientX-drag.startX)/bounds.width
      pitch=drag.pitch+5*(e.clientY-drag.startY)/bounds.height
      if(paused)draw()
    } else if(e.pointerType==='mouse'&&!paused){
      hoverX=.7*((e.clientX-bounds.left)/bounds.width-.5)
      hoverY=.6*((e.clientY-bounds.top)/bounds.height-.5)
    }
  })
  canvas.addEventListener('pointerleave',()=>{hoverX=hoverY=0})
  canvas.addEventListener('lostpointercapture',e=>{
    if(drag?.id===e.pointerId){
      drag=null
      canvas.classList.remove('dragging')
    }
  })
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    switch(e.key){
      case 'ArrowLeft':yaw-=.23;break
      case 'ArrowRight':yaw+=.23;break
      case 'ArrowUp':pitch-=.23;break
      case 'ArrowDown':pitch+=.23;break
      case 'Home':reset();break
      case ' ':toggle.click();break
      default:return
    }
    e.preventDefault()
    draw()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    viewer.classList.remove('ready')
    playback()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    scene.restore()
    lost=false
    draw()
    viewer.classList.add('ready')
    playback()
  })
  media.addEventListener('change',()=>{
    paused=media.matches
    if(paused){
      canvas.getAnimations?.().forEach(a=>a.finish())
      reset()
    }
    playback()
  })
  document.addEventListener('visibilitychange',playback)
  if(env.IntersectionObserver){
    new env.IntersectionObserver(([entry])=>{
      onscreen=entry.isIntersecting
      playback()
    }).observe(canvas)
  }
  function resize(){
    scene.resize()
    draw()
  }
  if(env.ResizeObserver)new env.ResizeObserver(resize).observe(canvas)
  else env.addEventListener('resize',resize)
  show(current)
  viewer.classList.add('ready')
  canvas.tabIndex=0
  playback()
}
