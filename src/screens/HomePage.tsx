import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FilePlus2,
  Map,
  MapPin,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react'
import { useApp } from '../context/AppContext'

const features = [
  {
    number: '01',
    icon: FilePlus2,
    title: 'Report a local issue.',
    copy: 'Describe a civic concern, add a map pin, and include an optional photo.',
    action: 'Start a report',
    onClick: true,
  },
  {
    number: '02',
    icon: MessageSquareText,
    title: 'Browse community reports.',
    copy: 'Explore published reports and filter by category, ward, or status.',
    action: 'Open the feed',
    to: '/feed',
  },
  {
    number: '03',
    icon: Map,
    title: 'See issues on a map.',
    copy: 'View report locations. Ward boundaries will appear when official data is available.',
    action: 'Explore the map',
    to: '/map',
  },
]

function CityIllustration() {
  return (
    <div className="city-art" aria-label="Illustrative street map graphic, not ward-boundary data" role="img">
      <svg viewBox="0 0 640 480" fill="none" className="city-svg" aria-hidden="true">
        <defs>
          <pattern id="city-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" stroke="#c7d9c4" strokeOpacity=".14" />
          </pattern>
          <radialGradient id="city-glow">
            <stop stopColor="#70946c" stopOpacity=".48" />
            <stop offset="1" stopColor="#244936" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="640" height="480" fill="url(#city-grid)" />
        <circle cx="330" cy="220" r="250" fill="url(#city-glow)" />
        <g stroke="#a3bba2" strokeOpacity=".27" strokeWidth="2">
          <path d="M-30 90L100 180 220 120 350 180 520 80 680 145M-30 245L120 270 220 215 350 300 520 210 670 265M-20 390L120 350 250 410 390 355 530 425 670 345" />
          <path d="M65-20L100 180 120 270 120 350 95 500M235-20L220 120 220 215 250 410 260 500M380-20L350 180 350 300 390 355 410 500M540-20L520 80 520 210 530 425 555 500" />
          <path d="M-20 150L80 105 185 165 300 110 450 140 600 45M0 320L160 320 290 260 410 245 640 315M175 0L175 500M470 0L470 500" strokeDasharray="4 7" />
        </g>
        <path d="M30 390L120 350 220 215 350 180 520 210 615 115" stroke="#d8edb0" strokeWidth="3" strokeLinecap="round" className="city-route" />
        <g fill="#244936" stroke="#d8edb0" strokeWidth="2">
          <circle cx="120" cy="350" r="5" />
          <circle cx="220" cy="215" r="5" />
          <circle cx="350" cy="180" r="5" />
          <circle cx="520" cy="210" r="5" />
        </g>
        <g transform="translate(220 215)">
          <circle r="26" fill="#cfe6a1" fillOpacity=".12" className="city-pulse" />
          <circle r="13" fill="#d7edaa" />
          <path d="M-4 0L-1 3 5-4" stroke="#234633" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(520 210)">
          <circle r="26" fill="#e9b079" fillOpacity=".2" className="city-pulse delayed" />
          <circle r="11" fill="#e9b079" />
          <path d="M0-5V1M0 5V5.5" stroke="#493b2e" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
      <div className="city-art-label">
        <MapPin size={16} /> ILLUSTRATIVE MAP <span>NOT WARD DATA</span>
      </div>
      <div className="city-float city-float-top liquid-frost">
        <span className="city-icon"><MapPin size={19} /></span>
        <div><strong>Pin an issue</strong><small>Add a location to a report</small></div>
      </div>
      <div className="city-float city-float-bottom liquid-frost">
        <span className="city-icon done"><CheckCircle2 size={20} /></span>
        <div><strong>Follow its progress</strong><small>See status updates over time</small></div>
      </div>
    </div>
  )
}

