/**
 * Optical glass for real DOM surfaces.
 * WebGL 2 (or 1) generates an inward-refraction field and an independent
 * specular rim from a rounded-rectangle SDF. The browser compositor applies
 * the resulting SVG displacement to the ACTUAL backdrop, including moving DOM.
 * No screen capture, per-frame pixel copying, transparent overlay canvas, or
 * replacement of interactive HTML. Charles Liquid Glass crystal-inspired
 * bevel falloff; MIT attribution is retained in LICENSE-charles.txt.
 */
const vertex = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){vUv=aPos*.5+.5;gl_Position=vec4(aPos,0.,1.);}`
const fragment = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uRadius,uDepth,uMode,uGloss;
in vec2 vUv;out vec4 outColor;
float box(vec2 p,vec2 b,float r){
  vec2 q=abs(p)-b+vec2(r);
  return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y)*uSize-uSize*.5;
  float d=box(p,uSize*.5,uRadius),e=max(-d,0.);
  vec2 n=normalize(vec2(box(p+vec2(.5,0.),uSize*.5,uRadius)-box(p-vec2(.5,0.),uSize*.5,uRadius),box(p+vec2(0.,.5),uSize*.5,uRadius)-box(p-vec2(0.,.5),uSize*.5,uRadius))+vec2(.00001));
  float t=clamp(1.-e/uDepth,0.,1.);
  float bend=(t*t*(3.-2.*t));
  if(uMode<.5){
    // R/G are the signed displacement. B is a mask for the crisp optical rim.
    outColor=vec4(vec2(.5)-n*bend*.498,smoothstep(.45,.86,t),1.);
    return;
  }
  float top=dot(n,normalize(vec2(-.38,-.92)));
  float rim=exp(-pow(abs(e-.85)/.8,2.))*(.28+.54*max(top,0.));
  float lip=exp(-pow(abs(e-2.8)/1.15,2.))*(.04+.19*max(-top,0.));
  float shade=exp(-pow(abs(e-5.6)/2.25,2.))*(.075+.06*max(-top,0.));
  float glint=exp(-pow(abs(e-1.7)/1.25,2.))*.12*max(top,0.);
  float a=clamp(rim+lip+shade+glint,0.,.9)*(1.-smoothstep(-.2,.7,d));
  vec3 c=mix(vec3(.12,.31,.21),vec3(1.,1.,.97),clamp((rim+lip+glint)/max(.001,rim+lip+shade+glint),0.,1.));
  outColor=vec4(c,a*uGloss);
}`

