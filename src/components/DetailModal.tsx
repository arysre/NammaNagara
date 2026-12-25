import type { CloseProps, Report } from '../types'
import { useRef } from 'react'
import { Check, Clock3, X } from 'lucide-react'
import { useDialogBehavior } from '../hooks/useDialogBehavior'
import { formatRelative, statusLabel } from './PostCard'

const displayDate = (date: string) => new Date(date).toLocaleString('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export default function DetailModal({ post, onClose }: CloseProps & { post: Report }) {
  const dialogRef = useRef<HTMLElement>(null)
  useDialogBehavior(dialogRef, onClose)
  const statuses = post.timeline
  const resolved = post.status === 'resolved'
  const rejected = post.status === 'rejected'
  return (
    <div className="modal-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="detail-modal modal-surface" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="modal-topline">
          <div>
            <span className="eyebrow">{post.wardName || 'Ward not assigned'} · {post.categoryName}</span>
            <h2 id="detail-title">{post.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close complaint detail"><X size={18} /></button>
        </div>
        <div className="detail-subline">
          <span className={`status-chip status-${post.status.replaceAll('_', '-')}`}>{statusLabel(post.status)}</span>
          <span className="mono-meta">Posted {formatRelative(post.createdAt)}</span>
        </div>
        {post.moderationStatus !== 'approved' && (
          <p className="moderation-state" role="status">
            {post.moderationStatus === 'held'
              ? 'This complaint is held for admin review and is not public.'
              : post.moderationStatus === 'rejected'
                ? 'This complaint was rejected during moderation and is not public.'
                : 'This complaint is waiting for moderation and is not public.'}
          </p>
        )}
        <p className="detail-body">{post.description}</p>
        {post.photoUrl && <img className="detail-photo" src={post.photoUrl} alt="Photo attached to this complaint" />}
        <section className="timeline-section">
          <h3><Clock3 size={15} />Status history</h3>
          {statuses.length ? (
            <ol className="status-history">
              {statuses.map((entry) => (
                <li key={entry.id}>
                  <span className="timeline-dot"><Check size={10} /></span>
                  <div>
                    <strong>{statusLabel(entry.status)}</strong>
                    <time dateTime={entry.created_at}>{displayDate(entry.created_at)}</time>
                    {entry.note && <p>{entry.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="fine-print">{resolved || rejected ? 'No status history is available.' : 'No status updates have been recorded yet.'}</p>}
        </section>
        <p className="fine-print">This is a resident report. It has not been submitted to or acknowledged by a government service.</p>
      </section>
    </div>
  )
}
