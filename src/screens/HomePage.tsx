import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Droplets, FilePlus2, Flame, MapPin, Menu, MessageSquareText, Route, Trash2, Trees, Zap } from 'lucide-react'
import { useApp } from '../context/AppContext'
import './HomeMotion.css'


// SoundField: a field of tiny voice bars, like a quiet equaliser seen from far away.
// Bars gather at the sides and along the bottom, leave the centre clear for the headline,
// and lean towards the pointer. Original code for the Undertone template.
interface Props { color: string; highlight: string; step: number; speed: number; clear: number; sidesFrom: number; horizon: boolean; flip: boolean; interactive: boolean; style?: CSSProperties }

function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, y: number) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function smooth(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

function SoundField(props: Props) {
    const { color, highlight, step, speed, clear, sidesFrom, horizon, flip, interactive, style } = props
    const ref = useRef<HTMLCanvasElement>(null)
    useEffect(() => {
        const c = ref.current
        if (!c) return
        const ctx = c.getContext("2d")
        if (!ctx) return
        let raf = 0, w = 1, h = 1, running = true, visible = true, dpr = 1
        const ptr = { x: -999, y: -999, e: 0, te: 0 }
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const canHover = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: hover)").matches
        const onLeave = () => { ptr.te = 0 }
        const onMove = (ev: PointerEvent) => {
            if (ev.pointerType && ev.pointerType !== "mouse") return
            const r = c.getBoundingClientRect()
            ptr.x = ev.clientX - r.left; ptr.y = ev.clientY - r.top
            ptr.te = ptr.x > 0 && ptr.x < r.width && ptr.y > 0 && ptr.y < r.height ? 1 : 0
        }
        const resize = () => {
            const r = c.getBoundingClientRect()
            w = Math.max(1, r.width); h = Math.max(1, r.height)
            dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1)
            c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr)
        }
        const draw = (now: number) => {
            const t = still ? 3.4 : (now / 1000) * speed
            ptr.e += (ptr.te - ptr.e) * 0.08
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, w, h)
            const sx = Math.max(8, step), sy = sx * 1.55
            const cols = Math.ceil(w / sx), rows = Math.ceil(h / sy)
            const bw = Math.max(1.5, sx * 0.2)
            const narrow = w < (sidesFrom || 1000)
            for (let j = 0; j < rows; j++) {
                const y = j * sy + sy / 2, ny = flip ? 1 - y / h : y / h
                const top = smooth(0.02, 0.2, ny)
                const band = horizon ? smooth(0.82, 0.97, ny) : 0
                for (let i = 0; i < cols; i++) {
                    const x = i * sx + sx / 2, nx = x / w
                    const cx = (nx - 0.5) / (narrow ? 0.5 : Math.max(0.1, clear * 0.62))
                    const cy = (ny - 0.44) / (narrow ? 0.3 : 0.4)
                    const side = narrow ? (flip ? 0 : (1 - smooth(0.12, 0.19, ny)) * 0.7) : smooth(0.85, 1.45, Math.sqrt(cx * cx + cy * cy))
                    const shape = smooth(0.3, 0.6, noise(i * 0.085 + 3.1, j * 0.13 + 7.7) + side * 0.2 - 0.04)
                    let a = Math.max(side * (0.3 + 0.7 * shape), band * (0.45 + 0.55 * shape)) * top
                    const env = 0.3 + 0.7 * noise(i * 0.16 - t * 0.35, j * 0.31 + t * 0.05)
                    const wave = 0.5 + 0.5 * Math.sin(i * 0.42 - t * 1.7 + noise(i * 0.21, j * 0.23) * 6.28)
                    let lvl = env * wave
                    if (ptr.e > 0.01) {
                        const dx = x - ptr.x, dy = y - ptr.y
                        const p = Math.exp(-(dx * dx + dy * dy) / (150 * 150)) * ptr.e * Math.max(0.16, Math.min(1, Math.max(side, band) * 1.6))
                        a = Math.min(1, a + p * 0.6); lvl = Math.min(1, lvl + p * 0.6)
                    }
                    if (a < 0.03) continue
                    const bh = sy * (0.2 + 0.72 * lvl)
                    const bright = a * (0.34 + 0.9 * lvl)
                    ctx.globalAlpha = Math.min(1, bright)
                    ctx.fillStyle = lvl > 0.62 && a > 0.5 ? highlight : color
                    const rx = x - bw / 2, ry = y - bh / 2
                    if ((ctx as any).roundRect) { ctx.beginPath(); (ctx as any).roundRect(rx, ry, bw, bh, bw / 2); ctx.fill() } else ctx.fillRect(rx, ry, bw, bh)
                }
            }
            ctx.globalAlpha = 1
            if (running && visible && !still) raf = requestAnimationFrame(draw)
        }
        resize(); draw(0)
        if (interactive && canHover && !still) { window.addEventListener("pointermove", onMove, { passive: true }); document.documentElement.addEventListener("pointerleave", onLeave); window.addEventListener("blur", onLeave) }
        const ro = new ResizeObserver(() => { resize(); if (still || !visible) draw(0) })
        ro.observe(c)
        const io = new IntersectionObserver((e) => { const v = e[0].isIntersecting; if (v && !visible && !still) { visible = true; raf = requestAnimationFrame(draw) } else if (!v && visible) { cancelAnimationFrame(raf); ptr.te = 0 } visible = v })
        io.observe(c)
        return () => { running = false; window.removeEventListener("pointermove", onMove); document.documentElement.removeEventListener("pointerleave", onLeave); window.removeEventListener("blur", onLeave); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
    }, [color, highlight, step, speed, clear, sidesFrom, horizon, flip, interactive])
    return (
        <div aria-hidden="true" style={{ width: "100%", height: "100%", ...style, position: "relative", overflow: "hidden", pointerEvents: "none" }}>
            <canvas ref={ref} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        </div>
    )
}

