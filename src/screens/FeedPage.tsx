import type { OpenReport } from '../types'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, FilePlus2, MapPin, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { fetchFeedStats, type FeedStats } from '../lib/civicApi'
import PostCard from '../components/PostCard'

export default function FeedPage({
  onOpenPost,
  onPost,
  onFilters,
}: {
  onOpenPost: OpenReport
  onPost: () => void
  onFilters: () => void
}) {
  const { posts, loading, isConfigured, feedError, total, hasMore, loadMore, user, profile, postsVersion } = useApp()
  const [stats, setStats] = useState<FeedStats | null>(null)

  useEffect(() => {
    if (!isConfigured) {
      setStats(null)
      return
    }
    let active = true
    void fetchFeedStats()
      .then((data) => { if (active) setStats(data) })
      .catch(() => { if (active) setStats(null) })
    return () => { active = false }
  }, [isConfigured, postsVersion, user?.id])

  return (
    <section className="feed-column">
      <div className="feed-heading">
        <div>
          <span className="eyebrow">Bengaluru · resident reports</span>
          <h1>Community feed</h1>
          <p>Reports are public after moderation. NammaNagara does not submit them to a government service.</p>
        </div>
        <button className="primary-button mobile-post-button" onClick={onPost}><FilePlus2 size={15} />Post</button>
      </div>
      <div className="feed-overview">
        <span><MapPin size={15} />{total} published reports</span>
        <Link to="/map">Explore the map <ArrowUpRight size={14} /></Link>
      </div>
      {stats && (
        <div className="feed-stats-strip" aria-label="Published complaint status summary">
          <div><strong className="stat-open">{stats.open}</strong><span>Open</span></div>
          <div><strong className="stat-ack">{stats.acknowledged}</strong><span>Acknowledged</span></div>
          <div><strong className="stat-prog">{stats.in_progress}</strong><span>In progress</span></div>
          <div><strong className="stat-res">{stats.resolved}</strong><span>Resolved</span></div>
        </div>
      )}
      <div className="feed-toolbar">
        <span>{posts.length} of {total} complaints</span>
        <button className="quiet-button filter-trigger" onClick={onFilters}><SlidersHorizontal size={15} />Filters</button>
      </div>
      {isConfigured && feedError && <div className="form-error" role="alert">{feedError}</div>}
      {loading && !posts.length && <div className="screen-loading" role="status">Loading complaints…</div>}
      {posts.length > 0 && <div className="post-list">{posts.map((post) => <PostCard key={post.id} post={post} onOpen={onOpenPost} />)}</div>}
      {!loading && !posts.length && !feedError && (
        <div className="empty-state">
          <div className="empty-icon"><SlidersHorizontal size={20} /></div>
          <h2>No complaints to show</h2>
          <p>{user && profile?.adult_confirmed_at ? 'Your reports appear under My reports while they await review.' : 'Try different filters, or sign in and submit the first report.'}</p>
        </div>
      )}
      {hasMore && <div className="pagination-actions"><button className="quiet-button" onClick={() => void loadMore()} disabled={loading}>{loading ? 'Loading…' : 'Load more'}</button></div>}
    </section>
  )
}
