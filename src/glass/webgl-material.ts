/**
 * Shared viewport-scene renderer. The clear crystal bevel is adapted from
 * Charles Liquid Glass (MIT, Charles Liu; see LICENSE-charles.txt).
 * A single WebGL 2 context produces each real panel's material. DOM content
 * is not rasterized: live text, charts, controls, accessibility remain intact.
 * The source texture is the actual site background plus the live hero canvas.
 */
const vertex = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){vUv=aPos*.5+.5;gl_Position=vec4(aPos,0.,1.);}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uViewport,uOrigin,uSize,uPointer;
uniform float uRadius,uDark,uOverlay,uTint,uTime;
in vec2 vUv; out vec4 outColor;
float rounded(vec2 p,vec2 b,float r){
  vec2 q=abs(p)-b+vec2(r);
  return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}
vec3 scene(vec2 p){return texture(uScene,clamp(p/uViewport,vec2(.001),vec2(.999))).rgb;}
void main(){
  vec2 pixel=vec2(vUv.x,1.-vUv.y)*uSize;
  vec2 p=pixel-uSize*.5;
  float radius=min(uRadius,min(uSize.x,uSize.y)*.5);
  float sd=rounded(p,uSize*.5,radius);
  float edge=max(0.,-sd);
  float bevel=clamp(min(uSize.x,uSize.y)*.19,8.,26.);
  float t=clamp(1.-edge/bevel,0.,1.);
  // Crystal's 3.53 exponent gives sharp, inward refraction at the bevel.
  vec2 n=normalize(vec2(rounded(p+vec2(.6,0.),uSize*.5,radius)-rounded(p-vec2(.6,0.),uSize*.5,radius),rounded(p+vec2(0.,.6),uSize*.5,radius)-rounded(p-vec2(0.,.6),uSize*.5,radius))+vec2(.00001));
  float k=clamp(min(uSize.x,uSize.y)*.29,9.,35.)*pow(t,3.53);
  vec2 q=uOrigin+pixel;
  vec3 col=vec3(scene(q-n*k*1.009).r,scene(q-n*k).g,scene(q-n*k*.991).b);
  vec3 tint=mix(vec3(.945,.98,.91),vec3(.07,.22,.15),uDark);
  col=mix(col,tint,uTint);
  // Smooth, directional specular highlight and a second, inner lip.
  float face=dot(n,normalize(vec2(-.42,-.91)));
  float facing=.42+.58*max(face,0.);
  float light=pow(t,1.65)*(.075+.17*max(face,0.));
  float rim=exp(-pow((edge-.7)/.85,2.))*(.36+.49*facing);
  float lip=exp(-pow((edge-2.75)/1.3,2.))*(.06+.12*max(-face,0.));
  float darkline=exp(-pow((edge-7.)/3.7,2.))*.12;
  float glint=exp(-length((q-uPointer)/vec2(260.,180.)))*pow(t,2.)*.16;
  col=mix(col,vec3(1.,1.,.96),clamp(light+rim+lip+glint,0.,.91));
  col=mix(col,vec3(.08,.25,.15),darkline*(1.-uDark*.55));
  float alpha=(1.-smoothstep(-.35,.55,sd))*mix(uOverlay,1.,pow(t,1.8)*.63);
  outColor=vec4(col,alpha);
}`

function makeCanvas(className:string) {
  const c=document.createElement('canvas')
  c.className=className;c.setAttribute('aria-hidden','true');return c
}
export function installWebGLMaterial() {
  const glCanvas=makeCanvas('webgl-render-buffer')
  const gl=glCanvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'})
  if(!gl){document.documentElement.dataset.glassRenderer='fallback';return}
  const compile=(kind:number,source:string)=>{
    const shader=gl.createShader(kind)!
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)||'Shader error')
    return shader
  }
  let program:WebGLProgram
  try{
    program=gl.createProgram()!
    gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment))
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Link failed')
  }catch(e){console.warn('Liquid glass WebGL2 fallback:',e);document.documentElement.dataset.glassRenderer='fallback';return}
  glCanvas.width=1000;glCanvas.height=800
  gl.useProgram(program)
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
  const pos=gl.getAttribLocation(program,'aPos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  const uni=(n:string)=>gl.getUniformLocation(program,n)
  const u={scene:uni('uScene'),viewport:uni('uViewport'),origin:uni('uOrigin'),size:uni('uSize'),pointer:uni('uPointer'),radius:uni('uRadius'),dark:uni('uDark'),overlay:uni('uOverlay'),tint:uni('uTint'),time:uni('uTime')}
  gl.uniform1i(u.scene,0)
  const backdrop=makeCanvas('webgl-scene-background'),source=makeCanvas('webgl-scene-source')
  const bg=backdrop.getContext('2d'),ctx=source.getContext('2d')
  if(!bg||!ctx)return
  document.body.prepend(backdrop)
  document.documentElement.dataset.glassRenderer='webgl2'
  const surfaces=new Map<HTMLElement,{canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,visible:boolean}>()
  const selector='.uc-nav,.uc-hero .uc-button,.uc-pill,.uc-report,.uc-category,.uc-steps article,.uc-stat-grid>div,.uc-faq details,.uc-tabs,.uc-center-actions .uc-button,.uc-footer-cta .uc-button,.dashboard-shell .sidebar,.dashboard-shell .topbar,.dashboard-shell .post-card,.dashboard-shell .metric-card,.dashboard-shell .chart-card,.dashboard-shell .gov-card,.dashboard-shell .filters-panel,.dashboard-shell .context-panel,.dashboard-shell .gov-toolbar,.dashboard-shell .gov-access-card,.dashboard-shell .profile-header,.dashboard-shell .profile-tabs,.dashboard-shell .mobile-tabbar,.dashboard-shell .feed-toolbar,.dashboard-shell .map-legend,.dashboard-shell .empty-state,.modal-surface,.chat-panel,.about-dialog,.chat-toggle'
  const still=matchMedia('(prefers-reduced-motion:reduce)'),mobile=matchMedia('(max-width:767px)')
  let vw=1,vh=1,ratio=1,raf=0,dirty=true,active=true,heroVisible=false,last=0
  let pointer=[-1000,-1000]
  function paintBackground(){
    bg!.setTransform(ratio,0,0,ratio,0,0)
    bg!.fillStyle='#dfe9db';bg!.fillRect(0,0,vw,vh)
    const glow=(x:number,y:number,r:number,a:string,b:string)=>{
      const g=bg!.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);bg!.fillStyle=g;bg!.fillRect(0,0,vw,vh)
    }
    glow(vw*.08,vh*.12,vw*.67,'#9cbaa3','#9cbaa300')
    glow(vw*.96,vh*.42,vw*.72,'#a3c1b4','#a3c1b400')
    glow(vw*.48,vh*.96,vw*.64,'#e7edc8','#e7edc800')
    // Low-contrast curving contour lines in the real backdrop reveal physical bending.
    bg!.lineWidth=1.15
    for(let i=-4;i<15;i++){
      bg!.strokeStyle=i%3===0?'#eef7e789':'#436e4c13'
      bg!.beginPath()
      bg!.moveTo(-20,vh*.15+i*38)
      bg!.bezierCurveTo(vw*.2,vh*.16+i*51,vw*.67,vh*.77+i*28,vw+20,vh*.27+i*44)
      bg!.stroke()
    }
  }
  function resize(){
    vw=window.innerWidth;vh=window.innerHeight;ratio=Math.min(1,1100/vw,850/vh)
    backdrop.width=source.width=Math.max(1,Math.round(vw*ratio));backdrop.height=source.height=Math.max(1,Math.round(vh*ratio))
    paintBackground();dirty=true;schedule()
  }
  function paintScene(){
    ctx!.setTransform(ratio,0,0,ratio,0,0)
    ctx!.drawImage(backdrop,0,0,vw,vh)
    const hero=document.querySelector<HTMLElement>('.uc-hero')
    heroVisible=false
    if(hero){
      const r=hero.getBoundingClientRect()
      if(r.bottom>0&&r.top<vh){
        heroVisible=true
        const linear=ctx!.createLinearGradient(0,r.top,0,r.bottom)
        linear.addColorStop(0,'#122d23');linear.addColorStop(.44,'#19382a');linear.addColorStop(.77,'#52775a');linear.addColorStop(1,'#c9d9c0')
        ctx!.fillStyle=linear;ctx!.fillRect(r.x,r.y,r.width,r.height)
        const rad=ctx!.createRadialGradient(r.x+r.width*.5,r.bottom,0,r.x+r.width*.5,r.bottom,r.height*.65)
        rad.addColorStop(0,'#dce8d8');rad.addColorStop(.45,'#a1b89caa');rad.addColorStop(1,'#a1b89c00')
        ctx!.fillStyle=rad;ctx!.fillRect(r.x,r.y,r.width,r.height)
        const live=hero.querySelector<HTMLCanvasElement>('.uc-field canvas')
        if(live){const a=live.getBoundingClientRect();ctx!.drawImage(live,a.x,a.y,a.width,a.height)}
      }
    }
    gl!.activeTexture(gl!.TEXTURE0);gl!.bindTexture(gl!.TEXTURE_2D,tex)
    gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.RGBA,gl!.RGBA,gl!.UNSIGNED_BYTE,source)
    gl!.uniform2f(u.viewport,vw,vh);gl!.uniform2f(u.pointer,pointer[0],pointer[1])
  }
  function configure(el:HTMLElement,s:{canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,visible:boolean}){
    if(!s.canvas.isConnected)el.prepend(s.canvas)
    if(!el.hasAttribute('data-webgl-glass')){
      if(getComputedStyle(el).position==='static')el.classList.add('webgl-positioned')
      el.setAttribute('data-webgl-glass','')
    }
  }
  function drawSurface(el:HTMLElement,s:{canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,visible:boolean}){
    const r=el.getBoundingClientRect();if(r.width<3||r.height<3)return
    configure(el,s)
    const scale=Math.min(mobile.matches?.85:1.15,1000/r.width,800/r.height)
    const w=Math.max(2,Math.ceil(r.width*scale)),h=Math.max(2,Math.ceil(r.height*scale))
    if(s.canvas.width!==w||s.canvas.height!==h){s.canvas.width=w;s.canvas.height=h}
    const dark=el.matches('.uc-nav:not(.uc-nav-light),.uc-pill,.uc-button.ghost,.uc-button.dark,.chat-toggle')
    const overlay=el.matches('.uc-nav,.topbar,.mobile-tabbar,.sidebar,.chat-panel,.modal-surface,.about-dialog')?.66:.94
    const tint=dark?.37:el.matches('.uc-button,.uc-tabs')?.38:el.matches('.modal-surface,.chat-panel,.about-dialog')?.81:.61
    gl!.viewport(0,0,w,h);gl!.uniform2f(u.origin,r.left,r.top);gl!.uniform2f(u.size,r.width,r.height)
    gl!.uniform1f(u.radius,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0)
    gl!.uniform1f(u.dark,dark?1:0);gl!.uniform1f(u.overlay,overlay);gl!.uniform1f(u.tint,tint)
    gl!.drawArrays(gl!.TRIANGLE_STRIP,0,4)
    s.ctx.clearRect(0,0,w,h);s.ctx.drawImage(glCanvas,0,glCanvas.height-h,w,h,0,0,w,h)
  }
  const rank=(el:HTMLElement)=>el.matches('.uc-nav,.topbar,.sidebar,.mobile-tabbar,.modal-surface,.chat-panel,.about-dialog')?0:1
  function render(time:number){
    raf=0;if(!active||document.hidden)return
    const animated=!!document.querySelector('.uc-hero')&&!still.matches
    if(time-last<(mobile.matches?75:32)){if(animated||dirty)schedule();return}
    if(dirty||animated&&heroVisible){
      last=time;dirty=false;paintScene()
      const visible=[...surfaces].filter(([el,s])=>s.visible&&el.getClientRects().length).sort((a,b)=>rank(a[0])-rank(b[0]))
      const chosen=new Set(visible.slice(0,mobile.matches?7:15).map(([el])=>el))
      surfaces.forEach((s,el)=>{
        if(chosen.has(el))drawSurface(el,s)
        else{el.removeAttribute('data-webgl-glass');s.canvas.remove()}
      })
    }
    if(animated&&heroVisible)schedule()
  }
  function schedule(){if(!raf&&active)raf=requestAnimationFrame(render)}
  const io=new IntersectionObserver(entries=>{entries.forEach(e=>{const s=surfaces.get(e.target as HTMLElement);if(s)s.visible=e.isIntersecting});dirty=true;schedule()})
  const ro=new ResizeObserver(()=>{dirty=true;schedule()})
  function scan(){
    surfaces.forEach((s,el)=>{if(!el.isConnected){io.unobserve(el);ro.unobserve(el);s.canvas.remove();surfaces.delete(el)}})
    document.querySelectorAll<HTMLElement>(selector).forEach(el=>{
      if(surfaces.has(el))return
      const c=makeCanvas('webgl-material-pane'),context=c.getContext('2d')
      if(!context)return
      surfaces.set(el,{canvas:c,ctx:context,visible:false});io.observe(el);ro.observe(el)
    })
    dirty=true;schedule()
  }
  const obs=new MutationObserver(entries=>{if(entries.some(e=>[...e.addedNodes,...e.removedNodes].some(n=>!(n instanceof HTMLCanvasElement&&n.classList.contains('webgl-material-pane')))))scan()})
  obs.observe(document.getElementById('root')!,{subtree:true,childList:true})
  const invalidate=()=>{dirty=true;schedule()}
  addEventListener('scroll',invalidate,{passive:true});addEventListener('resize',resize,{passive:true})
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!still.matches){pointer=[e.clientX,e.clientY];invalidate()}},{passive:true})
  document.addEventListener('visibilitychange',invalidate);still.addEventListener('change',invalidate);mobile.addEventListener('change',invalidate)
  glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;cancelAnimationFrame(raf);surfaces.forEach((s,el)=>{s.canvas.remove();el.removeAttribute('data-webgl-glass')});backdrop.remove();document.documentElement.dataset.glassRenderer='fallback'})
  resize();scan()
}
