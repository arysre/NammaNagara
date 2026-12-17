import { useCallback, useEffect, useRef, useState } from 'react'
import type { Glass, Look } from './liquid-glass.js'
import { forestImage } from './forestArtwork'
import { Leaf, Move, Sparkles } from 'lucide-react'
import CanvasLens from './CanvasLens'
import './forest-glass.css'

export default function ForestGlass() {
 const plate = useRef<HTMLDivElement>(null)
 const glass = useRef<Glass | undefined>(undefined)
 const [state,setState] = useState<'loading'|'webgl'|'canvas'|'frost'>('loading')
 const [look,setLook] = useState<Look>('crystal')
 const [changing,setChanging] = useState(false)
 const canvasReady=useCallback(()=>setState('canvas'),[])
 const canvasFailed=useCallback(()=>setState('frost'),[])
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
    if(g.fallback){g.destroy();setState('canvas');return}
    attached=g; glass.current=g
    setState('webgl')
   })
   .catch(error => { if (!gone) { console.warn('Forest glass could not start',error); setState('canvas') } })
  return () => { gone=true; if (glass.current===attached) glass.current=undefined; attached?.destroy() }
 },[])
 const changeLook = async (next: Look) => {
  const g=glass.current
  if(changing || next===look) return
  if(state==='canvas'){setLook(next);return}
  if(!g)return
  setChanging(true)
  try { await g.setLook(next); if(glass.current===g){setLook(next);if(g.fallback){g.destroy();glass.current=undefined;setState('canvas')}else setState('webgl')} }
  catch { if(glass.current===g){g.destroy();glass.current=undefined;setState('canvas')} }
  finally { setChanging(false) }
 }
 return <div className="forest-frame">
   <div className="forest-plate" ref={plate} data-renderer={state} aria-label="Illustrated rainforest with a movable glass lens">
     <img className="forest-image" data-glass-layer crossOrigin="anonymous" src={forestImage} alt="Layered green woodland with illuminated trunks and ferns"/>
     <div className="forest-caption"><span><Leaf size={16}/> BENGALURU / THE GARDEN CITY</span><span>01 — NATURE</span></div>
     <h2 className="forest-title-sr">Rooted in green.</h2>
     {state==='canvas'&&<CanvasLens host={plate} look={look} onReady={canvasReady} onFailure={canvasFailed}/>}
     {state==='frost'&&<div className="forest-local-frost" aria-hidden="true"/>}
     <div className="forest-controls">
       <div className="forest-hint"><Move size={16}/><span><strong>{(state==='webgl'||state==='canvas')?'Move to refract':state==='loading'?'Preparing the lens…':'Frosted glass'}</strong><small>{(state==='webgl'||state==='canvas')?'Hover with a mouse · drag on touch':state==='loading'?'Rendering the forest':'Optical refraction unavailable'}</small></span></div>
       <div className="forest-looks" aria-label="Glass optical style">
         <button type="button" aria-pressed={look==='crystal'} disabled={(state!=='webgl'&&state!=='canvas')||changing} onClick={()=>void changeLook('crystal')}>Crystal</button>
         <button type="button" aria-pressed={look==='prism'} disabled={(state!=='webgl'&&state!=='canvas')||changing} onClick={()=>void changeLook('prism')}>Prism</button>
       </div>
     </div>
     <span className="forest-renderer" role="status"><Sparkles size={12}/>{state==='webgl'?'LIVE WEBGL REFRACTION':state==='canvas'?'LIVE CANVAS REFRACTION':state==='loading'?'LOADING OPTICS':'FROST FALLBACK'}</span>
   </div>
 </div>
}
