import { useEffect, useMemo, useRef } from 'react'
import type { PointerEvent } from 'react'
import './HomeMotion.css'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BarChart3, Check, CircleCheck, FilePlus2, MapPin, MessageSquareText, Radar, Users } from 'lucide-react'
import { useApp } from '../context/AppContext'

const features = [
  { number: '01', icon: MessageSquareText, title: 'A voice for every street.', copy: 'Share what needs attention. Amplify reports that affect your neighbourhood and follow the conversation.', to: '/feed', link: 'Community feed' },
  { number: '02', icon: MapPin, title: 'See the bigger picture.', copy: 'Explore reported issues across Bengaluru, filter by ward, and discover what is happening nearby.', to: '/map', link: 'Explore issue map' },
  { number: '03', icon: BarChart3, title: 'Progress, made visible.', copy: 'Understand the patterns behind local issues and follow each report from submission to resolution.', to: '/analytics', link: 'View insights' },
]

function CityIllustration() {
  const art = useRef<HTMLDivElement>(null)
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - .5
    const y = (event.clientY - rect.top) / rect.height - .5
    event.currentTarget.style.setProperty('--motion-x', String(x * 10) + 'px')
    event.currentTarget.style.setProperty('--motion-y', String(y * 10) + 'px')
  }
  const reset = () => {
    art.current?.style.setProperty('--motion-x', '0px')
    art.current?.style.setProperty('--motion-y', '0px')
  }
  return <div ref={art} className="city-art" aria-hidden="true" onPointerMove={move} onPointerLeave={reset}>
    <svg viewBox="0 0 640 480" fill="none" className="city-svg">
      <defs>
        <pattern id="city-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" stroke="#c7d9c4" strokeOpacity=".14"/></pattern>
        <radialGradient id="city-glow"><stop stopColor="#70946c" stopOpacity=".48"/><stop offset="1" stopColor="#244936" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="640" height="480" fill="url(#city-grid)"/>
      <circle cx="330" cy="220" r="250" fill="url(#city-glow)"/>
      <g stroke="#a3bba2" strokeOpacity=".27" strokeWidth="2">
        <path d="M-30 90L100 180 220 120 350 180 520 80 680 145M-30 245L120 270 220 215 350 300 520 210 670 265M-20 390L120 350 250 410 390 355 530 425 670 345"/>
        <path d="M65-20L100 180 120 270 120 350 95 500M235-20L220 120 220 215 250 410 260 500M380-20L350 180 350 300 390 355 410 500M540-20L520 80 520 210 530 425 555 500"/>
        <path d="M-20 150L80 105 185 165 300 110 450 140 600 45M0 320L160 320 290 260 410 245 640 315M175 0L175 500M470 0L470 500" strokeDasharray="4 7"/>
      </g>
      <path id="city-motion-route" d="M30 390L120 350 220 215 350 180 520 210 615 115" stroke="#d8edb0" strokeWidth="3" strokeLinecap="round" className="city-route"/>
      <circle className="city-motion-signal" r="4" fill="#f4ffe3" opacity="0"><animateMotion dur="3.4s" begin="1.5s" repeatCount="1" fill="freeze"><mpath href="#city-motion-route"/></animateMotion></circle>
      <g fill="#244936" stroke="#d8edb0" strokeWidth="2"><circle cx="120" cy="350" r="5"/><circle cx="220" cy="215" r="5"/><circle cx="350" cy="180" r="5"/><circle cx="520" cy="210" r="5"/></g>
      <g transform="translate(220 215)"><circle r="26" fill="#cfe6a1" fillOpacity=".12" className="city-pulse"/><circle r="13" fill="#d7edaa"/><path d="M-4 0L-1 3 5-4" stroke="#234633" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g>
      <g transform="translate(520 210)"><circle r="26" fill="#e9b079" fillOpacity=".2" className="city-pulse delayed"/><circle r="11" fill="#e9b079"/><path d="M0-5V1M0 5V5.5" stroke="#493b2e" strokeWidth="2" strokeLinecap="round"/></g>
      <g transform="translate(350 180)"><circle r="20" stroke="#d7edaa" strokeOpacity=".55"/><circle r="7" fill="#d7edaa"/></g>
      <g transform="translate(120 350)"><circle r="18" stroke="#d7edaa" strokeOpacity=".5"/><circle r="7" fill="#d7edaa"/></g>
    </svg>
    <div className="city-art-label"><Radar size={16}/> NEIGHBOURHOOD VIEW <span>ILLUSTRATIVE</span></div>
    <div className="city-float city-float-top liquid-frost"><span className="city-icon"><MapPin size={19}/></span><div><strong>Local voices</strong><small>Reports, mapped by area</small></div></div>
    <div className="city-float city-float-bottom liquid-frost"><span className="city-icon done"><CircleCheck size={20}/></span><div><strong>Every update matters.</strong><small>Follow the path to resolution</small></div></div>
    <span className="city-coordinates">12.9716° N / 77.5946° E</span>
  </div>
}

