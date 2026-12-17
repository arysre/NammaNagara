import { useEffect, useRef, useState } from 'react'
import type { Glass, Look } from './liquid-glass.js'
import { forestImage } from './forestArtwork'
import { Leaf, Move, Sparkles } from 'lucide-react'
import './forest-glass.css'

export default function ForestGlass() {
 const plate = useRef<HTMLDivElement>(null)
 const glass = useRef<Glass | undefined>(undefined)
 const [state,setState] = useState<'loading'|'webgl'|'frost'|'unavailable'>('loading')
 const [look,setLook] = useState<Look>('crystal')
 const [changing,setChanging] = useState(false)
 useEffect(() => {
  let gone = false
  let attached: Glass | undefined
  const target = plate.current
  if (!target) return
  import('./liquid-glass.js')
   .then(() => gone ? undefined : window.LiquidGlass.attach(target,{look:'crystal',mode:'follow',at:[.58,.46],dot:false}))
   .then(g => {
    if (!g) return
    if (gone) { g.destroy(); return }
    attached=g; glass.current=g
    setState(g.fallback?'frost':'webgl')
   })
   .catch(error => { if (!gone) { console.warn('Forest glass could not start',error); setState('unavailable') } })
  return () => { gone=true; if (glass.current===attached) glass.current=undefined; attached?.destroy() }
 },[])
 const changeLook = async (next: Look) => {
  const g=glass.current
  if(!g || changing || next===look) return
  setChanging(true)
  try { await g.setLook(next); if(glass.current===g){setLook(next);setState(g.fallback?'frost':'webgl')} }
  catch { if(glass.current===g)setState('frost') }
  finally { if(glass.current===g)setChanging(false) }
 }
 return <div className="forest-frame">
   <div className="forest-plate" ref={plate} data-renderer={state} aria-label="Illustrated rainforest with a movable glass lens">
     <img className="forest-image" data-glass-layer src={forestImage} alt="Layered green woodland with illuminated trunks and ferns"/>
     <div className="forest-caption"><span><Leaf size={16}/> BENGALURU / THE GARDEN CITY</span><span>01 — NATURE</span></div>
     <h2 className="forest-word" data-glass-layer>Rooted<br/>in green.</h2>
     {state==='unavailable'&&<div className="forest-local-frost" aria-hidden="true"/>}
     <div className="forest-controls">
       <div className="forest-hint"><Move size={16}/><span><strong>{state==='webgl'?'Move to refract':state==='loading'?'Preparing the lens…':'Frosted glass'}</strong><small>{state==='webgl'?'Hover with a mouse · drag on touch':state==='loading'?'Rendering the forest':'Optical refraction unavailable'}</small></span></div>
       <div className="forest-looks" aria-label="Glass optical style">
         <button type="button" aria-pressed={look==='crystal'} disabled={state!=='webgl'||changing} onClick={()=>void changeLook('crystal')}>Crystal</button>
         <button type="button" aria-pressed={look==='prism'} disabled={state!=='webgl'||changing} onClick={()=>void changeLook('prism')}>Prism</button>
       </div>
     </div>
     <span className="forest-renderer" role="status"><Sparkles size={12}/>{state==='webgl'?'LIVE WEBGL REFRACTION':state==='loading'?'LOADING OPTICS':'FROST FALLBACK'}</span>
   </div>
 </div>
}