type Maps={displacement:string,rim:string}
type Geometry={w:number,h:number,r:number,depth:number,gloss:number}
function buildGenerator():{renderer:string,generate:(g:Geometry)=>Maps}|null{
  const canvas=document.createElement('canvas')
  const attrs:WebGLContextAttributes={alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'}
  let gl:WebGLRenderingContext|WebGL2RenderingContext|null=canvas.getContext('webgl2',attrs)
  const modern=!!gl
  if(!gl)gl=canvas.getContext('webgl',attrs)
  if(!gl)return null
  const gpu=gl
  try{
    const compile=(kind:number,src:string)=>{
      const shader=gpu.createShader(kind)!
      const source=modern?src:src.replace('#version 300 es\n','').replace('in vec2 aPos;','attribute vec2 aPos;').replace('out vec2 vUv;','varying vec2 vUv;').replace('in vec2 vUv;out vec4 outColor;','varying vec2 vUv;').replace(/outColor/g,'gl_FragColor')
      gpu.shaderSource(shader,source);gpu.compileShader(shader)
      if(!gpu.getShaderParameter(shader,gpu.COMPILE_STATUS))throw new Error(gpu.getShaderInfoLog(shader)||'Glass shader compilation failed')
      return shader
    }
    const program=gpu.createProgram()!
    gpu.attachShader(program,compile(gpu.VERTEX_SHADER,vertex));gpu.attachShader(program,compile(gpu.FRAGMENT_SHADER,fragment))
    gpu.linkProgram(program)
    if(!gpu.getProgramParameter(program,gpu.LINK_STATUS))throw new Error(gpu.getProgramInfoLog(program)||'Glass shader link failed')
    gpu.useProgram(program)
    const buffer=gpu.createBuffer();gpu.bindBuffer(gpu.ARRAY_BUFFER,buffer)
    gpu.bufferData(gpu.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gpu.STATIC_DRAW)
    const pos=gpu.getAttribLocation(program,'aPos')
    gpu.enableVertexAttribArray(pos);gpu.vertexAttribPointer(pos,2,gpu.FLOAT,false,0,0)
    const size=gpu.getUniformLocation(program,'uSize'),radius=gpu.getUniformLocation(program,'uRadius'),depth=gpu.getUniformLocation(program,'uDepth'),mode=gpu.getUniformLocation(program,'uMode'),gloss=gpu.getUniformLocation(program,'uGloss')
    return {renderer:modern?'webgl2':'webgl1',generate(g){
      if(gpu.isContextLost())throw new Error('Glass rendering context lost')
      const density=Math.min(1,760/g.w,380/g.h)
      canvas.width=Math.max(2,Math.round(g.w*density));canvas.height=Math.max(2,Math.round(g.h*density))
      gpu.viewport(0,0,canvas.width,canvas.height)
      gpu.uniform2f(size,g.w,g.h);gpu.uniform1f(radius,g.r);gpu.uniform1f(depth,g.depth);gpu.uniform1f(gloss,g.gloss)
      const render=(m:number)=>{
        gpu.uniform1f(mode,m);gpu.drawArrays(gpu.TRIANGLE_STRIP,0,4)
        return canvas.toDataURL('image/png')
      }
      return {displacement:render(0),rim:render(1)}
    }}
  }catch(error){console.warn('Glass shader fallback:',error);return null}
}

// Matching CPU-generated displacement field for environments with no GL.
function cpuMaps(g:Geometry):Maps{
  const c=document.createElement('canvas'),density=Math.min(1,620/g.w,300/g.h)
  c.width=Math.max(2,Math.round(g.w*density));c.height=Math.max(2,Math.round(g.h*density))
  const ctx=c.getContext('2d')!
  const image=ctx.createImageData(c.width,c.height),rim=ctx.createImageData(c.width,c.height)
  const clamp=(v:number)=>Math.max(0,Math.min(1,v))
  const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
  const gauss=(x:number)=>Math.exp(-x*x)
  for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
    const x=(i+.5)*g.w/c.width-g.w/2,y=(j+.5)*g.h/c.height-g.h/2
    const qx=Math.abs(x)-g.w/2+g.r,qy=Math.abs(y)-g.h/2+g.r
    const vx=Math.max(0,qx),vy=Math.max(0,qy),len=Math.hypot(vx,vy)
    const d=len+Math.min(Math.max(qx,qy),0)-g.r,e=Math.max(-d,0)
    const nx=(len?vx/len:qx>qy?1:0)*Math.sign(x),ny=(len?vy/len:qy>=qx?1:0)*Math.sign(y)
    const t=clamp(1-e/g.depth),bend=t*t*(3-2*t),k=(j*c.width+i)*4
    image.data[k]=Math.round(127.5-127*nx*bend);image.data[k+1]=Math.round(127.5-127*ny*bend)
    image.data[k+2]=Math.round(255*smooth(.45,.86,t));image.data[k+3]=255
    const top=nx*(-.382)+ny*(-.924)
    const hi=gauss((e-.85)/.8)*(.28+.54*Math.max(top,0))+gauss((e-2.8)/1.15)*(.04+.19*Math.max(-top,0))+gauss((e-1.7)/1.25)*.12*Math.max(top,0)
    const shade=gauss((e-5.6)/2.25)*(.075+.06*Math.max(-top,0)),a=hi+shade,m=clamp(hi/Math.max(.001,a))
    rim.data[k]=Math.round(31+224*m);rim.data[k+1]=Math.round(79+176*m);rim.data[k+2]=Math.round(54+193*m);rim.data[k+3]=Math.round(255*Math.min(.9,a)*g.gloss*(1-smooth(-.2,.7,d)))
  }
  ctx.putImageData(image,0,0);const displacement=c.toDataURL('image/png')
  ctx.putImageData(rim,0,0);return {displacement,rim:c.toDataURL('image/png')}
}