const links = [
  ['/feed', 'Community'], ['/map', 'Issue map'], ['/analytics', 'Insights'], ['/trending', 'Trending'], ['/profile', 'Profile'],
]
const categories = [
  { name: 'Roads', copy: 'Report potholes and damaged roads.', icon: Route },
  { name: 'Solid waste', copy: 'Flag unattended garbage.', icon: Trash2 },
  { name: 'Water supply', copy: 'Raise local water concerns.', icon: Droplets },
  { name: 'Electricity', copy: 'Report faulty streetlights.', icon: Zap },
  { name: 'Traffic', copy: 'Highlight congestion and hazards.', icon: Flame },
  { name: 'Parks and trees', copy: 'Care for shared green spaces.', icon: Trees },
]
const demonstrations = [
  { label: 'Roads', title: 'Pothole · Koramangala', message: 'A large pothole needs attention.', neighbour: 'I am affected by this issue too.', area: 'Koramangala', department: 'Roads department' },
  { label: 'Waste', title: 'Waste collection · Indiranagar', message: 'Uncollected waste needs attention.', neighbour: 'This affects our street as well.', area: 'Indiranagar', department: 'Solid waste department' },
  { label: 'Water', title: 'Water supply · Jayanagar', message: 'There is a local water supply concern.', neighbour: 'Our neighbourhood has noticed it too.', area: 'Jayanagar', department: 'Water supply department' },
]
const steps = [
  { title: 'Document clearly', copy: 'Add a description, location and optional photo or video.', icon: FilePlus2 },
  { title: 'Discover similar issues', copy: 'See matching complaints in your area before posting.', icon: MapPin },
  { title: 'Community participation', copy: 'Amplify reports and mark yourself as affected.', icon: MessageSquareText },
  { title: 'Transparent progress', copy: 'Follow status updates from submission to completion.', icon: CheckCircle2 },
]
const faqs = [
  ['What is NammaNagara?', 'An independent civic-issue reporting prototype for Bengaluru that brings community reports, a map and insights into one place.'],
  ['Can I submit a real complaint?', 'You can try the report workflow, but this is a demonstration. It does not send complaints to any government service.'],
  ['Can I track an issue?', 'Yes. Open a report to view its timeline, status, community engagement and local updates.'],
  ['What does the employee demo do?', 'It demonstrates how an authorised staff interface could review reports and update their status. The sign-in is simulated, not official verification.'],
  ['Will my reports persist?', 'The current prototype uses sample data and changes are local to the browser session.'],
  ['Is it affiliated with the government?', 'No. NammaNagara is an independent student prototype and is not connected to BBMP, BWSSB, BESCOM or other official services.'],
]
function Mark(){ return <span className="uc-mark" aria-hidden="true"><i/><i/><i/><i/><i/></span> }
function scrollToSection(id: string){ document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }

