/* Clear, beveled, inward edge refraction. Works directly on live DOM backdrops;
   does not capture the page or require WebGL. Offscreen panels release filters. */
export function installLiquidOptics() {
  if (!CSS.supports('backdrop-filter','url(#liquid-optics)') || !('IntersectionObserver' in window)) return
  const ns='http://www.w3.org/2000/svg'
  const make=(tag:string,attrs:Record<string,string|number>={})=>{
    const node=document.createElementNS(ns,tag)
    Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)))
    return node
  }
  const svg=make('svg',{class:'liquid-filter-defs','aria-hidden':'true'}),defs=make('defs')
  svg.append(defs); document.body.prepend(svg)
  const selector='.uc-nav,.uc-hero .uc-button,.uc-pill,.uc-report,.uc-category,.uc-steps article,.uc-stat-grid>div,.uc-faq details,.dashboard-shell .sidebar,.dashboard-shell .topbar,.dashboard-shell .post-card,.dashboard-shell .metric-card,.dashboard-shell .chart-card,.dashboard-shell .gov-card,.dashboard-shell .filters-panel,.dashboard-shell .context-panel,.dashboard-shell .gov-toolbar,.dashboard-shell .gov-access-card,.dashboard-shell .profile-header,.dashboard-shell .profile-tabs,.dashboard-shell .mobile-tabbar,.modal-surface,.chat-panel,.about-dialog'
  type Surface={visible:boolean,filter?:SVGElement,w?:number,h?:number,r?:number}
  const all=new Map<HTMLElement,Surface>()
  let next=0,frame=0
  const small=window.matchMedia('(max-width:767px)')
  const clamp=(x:number)=>Math.max(0,Math.min(1,x))
  function texture(w:number,h:number,r:number,depth:number) {
    const canvas=document.createElement('canvas'),density=Math.min(.65,420/w,220/h)
    canvas.width=Math.max(2,Math.round(w*density));canvas.height=Math.max(2,Math.round(h*density))
    const ctx=canvas.getContext('2d'); if(!ctx) return ''
    const img=ctx.createImageData(canvas.width,canvas.height), data=img.data
    for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
      const x=(i+.5)*w/canvas.width-w/2,y=(j+.5)*h/canvas.height-h/2
      const qx=Math.abs(x)-(w/2-r),qy=Math.abs(y)-(h/2-r)
      const vx=Math.max(qx,0),vy=Math.max(qy,0),len=Math.hypot(vx,vy)
      const dist=len+Math.min(Math.max(qx,qy),0)-r
      const edge=Math.pow(clamp(1-Math.max(-dist,0)/depth),2.5)
      const nx=(len>0?vx/len:qx>qy?1:0)*Math.sign(x),ny=(len>0?vy/len:qy>=qx?1:0)*Math.sign(y)
      const k=(j*canvas.width+i)*4
      data[k]=Math.round(128-127*nx*edge);data[k+1]=Math.round(128-127*ny*edge);data[k+2]=128;data[k+3]=255
    }
    ctx.putImageData(img,0,0);return canvas.toDataURL()
  }
  function release(el:HTMLElement,s:Surface){
    if(!s.filter)return
    s.filter.remove();s.filter=undefined
    el.removeAttribute('data-liquid-active');el.style.removeProperty('--liquid-optics')
  }
  function apply(el:HTMLElement,s:Surface){
    const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight)
    if(w<5||h<5)return
    const raw=getComputedStyle(el).borderTopLeftRadius
    const r=Math.min(parseFloat(raw)||0,w/2,h/2)
    if(s.filter&&s.w===w&&s.h===h&&s.r===r)return
    release(el,s)
    const size=Math.min(w,h),depth=Math.min(18,Math.max(6,size*.18)),shift=Math.min(small.matches?6:12,Math.max(3,size*.13))
    const url=texture(w,h,r,depth);if(!url)return
    const id='liquid-optic-'+next++
    const filter=make('filter',{id,filterUnits:'objectBoundingBox',primitiveUnits:'userSpaceOnUse',x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'})
    const image=make('feImage',{href:url,x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'glass-map'})
    const bend=make('feDisplacementMap',{in:'SourceGraphic',in2:'glass-map',xChannelSelector:'R',yChannelSelector:'G',scale:shift*2})
    filter.append(image,bend);defs.append(filter)
    s.filter=filter;s.w=w;s.h=h;s.r=r
    el.style.setProperty('--liquid-optics','url(#'+id+') saturate(112%)'+(el.matches('.uc-nav,.topbar,.mobile-tabbar')?' blur(1px)':''))
    el.setAttribute('data-liquid-active','')
  }
  const priority=(el:HTMLElement)=>el.matches('.uc-nav,.topbar,.mobile-tabbar,.sidebar,.modal-surface,.chat-panel,.about-dialog')?0:1
  function refresh(){
    frame=0
    const visible=[...all].filter(([el,s])=>s.visible&&el.getClientRects().length>0).sort((a,b)=>priority(a[0])-priority(b[0]))
    const selected=new Set(visible.slice(0,small.matches?5:12).map(([el])=>el))
    all.forEach((s,el)=>{if(selected.has(el))apply(el,s);else release(el,s)})
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(refresh)}
  const io=new IntersectionObserver(entries=>{entries.forEach(entry=>{const s=all.get(entry.target as HTMLElement);if(s)s.visible=entry.isIntersecting});schedule()})
  const ro=new ResizeObserver(schedule)
  function scan(){
    all.forEach((s,el)=>{if(!el.isConnected){release(el,s);io.unobserve(el);ro.unobserve(el);all.delete(el)}})
    document.querySelectorAll<HTMLElement>(selector).forEach(el=>{
      if(all.has(el))return
      all.set(el,{visible:false});io.observe(el);ro.observe(el)
    })
    schedule()
  }
  const observer=new MutationObserver(scan)
  observer.observe(document.getElementById('root')!,{childList:true,subtree:true})
  small.addEventListener('change',schedule)
  scan()
}
