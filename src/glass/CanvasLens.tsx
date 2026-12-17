import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { Look } from './liquid-glass.js'

type Props={host:RefObject<HTMLDivElement | null>;look:Look;onFailure:()=>void;onReady:()=>void}
type Sample={x:number;y:number;redX:number;redY:number;blueX:number;blueY:number;light:number;alpha:number}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))

// A CPU optical renderer for browsers that cannot run the Charles WebGL engine.
// It samples the actual, locally rendered forest artwork, not a blurred duplicate.
export default function CanvasLens({host,look,onFailure,onReady}:Props){
 const ref=useRef<HTMLCanvasElement>(null)
 const style=useRef<Look>(look)
 const renderNow=useRef<(()=>void)|undefined>(undefined)
 useEffect(()=>{style.current=look;renderNow.current?.()},[look])
 useEffect(()=>{
  const el=host.current,canvas=ref.current
  const img=el?.querySelector<HTMLImageElement>('.forest-image')
  if(!el||!canvas||!img){onFailure();return}
  const ctx=canvas.getContext('2d',{alpha:true})
  const source=document.createElement('canvas'),sc=source.getContext('2d',{willReadFrequently:true})
  if(!ctx||!sc){onFailure();return}
  let stopped=false,frame=0,drag:number|null=null,ready=false
  let width=0,height=0,ratio=1,side=100,px=0,py=0,tx=0,ty=0,sw=0,sh=0
  let pixels:Uint8ClampedArray|undefined,result:ImageData|undefined
  let maps:Record<'crystal'|'prism',Sample[]>={crystal:[],prism:[]}
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  function samples(mode:'crystal'|'prism',s:number){
   const out:Sample[]=[]
   const half=s/2
   for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const u=(x+.5-half)/half,v=(y+.5-half)/half
    const qx=Math.abs(u)-.77,qy=Math.abs(v)-.77
    const d=-(Math.min(Math.max(qx,qy),0)+Math.hypot(Math.max(qx,0),Math.max(qy,0))-.23)
    const alpha=clamp((d+.008)*half,0,1)
    const length=Math.max(.001,Math.hypot(u,v))
    const nx=u/length,ny=v/length
    const band=mode==='crystal'?.38:.62
    const rim=clamp(1-d/band,0,1)
    // Crystal leaves its central 62% undistorted; the edge pulls inward.
    // Prism separates RGB samples increasingly at the boundary.
    const bend=(mode==='crystal'?.42:.58)*rim*rim
    const baseX=(u-nx*bend)*half,baseY=(v-ny*bend)*half
    const dispersion=mode==='prism'?rim*rim*.065*half:0
    const highlight=clamp(1-d/.045,0,1)*.74+clamp(1-d/.14,0,1)*Math.max(0,-ny)*.19
    out.push({x:baseX,y:baseY,redX:baseX-nx*dispersion,redY:baseY-ny*dispersion,blueX:baseX+nx*dispersion,blueY:baseY+ny*dispersion,light:clamp(highlight,0,.86),alpha})
   }
   return out
  }
  function at(x:number,y:number,ch:number){
   if(!pixels)return 0
   const xx=clamp(x,0,sw-1),yy=clamp(y,0,sh-1)
   const i=Math.floor(xx),j=Math.floor(yy),i1=Math.min(sw-1,i+1),j1=Math.min(sh-1,j+1)
   const fx=xx-i,fy=yy-j
   return (pixels[(j*sw+i)*4+ch]*(1-fx)+pixels[(j*sw+i1)*4+ch]*fx)*(1-fy)+(pixels[(j1*sw+i)*4+ch]*(1-fx)+pixels[(j1*sw+i1)*4+ch]*fx)*fy
  }
  function paint(){
   if(!result||!pixels||!ctx||!canvas)return
   const map=maps[style.current==='prism'?'prism':'crystal'],data=result.data,cx=px*ratio,cy=py*ratio
   for(let k=0;k<map.length;k++){
    const m=map[k],i=k*4
    if(!m.alpha){data[i+3]=0;continue}
    const gloss=m.light
    data[i]=at(cx+m.redX,cy+m.redY,0)*(1-gloss)+246*gloss
    data[i+1]=at(cx+m.x,cy+m.y,1)*(1-gloss)+255*gloss
    data[i+2]=at(cx+m.blueX,cy+m.blueY,2)*(1-gloss)+244*gloss
    data[i+3]=m.alpha*255
   }
   ctx.putImageData(result,0,0)
   canvas.style.transform='translate3d('+(px-side/2)+'px,'+(py-side/2)+'px,0)'
   canvas.dataset.x=String(px);canvas.dataset.y=String(py)
  }
  function tick(){
   frame=0;if(stopped)return
   px+=(tx-px)*(reduced.matches?1:.27);py+=(ty-py)*(reduced.matches?1:.27)
   if(Math.abs(tx-px)<.3)px=tx;if(Math.abs(ty-py)<.3)py=ty
   paint()
   if(px!==tx||py!==ty)frame=requestAnimationFrame(tick)
  }
  function wake(){if(!frame&&!stopped)frame=requestAnimationFrame(tick)}
  function resize(){
   if(stopped||!el||!img||!ctx||!sc||!canvas||!img.complete||!img.naturalWidth)return
   try{
    width=el.clientWidth;height=el.clientHeight
    if(!width||!height)return
    ratio=Math.min(1.5,window.devicePixelRatio||1)
    sw=Math.round(width*ratio);sh=Math.round(height*ratio)
    source.width=sw;source.height=sh
    const cover=Math.max(sw/img.naturalWidth,sh/img.naturalHeight)
    const iw=img.naturalWidth*cover,ih=img.naturalHeight*cover
    sc.drawImage(img,(sw-iw)/2,(sh-ih)/2,iw,ih)
    pixels=sc.getImageData(0,0,sw,sh).data
    side=Math.min(195,Math.max(96,Math.min(width,height)*.2817))
    const size=Math.round(side*ratio)
    canvas.width=size;canvas.height=size
    canvas.style.width=side+'px';canvas.style.height=side+'px'
    result=ctx.createImageData(size,size)
    maps={crystal:samples('crystal',size),prism:samples('prism',size)}
    px=tx=width*.60;py=ty=height*.46
    paint()
    if(!ready){ready=true;onReady()}
   }catch(error){console.warn('Canvas optical fallback unavailable',error);onFailure()}
  }
  function position(event:PointerEvent){
   const box=el!.getBoundingClientRect()
   tx=clamp(event.clientX-box.left,side/2,width-side/2)
   ty=clamp(event.clientY-box.top,side/2,height-side/2)
   wake()
  }
  const move=(event:PointerEvent)=>{if(drag===event.pointerId||(event.pointerType==='mouse'&&!reduced.matches))position(event)}
  const down=(event:PointerEvent)=>{if(event.pointerType==='mouse')return;drag=event.pointerId;canvas!.setPointerCapture(event.pointerId);position(event);event.preventDefault()}
  const up=(event:PointerEvent)=>{if(drag===event.pointerId)drag=null}
  const leave=(event:PointerEvent)=>{if(event.pointerType==='mouse'&&drag===null&&!reduced.matches){tx=width*.60;ty=height*.46;wake()}}
  const observer=new ResizeObserver(resize);observer.observe(el)
  el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave)
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
  img.addEventListener('load',resize);renderNow.current=wake
  resize()
  return()=>{stopped=true;cancelAnimationFrame(frame);observer.disconnect();img.removeEventListener('load',resize);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);renderNow.current=undefined}
 },[host,onFailure,onReady])
 return <canvas ref={ref} className="forest-canvas-lens" aria-hidden="true"/>
}
