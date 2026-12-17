import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, MapPin, Layers, Activity, Menu, X, Plus, CheckCircle2, MessageCircle, BarChart3 } from 'lucide-react';
import './CinematicCivicHomepage.css';
type Props = {
  onPost?: () => void;
  canPost?: boolean;
  employee?: boolean;
  counts?: [number, number, number];
};
const issues = [{
  name: 'Road infrastructure',
  place: 'Koramangala',
  state: 'Needs attention',
  x: 35,
  y: 64
}, {
  name: 'Water supply',
  place: 'Indiranagar',
  state: 'Under review',
  x: 67,
  y: 32
}, {
  name: 'Public spaces',
  place: 'Jayanagar',
  state: 'Resolution tracked',
  x: 57,
  y: 77
}];
const features = [{
  icon: MessageCircle,
  n: '01',
  title: 'Make yourself heard.',
  body: 'Report local issues and amplify the concerns that matter to your neighbourhood.',
  link: 'Community feed',
  href: '#/feed'
}, {
  icon: Layers,
  n: '02',
  title: 'See beyond your street.',
  body: 'Discover patterns, explore reported issues and connect the dots across the city.',
  link: 'Explore the map',
  href: '#/map'
}, {
  icon: BarChart3,
  n: '03',
  title: 'Follow the change.',
  body: 'Track progress, explore civic insights and see how community action adds up.',
  link: 'View insights',
  href: '#/analytics'
}];
export const CinematicCivicHomepage = ({
  onPost,
  canPost = true,
  employee = false,
  counts = [20, 9, 4]
}: Props) => {
  const [active, setActive] = useState(0),
    [menu, setMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    map = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const obs = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('nn-visible');
        obs.unobserve(e.target);
      }
    }), {
      threshold: .12
    });
    el.querySelectorAll('[data-reveal]').forEach(n => obs.observe(n));
    return () => obs.disconnect();
  }, []);
  const item = issues[active];
  return <div className="nn-motion" ref={root}>
 <a className="nn-skip" href="#/feed">Skip to community feed</a>
 <header className="nn-nav"><a className="nn-logo" href="#/"><span>N<span>.</span></span><b>NammaNagara<small>THE CITY IS OURS.</small></b></a><nav className={menu ? 'nn-navlinks nn-open' : 'nn-navlinks'} aria-label="Main navigation"><a href="#/feed" onClick={() => setMenu(false)}>Community</a><a href="#/map" onClick={() => setMenu(false)}>City map</a><a href="#/analytics" onClick={() => setMenu(false)}>Insights</a></nav><a className="nn-outline" href={employee ? '#/gov-desk' : '#/feed'}>Open platform <ArrowUpRight size={16} /></a><button className="nn-menu" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button></header>
 <main>
 <section className="nn-hero"><div className="nn-hero-text"><div className="nn-eyebrow"><span className="nn-live" /> BENGALURU, INDIA <span> / </span> CIVIC PROTOTYPE</div><h1><span>Good cities</span><span>are built</span><span className="nn-accent">together<span className="nn-period">.</span></span></h1><p>Turn everyday frustrations into collective action. A more connected, accountable Bengaluru starts with you.</p><div className="nn-actions">{canPost && <button className="nn-primary" onClick={onPost ?? (() => {
              window.location.hash = '/feed';
            })}>Report an issue <Plus size={19} /></button>}<a href="#/feed" className="nn-textlink">Explore the community <ArrowRight size={17} /></a></div><div className="nn-note"><span>01 — 03</span><span>Community · Visibility · Accountability</span></div></div>
 <div className="nn-map" ref={map} onPointerMove={e => {
          if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5) * 14 + 'px');
          e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5) * 14 + 'px');
        }} onPointerLeave={() => {
          map.current?.style.setProperty('--mx', '0px');
          map.current?.style.setProperty('--my', '0px');
        }}>
 <div className="nn-map-top"><span><Activity size={16} /> CITY SIGNALS</span><span>ILLUSTRATIVE MAP</span></div>
 <div className="nn-map-layer"><svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="nn-grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="#a9e6d0" strokeOpacity=".08" /></pattern><radialGradient id="nn-glow"><stop stopColor="#4d9875" stopOpacity=".45" /><stop offset="1" stopColor="#142c26" stopOpacity="0" /></radialGradient></defs><rect width="600" height="600" fill="url(#nn-grid)" /><circle cx="310" cy="330" r="270" fill="url(#nn-glow)" /><g fill="none" stroke="#89b5a4" strokeOpacity=".24" strokeWidth="1.5">{Array.from({
                  length: 12
                }, (_, i) => <path key={i} d={'M-40 ' + (i * 54 - 80) + ' Q140 ' + (i * 54 + 30) + ' 280 ' + (i * 54 - 25) + ' T660 ' + (i * 54 + 15)} />)}{Array.from({
                  length: 10
                }, (_, i) => <path key={i} d={'M' + (i * 70 - 65) + ' -30 Q' + (i * 70 + 40) + ' 180 ' + (i * 70 - 10) + ' 320 T' + (i * 70 + 40) + ' 650'} />)}</g><g fill="none" stroke="#b6f3c3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="nn-trace" d="M-20 475L110 440 210 384 310 300 402 192 510 140 620 170" /><path className="nn-trace nn-trace2" d="M210 384L240 460 342 462 440 530 620 500" /></g><g fill="none" stroke="#95bfa7" strokeOpacity=".3"><circle cx="300" cy="300" r="180" /><circle cx="300" cy="300" r="240" /></g></svg></div>
 {issues.map((issue, i) => <button key={issue.name} className={'nn-pin ' + (i === active ? 'nn-selected' : '')} style={{
            left: issue.x + '%',
            top: issue.y + '%'
          }} onClick={() => setActive(i)} aria-label={issue.name} aria-pressed={i === active}><MapPin size={19} /></button>)}
 <div className="nn-signal" key={item.name}><div className="nn-signal-top"><span className="nn-signal-icon"><MapPin size={19} /></span><div><small>{item.place.toUpperCase()}</small><strong>{item.name}</strong></div></div><div className="nn-signal-bottom"><span><span className="nn-live" /> {item.state}</span><a href="#/map" aria-label="Open issue map"><ArrowUpRight size={20} /></a></div></div>
 <div className="nn-map-bottom"><span>12.9716° N · 77.5946° E</span><div>{issues.map((issue, i) => <button key={issue.name} aria-label={'Show ' + issue.name} aria-pressed={i === active} onClick={() => setActive(i)} className={i === active ? 'nn-current' : ''} />)}</div></div>
 </div></section>
 <section className="nn-statbar" aria-label="Sample data statistics" data-reveal><div><span>THE CITY IN NUMBERS</span><h2>Every voice counts.</h2></div>{counts.map((n, i) => <div key={i}><strong>{String(n).padStart(2, '0')}<em>.</em></strong><small>{['Sample reports', 'Areas represented', 'Marked complete'][i]}</small></div>)}</section>
 <section className="nn-features"><div className="nn-section-head" data-reveal><span className="nn-eyebrow">02 / YOUR CITY, REIMAGINED</span><h2>From a problem<br />to <em>possibility.</em></h2><p>Three ways to take part in a more transparent, community-driven city.</p></div><div className="nn-featuregrid">{features.map(({
            icon: Icon,
            n,
            title,
            body,
            link,
            href
          }) => <a className="nn-feature" href={href} key={n} data-reveal><div><Icon size={27} strokeWidth={1.6} /><small>{n} /</small></div><h3>{title}</h3><p>{body}</p><span>{link}<ArrowUpRight size={19} /></span></a>)}</div></section>
 <section className="nn-end" data-reveal><div><CheckCircle2 size={29} /><h2>Change begins<br />where you live.</h2><p>A better city is a shared responsibility.</p></div><a className="nn-primary" href="#/feed">Get involved <ArrowRight size={19} /></a></section>
 </main><footer className="nn-footer"><a href="#/" className="nn-logo"><span>N<span>.</span></span><b>NammaNagara</b></a><p>Independent frontend prototype. Sample data only. Not affiliated with government services.</p><a href={employee ? '#/gov-desk' : '#/employee-access'}>Employee demo <ArrowUpRight size={14} /></a></footer></div>;
};