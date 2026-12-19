import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Droplets, FilePlus2, Flame, MapPin, Menu, MessageSquareText, Route, Trash2, Trees, Zap } from 'lucide-react'
import { useApp } from '../context/AppContext'
import './HomeMotion.css'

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
  const demo = demonstrations[sample]
  const platform = employee ? '/gov-desk' : '/feed'
  return <div className="uc-home">
    <a className="uc-skip" href="#main-home" onClick={e=>{e.preventDefault();scrollToSection('main-home')}}>Skip to content</a>
    <header className="uc-nav">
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
      <section className="uc-hero">
        <div className="uc-field" aria-hidden="true">{Array.from({length:64},(_,i)=><span key={i} style={{animationDelay:`-${(i*0.39)%5}s`,opacity:0.22 + ((i*17)%11)/20}}/> )}</div>
        <div className="uc-hero-content"><span className="uc-pill"><Mark/> Built for Bengaluru</span>
          <h1>Our city. <em>Our voice.</em></h1>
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
