import type { KeyboardEvent, MouseEvent } from 'react'
import type { ComplaintStatus, FiltersState, OpenReport, Report } from '../types'
import { Flag, Share2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import ReportModal from './ReportModal'

export function formatRelative(dateString: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(dateString).getTime()) / 60000))
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export function statusLabel(status: ComplaintStatus) {
  return {
    open: 'Open',
    acknowledged: 'Acknowledged',
    in_progress: 'In progress',
    resolved: 'Resolved',
    rejected: 'Rejected',
  }[status]
}

export function filterAndSortPosts(posts: Report[], filters: FiltersState) {
  const query = filters.query.trim().toLowerCase()
  return posts.filter((post) => {
    return (filters.ward === 'all' || filters.ward === post.wardId)
      && (filters.category === 'all' || filters.category === post.categoryId)
      && (filters.status === 'all' || filters.status === post.status)
      && (!query || `${post.title} ${post.description}`.toLowerCase().includes(query))
  })
}

export default function PostCard({ post, onOpen }: { post: Report; onOpen: OpenReport }) {
  const { user } = useApp()
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const [reportOpen, setReportOpen] = useState(false)

  const stop = (event: MouseEvent<HTMLDivElement>) => event.stopPropagation()
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(post)
    }
  }
  const share = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    const url = `${window.location.origin}${window.location.pathname}#/feed?post=${encodeURIComponent(post.id)}`
    try {
      if (navigator.share) await navigator.share({ title: post.title, url })
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
      else throw new Error('Sharing is not available in this browser.')
      setNotice('Link ready')
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setNotice('Could not share')
    }
    window.setTimeout(() => setNotice(''), 2200)
  }
  const report = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (!user) {
      navigate(`/auth?next=${encodeURIComponent(`/feed?post=${post.id}`)}`)
      return
    }
    setReportOpen(true)
  }

  return (
    <>
      <article
        className="post-card"
        onClick={() => onOpen(post)}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        aria-label={`Open complaint: ${post.title}`}
      >
        <div className="post-first-row">
          <span className="avatar avatar-sage" aria-hidden="true">R</span>
          <div className="author-block">
            <strong>Resident report</strong>
            <span>{post.wardName || 'Ward not assigned'}</span>
          </div>
          <span className={`status-chip status-${post.status.replaceAll('_', '-')}`}>{post.moderationStatus === 'pending' ? 'Awaiting review' : post.moderationStatus === 'held' ? 'Held for review' : statusLabel(post.status)}</span>
        </div>
        <div className="post-meta">
          <span className="mono-meta">{formatRelative(post.createdAt)}</span>
          <span className="meta-divider" />
          <span className="department-chip">{post.categoryName}</span>
        </div>
        <h3>{post.title}</h3>
        <p className="post-body">{post.description}</p>
        {post.photoUrl && (
          <div className="post-image-placeholder uploaded-media">
            <img src={post.photoUrl} alt="Photo attached to this complaint" loading="lazy" />
          </div>
        )}
        {post.moderationStatus === 'approved' && <div className="post-actions" onClick={stop}>
          <button className="action-button" onClick={share} aria-label="Share complaint"><Share2 size={15} /><span>{notice || 'Share'}</span></button>
          <button className="action-button" onClick={report} aria-label="Report complaint"><Flag size={15} /><span>Report</span></button>
        </div>}
      </article>
      {reportOpen && <ReportModal complaintId={post.id} onClose={() => setReportOpen(false)} />}
    </>
  )
}