export default function HomePage({ onPost, canPost, employee }: { onPost: () => void; canPost: boolean; employee: boolean }) {
  const { posts } = useApp()
  const landing = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = landing.current
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('motion-visible'); observer.unobserve(entry.target) }
    }), { threshold: .15 })
    root.querySelectorAll('[data-motion]').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  const stats = useMemo(() => [
    { value: posts.length, label: 'Sample reports' },
    { value: new Set(posts.map(post => post.ward)).size, label: 'Areas represented' },
    { value: posts.filter(post => post.status === 'Completed').length, label: 'Marked complete' },
  ], [posts])

  return <div className="landing landing-motion" ref={landing}>
    <a className="landing-skip" href="#/feed">Skip to community feed</a>
    <header className="landing-nav">
      <Link to="/" className="landing-brand"><span className="landing-mark">N<span>.</span></span><span>NammaNagara<small>OUR CITY. OUR VOICE.</small></span></Link>
      <nav aria-label="Main navigation" className="landing-links liquid-frost"><Link to="/feed">Community</Link><Link to="/map">Issue map</Link><Link to="/analytics">Insights</Link></nav>
      <Link className="landing-nav-cta" to={employee ? '/gov-desk' : '/feed'}>{employee ? 'Gov desk' : 'Open platform'} <ArrowUpRight size={16}/></Link>
    </header>
    <main>
      <section className="landing-hero" aria-labelledby="home-heading">
        <div className="landing-hero-copy">
          <span className="landing-kicker"><span className="landing-dot"/> BUILT FOR BENGALURU <span className="landing-kicker-sep">/</span> CIVIC PROTOTYPE</span>
          <h1 id="home-heading"><span className="motion-line"><span>Our city.</span></span><br/><span className="motion-line"><span>Our voice.</span></span><br/><span className="motion-line"><em>Our change.</em></span></h1>
          <p>Better neighbourhoods begin with being heard. Report local issues, bring your community together, and see what changes.</p>
          <div className="landing-actions">{canPost && <button className="landing-button landing-button-primary" onClick={onPost}><FilePlus2 size={19}/> Report an issue <ArrowRight size={18}/></button>}<Link className={canPost ? 'landing-button landing-button-secondary' : 'landing-button landing-button-primary'} to="/feed">Explore the community <ArrowUpRight size={18}/></Link></div>
          <div className="landing-proof"><Users size={16}/> Community-first <span/> <Check size={17}/> Transparent by design</div>
        </div>
        <CityIllustration/>
      </section>
      <section className="landing-stats" aria-label="Prototype statistics">
        <div className="landing-stats-intro"><span>01 / THE CITY IN VIEW</span><strong>Small actions.<br/>Collective impact.</strong></div>
        {stats.map(stat => <div className="landing-stat" data-motion key={stat.label}><strong>{String(stat.value).padStart(2,'0')}<span>.</span></strong><span>{stat.label}</span></div>)}
      </section>
      <section className="landing-features" aria-labelledby="feature-heading">
        <div className="landing-section-head" data-motion><div><span className="landing-section-index">02 / THE PLATFORM</span><h2 id="feature-heading">A better city starts<br/>on your street.</h2></div><p>One place to discover local problems, make your voice count and keep track of progress.</p></div>
        <div className="landing-feature-grid">{features.map(({ number, icon: Icon, title, copy, to, link }) => <Link to={to} className="landing-feature" data-motion key={to}><div className="landing-feature-top"><span><Icon size={25} strokeWidth={1.6}/></span><small>{number} /</small></div><h3>{title}</h3><p>{copy}</p><div className="landing-feature-link">{link}<ArrowUpRight size={18}/></div></Link>)}</div>
      </section>
      <section className="landing-end" data-motion><div><span className="landing-section-index">03 / YOUR MOVE</span><h2>See something?<br/>Start something.</h2><p>Every report is a chance to make Bengaluru a little better.</p></div><Link className="landing-button landing-button-light" to="/feed">Join the conversation <ArrowRight size={19}/></Link></section>
    </main>
    <footer className="landing-footer"><Link to="/" className="landing-brand"><span className="landing-mark">N<span>.</span></span><span>NammaNagara</span></Link><p>Independent frontend prototype. Sample data only; not affiliated with any government service.</p><Link to={employee ? '/gov-desk' : '/employee-access'}>{employee ? 'Government desk' : 'Employee demo'} <ArrowUpRight size={14}/></Link></footer>
  </div>
}