export default function HomePage({ onPost }: { onPost: () => void }) {
  const { user } = useApp()

  return (
    <div className="landing">
      <a className="landing-skip" href="#home-content" onClick={(event) => {
        event.preventDefault()
        const main = document.getElementById('home-content')
        main?.setAttribute('tabindex', '-1')
        main?.focus()
      }}>Skip to content</a>
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="NammaNagara home">
          <span className="landing-mark">N<span>.</span></span>
          <span>NammaNagara<small>OUR CITY. OUR VOICE.</small></span>
        </Link>
        <nav aria-label="Main navigation" className="landing-links">
          <Link to="/feed">Community</Link>
          <Link to="/map">Issue map</Link>
          <Link to={user ? '/profile' : '/auth'}>{user ? 'My reports' : 'Sign in'}</Link>
        </nav>
        <Link className="landing-nav-cta" to="/feed">Open platform <ArrowUpRight size={16} /></Link>
      </header>

      <main id="home-content">
        <section className="landing-hero" aria-labelledby="home-heading">
          <div className="landing-hero-copy">
            <span className="landing-kicker">
              <span className="landing-dot" /> BUILT FOR BENGALURU <span className="landing-kicker-sep">/</span> COMMUNITY REPORTING
            </span>
            <h1 id="home-heading">Our city.<br />Our voice.<br /><em>Our change.</em></h1>
            <p>Share local civic issues, discover community reports, and follow their status. Reports stay on NammaNagara; they are not sent to a government agency.</p>
            <div className="landing-actions">
              <button className="landing-button landing-button-primary" onClick={onPost}>
                <FilePlus2 size={19} /> Report an issue <ArrowRight size={18} />
              </button>
              <Link className="landing-button landing-button-secondary" to="/feed">
                Explore reports <ArrowUpRight size={18} />
              </Link>
            </div>
            <div className="landing-proof">
              <ShieldCheck size={16} /> Independent community reports
              <span />
              <MapPin size={16} /> Bengaluru
            </div>
          </div>
          <CityIllustration />
        </section>

        <section className="landing-stats" aria-label="Service notes">
          <div className="landing-stats-intro">
            <span>01 / WHAT THIS IS</span>
            <strong>Local reports.<br />Clear expectations.</strong>
          </div>
          <div className="landing-stat">
            <strong><MessageSquareText size={28} /></strong>
            <span>Community submitted</span>
          </div>
          <div className="landing-stat">
            <strong><Map size={28} /></strong>
            <span>Ward data not loaded</span>
          </div>
          <div className="landing-stat">
            <strong><ShieldCheck size={28} /></strong>
            <span>No government integration</span>
          </div>
        </section>

        <section className="landing-features" aria-labelledby="feature-heading">
          <div className="landing-section-head">
            <div>
              <span className="landing-section-index">02 / THE PLATFORM</span>
              <h2 id="feature-heading">A clearer view of<br />your neighbourhood.</h2>
            </div>
            <p>Report an issue, explore what residents have shared, and check status history in one place.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map(({ number, icon: Icon, title, copy, action, to, onClick: isAction }) => (
              isAction
                ? <button className="landing-feature" key={number} onClick={onPost}>
                    <div className="landing-feature-top"><span><Icon size={25} strokeWidth={1.6} /></span><small>{number} /</small></div>
                    <h3>{title}</h3><p>{copy}</p>
                    <div className="landing-feature-link">{action}<ArrowUpRight size={18} /></div>
                  </button>
                : <Link to={to || '/feed'} className="landing-feature" key={number}>
                    <div className="landing-feature-top"><span><Icon size={25} strokeWidth={1.6} /></span><small>{number} /</small></div>
                    <h3>{title}</h3><p>{copy}</p>
                    <div className="landing-feature-link">{action}<ArrowUpRight size={18} /></div>
                  </Link>
            ))}
          </div>
        </section>

        <section className="landing-end">
          <div>
            <span className="landing-section-index">03 / YOUR MOVE</span>
            <h2>See something?<br />Start with a report.</h2>
            <p>Share what is happening nearby. Posting requires an account and 18+ confirmation.</p>
          </div>
          <button className="landing-button landing-button-light" onClick={onPost}>
            Report an issue <ArrowRight size={19} />
          </button>
        </section>
      </main>

      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <span className="landing-mark">N<span>.</span></span><span>NammaNagara</span>
        </Link>
        <p>Independent civic reporting for Bengaluru. Not affiliated with or connected to a government service.</p>
        <Link to="/privacy">Privacy notice</Link>
        <Link to="/feed">Community feed <ArrowUpRight size={14} /></Link>
      </footer>
    </div>
  )
}