export default function HomePage({ onPost, canPost, employee }: { onPost: () => void; canPost: boolean; employee: boolean }) {
  const { posts } = useApp()
  const [menu, setMenu] = useState(false)
  const [sample, setSample] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLElement>(null)
  const [lightNav, setLightNav] = useState(false)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const bounds = hero.current?.getBoundingClientRect()
      if (bounds) setLightNav(bounds.bottom <= window.innerHeight * .25)
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(raf) }
  }, [])
  useEffect(() => {
    const element = root.current
    if (!element || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const nodes = element.querySelectorAll('.uc-report, .uc-category, .uc-section-copy, .uc-stat-grid > div, .uc-steps article, .uc-center-actions, .uc-faq details, .uc-footer-cta > *')
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('uc-revealed'); observer.unobserve(entry.target) }
    }), { threshold: .12 })
    nodes.forEach(node => { node.classList.add('uc-reveal'); observer.observe(node) })
    return () => { observer.disconnect(); nodes.forEach(node => node.classList.remove('uc-reveal', 'uc-revealed')) }
  }, [])
  const demo = demonstrations[sample]
  const platform = employee ? '/gov-desk' : '/feed'
  return <div ref={root} className="uc-home">
    <a className="uc-skip" href="#main-home" onClick={e=>{e.preventDefault();scrollToSection('main-home')}}>Skip to content</a>
    <header className={lightNav ? "uc-nav uc-nav-light" : "uc-nav"}>
      <Link to="/" className="uc-brand"><Mark/>NammaNagara</Link>
      <button className="uc-menu" aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu size={22}/></button>
      <nav className={menu ? 'uc-links open' : 'uc-links'} aria-label="Main navigation">
        {links.map(([to,label])=><Link key={to} to={to}>{label}</Link>)}
        <Link className="uc-employee mobile" to={employee ? '/gov-desk' : '/employee-access'}>{employee ? 'Government desk' : 'Employee demo'}</Link>
      </nav>
      <Link className="uc-employee desktop" to={employee ? '/gov-desk' : '/employee-access'}>{employee ? 'Government desk' : 'Employee demo'}</Link>
      <Link className="uc-button light uc-nav-cta" to={platform}>Open platform</Link>
    </header>
    <main id="main-home">
      <section ref={hero} className="uc-hero">
        <div className="uc-field" aria-hidden="true"><SoundField color="#98B990" highlight="#FCFFF9" step={15} speed={0.8} clear={0.62} sidesFrom={700} horizon={true} flip={false} interactive={true}/></div>
        <div className="uc-hero-content"><span className="uc-pill"><Mark/> Built for Bengaluru</span>
          <h1><span className="uc-word">Our</span>{' '}<span className="uc-word">city.</span>{' '}<em><span className="uc-word">Our</span>{' '}<span className="uc-word">voice.</span></em></h1>
          <p>Report local issues, amplify your community’s voice,<br className="uc-break"/> and follow neighbourhood progress in one place.</p>
          <div className="uc-actions"><Link className="uc-button light" to={platform}>Open platform</Link><button className="uc-button ghost" onClick={()=>scrollToSection('how-it-works')}>See how it works</button></div>
        </div>
      </section>
      <section className="uc-demo uc-wrap" aria-label="Illustrative citizen report">
        <div className="uc-demo-labels"><span>▪ Illustrative citizen report</span><span>Status updates ▪</span></div>
        <div className="uc-demo-badge"><Mark/></div><div className="uc-spine" aria-hidden="true"/>
        <div className="uc-report">
          <div className="uc-report-header"><strong><span className="uc-report-dot"/>{demo.title}</strong><div className="uc-tabs" aria-label="Choose sample category">{demonstrations.map((d,i)=><button key={d.label} aria-pressed={sample===i} onClick={()=>setSample(i)}>{d.label}</button>)}</div><span className="uc-sample">Sample report</span></div>
          <div className="uc-report-body"><div className="uc-transcript"><small>Community activity</small>{[[ 'RE','Resident',demo.message ],[ 'NE','Neighbour',demo.neighbour ],[ 'DE','Demo desk','Report acknowledged.' ]].map(([initial,name,message])=><div className="uc-message" key={name}><span>{initial}</span><div><strong>{name}</strong><p>{message}</p></div></div>)}</div>
          <div className="uc-report-summary"><small>Report summary</small>{[demo.department,demo.area+' area','Status: Acknowledged'].map(s=><p key={s}><CheckCircle2 size={17}/>{s}</p>)}<div className="uc-destinations"><small>Explore</small><Link to="/feed">Community feed</Link><Link to="/map">Issue map</Link><Link to={employee?'/gov-desk':'/employee-access'}>Gov desk</Link></div></div></div>
        </div>
      </section>
      <section className="uc-section uc-wrap" aria-label="Civic categories"><div className="uc-category-grid">{categories.map(({name,copy,icon:Icon})=><Link to="/feed" key={name} className="uc-category"><Icon size={27} strokeWidth={1.5}/><h3>{name}</h3><p>{copy}</p><ArrowUpRight size={16} className="uc-card-arrow"/></Link>)}</div></section>
      <section className="uc-section uc-wrap uc-stats"><div className="uc-section-copy"><span className="uc-kicker">Community impact</span><h2>Every neighbourhood.<br/><em>One shared voice.</em></h2><p>Explore issues across Bengaluru and see how collective participation brings local problems into focus.</p><Link to="/analytics" className="uc-text-link">Explore insights <ArrowRight size={17}/></Link></div><div className="uc-stat-grid">{[[posts.length,'sample civic reports'],[new Set(posts.map(p=>p.area)).size,'illustrative areas'],[categories.length,'civic categories']].map(([number,label])=><div key={label}><strong>{number}</strong><span>{label}</span></div>)}</div></section>
      <section className="uc-section uc-wrap" id="how-it-works"><div className="uc-section-copy center"><span className="uc-kicker">How it works</span><h2>From first report to<br/><em>visible progress.</em></h2><p>A simple four-step journey from documenting a local problem to following its resolution.</p></div><div className="uc-steps">{steps.map(({title,copy,icon:Icon},i)=><article key={title}><div className="uc-step-icon"><Icon size={24}/><span>0{i+1}</span></div><h3>{title}</h3><p>{copy}</p></article>)}</div><div className="uc-center-actions">{canPost&&<button className="uc-button dark" onClick={onPost}>Report an issue <ArrowUpRight size={17}/></button>}<Link className="uc-button outline" to="/feed">Explore community <ArrowRight size={16}/></Link></div></section>
      <section className="uc-section uc-wrap uc-faq"><div className="uc-section-copy"><span className="uc-kicker">FAQ</span><h2>Questions about<br/><em>NammaNagara.</em></h2><p>What the civic prototype does and how to explore it.</p></div><div>{faqs.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div></section>
      <section className="uc-footer-cta"><h2>Our city. <em>Our change.</em></h2><p>Better neighbourhoods begin with being heard.</p><Link className="uc-button light" to={platform}>Open platform <ArrowUpRight size={16}/></Link></section>
    </main>
    <footer className="uc-footer uc-wrap"><div><Link to="/" className="uc-brand"><Mark/>NammaNagara</Link><p>Independent civic prototype. Sample data only; not affiliated with any government service.</p></div><nav aria-label="Footer navigation">{links.map(([to,label])=><Link key={to} to={to}>{label}</Link>)}<Link to={employee?'/gov-desk':'/employee-access'}>Employee access</Link></nav></footer>
  </div>
}