export function installWebGLMaterial(){
  const root=document.getElementById('root')!
  const mode=new URLSearchParams(location.search).get('renderer')
  let generator=mode==='cpu'?null:buildGenerator()
  const canDisplace=CSS.supports('backdrop-filter','url(#glass-probe)')
  const svgNS='http://www.w3.org/2000/svg'
  const make=(tag:string,attributes:Record<string,string|number>={})=>{
    const el=document.createElementNS(svgNS,tag)
    Object.entries(attributes).forEach(([k,v])=>el.setAttribute(k,String(v)))
    return el
  }
  const svg=make('svg',{class:'liquid-filter-defs','aria-hidden':'true',width:0,height:0}),defs=make('defs')
  svg.append(defs);document.body.prepend(svg)
  document.documentElement.dataset.glassRenderer=generator?.renderer||'cpu'
  document.documentElement.dataset.glassBackdrop=canDisplace?'live-svg':'css'
  const selector='.uc-nav,.uc-hero .uc-button,.uc-pill,.uc-report,.uc-category,.uc-steps article,.uc-stat-grid>div,.uc-faq details,.uc-tabs,.uc-center-actions .uc-button,.uc-footer-cta .uc-button,.dashboard-shell .sidebar,.dashboard-shell .topbar,.dashboard-shell .post-card,.dashboard-shell .metric-card,.dashboard-shell .chart-card,.dashboard-shell .gov-card,.dashboard-shell .filters-panel,.dashboard-shell .context-panel,.dashboard-shell .gov-toolbar,.dashboard-shell .gov-access-card,.dashboard-shell .profile-header,.dashboard-shell .profile-tabs,.dashboard-shell .mobile-tabbar,.dashboard-shell .feed-toolbar,.dashboard-shell .map-legend,.dashboard-shell .map-empty,.dashboard-shell .empty-state,.dashboard-shell .suggestion-card,.modal-surface,.chat-panel,.about-dialog,.chat-toggle'
  type SurfaceRecord={visible:boolean,key?:string,filter?:SVGElement}
  const records=new Map<HTMLElement,SurfaceRecord>(),cache=new Map<string,Maps>()
  const small=matchMedia('(max-width:767px)')
  let sequence=0,queued=false
  function clear(el:HTMLElement,r:SurfaceRecord){
    r.filter?.remove();r.filter=undefined;r.key=undefined
    el.removeAttribute('data-optical-glass');el.removeAttribute('data-live-refraction')
    el.style.removeProperty('--glass-rim-texture');el.style.removeProperty('--glass-live-filter')
  }
  function maps(g:Geometry,key:string){
    const prior=cache.get(key);if(prior)return prior
    let result:Maps
    try{result=generator?generator.generate(g):cpuMaps(g)}catch(error){
      console.warn('Glass GPU recovery:',error);generator=null
      document.documentElement.dataset.glassRenderer='cpu';result=cpuMaps(g)
    }
    if(cache.size>=48)cache.delete(cache.keys().next().value!)
    cache.set(key,result);return result
  }
  function apply(el:HTMLElement,r:SurfaceRecord){
    const w=el.offsetWidth,h=el.offsetHeight;if(w<4||h<4)return
    const radius=Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,w/2,h/2)
    const short=Math.min(w,h),depth=Math.min(34,Math.max(10,short*.36))
    const nav=el.matches('.uc-nav,.topbar,.mobile-tabbar,.sidebar,.modal-surface,.chat-panel,.about-dialog')
    // Keep maximum slope below 1 so the image never folds back into a duplicate.
    const shift=depth*(small.matches?.44:.50)
    const gloss=el.matches(".uc-nav,.uc-hero .uc-button,.uc-pill,.chat-toggle")?.19:nav?.10:.055
    const geometry={w,h,r:radius,depth,gloss}
    const mapKey=[w,h,radius,depth,gloss].join(':')
    const key=mapKey+':'+nav+':'+shift
    if(r.key===key)return
    clear(el,r)
    const texture=maps(geometry,mapKey)
    el.style.setProperty('--glass-rim-texture','url("'+texture.rim+'")')
    el.setAttribute('data-optical-glass','')
    if(canDisplace){
      const id='optical-glass-'+sequence++
      const f=make('filter',{id,filterUnits:'objectBoundingBox',primitiveUnits:'userSpaceOnUse',x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'})
      const map=make('feImage',{href:texture.displacement,x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'glass-field'})
      // Both channels use the actual DOM backdrop supplied by the browser.
      const warp=make('feDisplacementMap',{in:'SourceGraphic',in2:'glass-field',scale:shift*2,xChannelSelector:'R',yChannelSelector:'G',result:'bent'})
      f.append(map,warp)
      if(nav){
        // Keep the optical bevel sharp while gently softening underlying text
        // in the centre, preventing duplicate navigation labels on scroll.
        const edgeMask=make('feColorMatrix',{in:'glass-field',type:'matrix',values:'0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0',result:'bevel-mask'})
        const soft=make('feGaussianBlur',{in:'bent',stdDeviation:6.5,result:'soft-centre'})
        const edge=make('feComposite',{in:'bent',in2:'bevel-mask',operator:'in',result:'sharp-rim'})
        const centre=make('feComposite',{in:'soft-centre',in2:'bevel-mask',operator:'out',result:'centre'})
        const combine=make('feComposite',{in:'sharp-rim',in2:'centre',operator:'arithmetic',k1:0,k2:1,k3:1,k4:0})
        f.append(edgeMask,soft,edge,centre,combine)
      }
      defs.append(f);r.filter=f
      el.style.setProperty('--glass-live-filter','url(#'+id+') saturate(118%)')
      el.setAttribute('data-live-refraction','')
    }
    r.key=key
  }
  function priority(el:HTMLElement){return el.matches('.uc-nav,.topbar,.mobile-tabbar,.sidebar,.modal-surface,.chat-panel,.about-dialog')?0:1}
  function refresh(){
    queued=false
    const visible=[...records].filter(([el,r])=>r.visible&&el.getClientRects().length).sort((a,b)=>priority(a[0])-priority(b[0]))
    const target=new Set(visible.slice(0,small.matches?7:14).map(([el])=>el))
    records.forEach((r,el)=>{
      if(target.has(el)){try{apply(el,r)}catch(error){clear(el,r);console.warn('Glass surface fallback:',error)}}
      else if(r.key)clear(el,r)
    })
  }
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(refresh)}}
  const io=new IntersectionObserver(entries=>{entries.forEach(e=>{const r=records.get(e.target as HTMLElement);if(r)r.visible=e.isIntersecting});schedule()})
  const ro=new ResizeObserver(schedule)
  function scan(){
    records.forEach((r,el)=>{if(!el.isConnected){clear(el,r);io.unobserve(el);ro.unobserve(el);records.delete(el)}})
    root.querySelectorAll<HTMLElement>(selector).forEach(el=>{
      if(records.has(el))return
      records.set(el,{visible:false});io.observe(el);ro.observe(el)
    })
    schedule()
  }
  new MutationObserver(scan).observe(root,{childList:true,subtree:true})
  small.addEventListener('change',schedule);scan()
}
