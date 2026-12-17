import { useEffect, useMemo, useRef } from 'react'
import './HomeMotion.css'
import ForestGlass from '../glass/ForestGlass'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BarChart3, Check, FilePlus2, MapPin, MessageSquareText, Users } from 'lucide-react'
import { useApp } from '../context/AppContext'

const features = [
  { number: '01', icon: MessageSquareText, title: 'A voice for every street.', copy: 'Share what needs attention. Amplify reports that affect your neighbourhood and follow the conversation.', to: '/feed', link: 'Community feed' },
  { number: '02', icon: MapPin, title: 'See the bigger picture.', copy: 'Explore reported issues across Bengaluru, filter by ward, and discover what is happening nearby.', to: '/map', link: 'Explore issue map' },
  { number: '03', icon: BarChart3, title: 'Progress, made visible.', copy: 'Understand the patterns behind local issues and follow each report from submission to resolution.', to: '/analytics', link: 'View insights' },
]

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
        <ForestGlass/>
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
