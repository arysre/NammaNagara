import { useCallback, useEffect, useState } from 'react'
import { Check, Flag, ShieldAlert } from 'lucide-react'
import type { AIReviewResult, ComplaintStatus, Report, ReportFlag } from '../types'
import {
  adminRejectReportedComplaint,
  fetchAdminPendingPage,
  fetchAdminPublishedPage,
  fetchAdminQueue,
  fetchAdminReportsPage,
  markReportReviewed,
  reindexComplaint,
  reviewComplaintWithAI,
  updateComplaintStatus,
  updateModeration,
} from '../lib/civicApi'
import { formatRelative, statusLabel } from '../components/PostCard'
import { useApp } from '../context/AppContext'

interface AdminQueue {
  complaints: Report[]
  pendingTotal: number
  reports: ReportFlag[]
  reportsTotal: number
  reportedComplaints: Report[]
  publishedComplaints: Report[]
  publishedTotal: number
}

const initialQueue: AdminQueue = {
  complaints: [],
  pendingTotal: 0,
  reports: [],
  reportsTotal: 0,
  reportedComplaints: [],
  publishedComplaints: [],
  publishedTotal: 0,
}

const nextStatuses: ComplaintStatus[] = ['open', 'acknowledged', 'in_progress', 'resolved']

function recommendationSummary(result: AIReviewResult) {
  if (!result.configured) {
    return 'External AI moderation is disabled for live records. Review this complaint manually before approving or rejecting.'
  }
  if (result.unavailable) {
    return 'AI service was unavailable. Review this complaint manually before approving or rejecting.'
  }
  if (result.recommendation === 'recommend_approve') {
    return 'AI recommendation: Looks like a routine civic report. Human approval is still required before publishing.'
  }
  const flagList = result.flags.length ? ` (${result.flags.join(', ').replaceAll('_', ' ')})` : ''
  return `AI recommendation: Careful review suggested${flagList}. Human approval is still required before publishing.`
}

export default function AdminPage() {
  const { refreshPosts } = useApp()
  const [queue, setQueue] = useState<AdminQueue>(initialQueue)
  const [recommendations, setRecommendations] = useState<Record<string, AIReviewResult>>({})
  const [indexingFailedIds, setIndexingFailedIds] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState('')
  const [workingId, setWorkingId] = useState('')
  const [workingComplaintId, setWorkingComplaintId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [warning, setWarning] = useState('')

  const loadQueue = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setQueue(await fetchAdminQueue())
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the admin review queue.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadQueue() }, [loadQueue])

  const runAction = async (
    id: string,
    action: () => Promise<void | { notice?: string; warning?: string; skipReload?: boolean }>,
    success: string,
    complaintId?: string,
  ) => {
    setWorkingId(id)
    setWorkingComplaintId(complaintId || '')
    setError('')
    setNotice('')
    setWarning('')
    let actionError = ''
    let actionNotice = success
    let actionWarning = ''
    let skipReload = false
    try {
      try {
        const result = await action()
        if (result) {
          if (result.notice) actionNotice = result.notice
          if (result.warning) actionWarning = result.warning
          if (result.skipReload) skipReload = true
        }
      } catch (caughtError) {
        actionError = caughtError instanceof Error ? caughtError.message : 'The admin action failed.'
      }
      if (!skipReload) {
        await loadQueue()
        await refreshPosts()
      }
      if (actionError) {
        setError(actionError)
      } else if (actionWarning) {
        setWarning(actionWarning)
      } else if (actionNotice) {
        setNotice(actionNotice)
      }
    } finally {
      setWorkingId('')
      setWorkingComplaintId('')
    }
  }

  const loadMorePending = async () => {
    setLoadingMore('pending')
    setError('')
    try {
      const next = await fetchAdminPendingPage(queue.complaints.length)
      setQueue((current) => ({
        ...current,
        complaints: [...current.complaints, ...next.items],
        pendingTotal: next.total,
      }))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load more pending complaints.')
    } finally {
      setLoadingMore('')
    }
  }

  const loadMoreReports = async () => {
    setLoadingMore('reports')
    setError('')
    try {
      const next = await fetchAdminReportsPage(queue.reports.length)
      setQueue((current) => {
        const merged = new Map(current.reportedComplaints.map((item) => [item.id, item]))
        for (const item of next.reportedComplaints) merged.set(item.id, item)
        return {
          ...current,
          reports: [...current.reports, ...next.reports],
          reportsTotal: next.total,
          reportedComplaints: [...merged.values()],
        }
      })
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load more reports.')
    } finally {
      setLoadingMore('')
    }
  }

  const loadMorePublished = async () => {
    setLoadingMore('published')
    setError('')
    try {
      const next = await fetchAdminPublishedPage(queue.publishedComplaints.length)
      setQueue((current) => ({
        ...current,
        publishedComplaints: [...current.publishedComplaints, ...next.items],
        publishedTotal: next.total,
      }))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load more published complaints.')
    } finally {
      setLoadingMore('')
    }
  }

  const reportedById = new Map(queue.reportedComplaints.map((complaint) => [complaint.id, complaint]))

  return (
    <section className="screen-column">
      <div className="page-heading">
        <span className="eyebrow">Admin-only · database role verified</span>
        <h1>Review queue</h1>
        <p>Only accounts with the admin role can read reports or change moderation and status. Human approval is always required before publication.</p>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {warning && <div className="moderation-state" role="status">{warning}</div>}
      {notice && <div className="success-note" role="status"><Check size={15} />{notice}</div>}
      {loading && <div className="screen-loading" role="status">Loading review queue…</div>}
      {!loading && (
        <>
          <section className="admin-section">
            <div className="admin-section-heading">
              <div><span className="eyebrow">Moderation</span><h2><ShieldAlert size={16} />Complaints awaiting review</h2></div>
              <span className="gov-count">{queue.complaints.length} / {queue.pendingTotal}</span>
            </div>
            {!queue.complaints.length && <div className="empty-state compact-empty"><h2>No complaints to review</h2><p>New and held submissions will appear here.</p></div>}
            <div className="gov-list">
              {queue.complaints.map((complaint) => {
                const recKey = `${complaint.id}:${complaint.updatedAt}`
                const recommendation = recommendations[recKey]
                const busy = workingId === complaint.id
                return (
                  <article className="gov-card" key={complaint.id}>
                    <div className="gov-card-top">
                      <div><span className="eyebrow">{complaint.categoryName} · {complaint.wardName || 'Ward not assigned'}</span><h2>{complaint.title}</h2></div>
                      <span className="status-chip">{complaint.moderationStatus === 'held' ? 'Held' : 'Pending'}</span>
                    </div>
                    <p>{complaint.description}</p>
                    {complaint.photoUrl && <a className="admin-photo-link" href={complaint.photoUrl} target="_blank" rel="noreferrer"><img className="admin-photo" src={complaint.photoUrl} alt={`Photograph for ${complaint.title}`} /><span>View full photograph (opens in a new tab)</span></a>}
                    {recommendation && (
                      <p className="moderation-state" role="status">{recommendationSummary(recommendation)}</p>
                    )}
                    <div className="gov-card-footer">
                      <span>{formatRelative(complaint.createdAt)}</span>
                      <div className="gov-actions">
                        <button className="quiet-button" disabled={busy} onClick={() => void runAction(
                          complaint.id,
                          async () => {
                            const result = await reviewComplaintWithAI(complaint.id, complaint.updatedAt)
                            setRecommendations((current) => ({ ...current, [recKey]: result }))
                            return { notice: recommendationSummary(result), skipReload: true }
                          },
                          'AI recommendation ready.',
                          complaint.id,
                        )}>AI recommendation</button>
                        <button className="quiet-button" disabled={busy} onClick={() => {
                          if (window.confirm('Reject this complaint? It will be removed from the review queue and will not be published.')) {
                            void runAction(complaint.id, async () => {
                              await updateModeration(complaint.id, 'rejected', complaint.updatedAt)
                              return { notice: 'Complaint rejected.' }
                            }, 'Complaint rejected.', complaint.id)
                          }
                        }}>Reject</button>
                        <button className="primary-button" disabled={busy} onClick={() => void runAction(complaint.id, async () => {
                          const outcome = await updateModeration(complaint.id, 'approved', complaint.updatedAt)
                          if (outcome.indexingFailed) {
                            setIndexingFailedIds((current) => ({ ...current, [complaint.id]: true }))
                            return {
                              warning: `Complaint was approved and published, but semantic indexing failed: ${outcome.indexError || 'try retrying indexing below.'}`,
                            }
                          }
                          setIndexingFailedIds((current) => {
                            const next = { ...current }
                            delete next[complaint.id]
                            return next
                          })
                          return { notice: 'Complaint approved and published.' }
                        }, 'Complaint approved and published.', complaint.id)}>Approve</button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
            {queue.complaints.length < queue.pendingTotal && (
              <div className="pagination-actions">
                <button className="quiet-button" disabled={loadingMore === 'pending'} onClick={() => void loadMorePending()}>
                  {loadingMore === 'pending' ? 'Loading…' : `Load more pending (${queue.pendingTotal - queue.complaints.length} remaining)`}
                </button>
              </div>
            )}
          </section>
          <section className="admin-section">
            <div className="admin-section-heading">
              <div><span className="eyebrow">Community flags</span><h2><Flag size={16} />Reports on published complaints</h2></div>
              <span className="gov-count">{queue.reports.length} / {queue.reportsTotal}</span>
            </div>
            {!queue.reports.length && <div className="empty-state compact-empty"><h2>No open reports</h2><p>Resident-submitted flags will appear here.</p></div>}
            <div className="gov-list">
              {queue.reports.map((report) => {
                const reported = reportedById.get(report.complaint_id)
                const busy = workingId === report.id || workingComplaintId === report.complaint_id
                return (
                  <article className="gov-card" key={report.id}>
                    <div className="gov-card-top">
                      <div><span className="eyebrow">{report.reason} · {formatRelative(report.created_at)}</span><h2>{reported?.title || 'Complaint unavailable'}</h2></div>
                    </div>
                    {report.details && <p>{report.details}</p>}
                    <div className="gov-card-footer">
                      <span>Resident report · not verified</span>
                      <div className="gov-actions">
                        <button className="quiet-button" disabled={busy || !reported} onClick={() => {
                          if (!reported) return
                          if (window.confirm('Remove this complaint from the public site and mark all open reports for it reviewed?')) {
                            void runAction(report.id, async () => {
                              const outcome = await adminRejectReportedComplaint(report.complaint_id, reported.updatedAt)
                              const countLabel = outcome.reportsResolved === 1
                                ? '1 open report marked reviewed.'
                                : `${outcome.reportsResolved} open reports marked reviewed.`
                              return { notice: `Complaint removed. ${countLabel}` }
                            }, 'Complaint removed.', report.complaint_id)
                          }
                        }}>Remove complaint</button>
                        <button className="primary-button" disabled={busy} onClick={() => void runAction(report.id, async () => {
                          await markReportReviewed(report.id)
                          return { notice: 'Flag marked reviewed.' }
                        }, 'Flag marked reviewed.', report.complaint_id)}>Mark reviewed</button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
            {queue.reports.length < queue.reportsTotal && (
              <div className="pagination-actions">
                <button className="quiet-button" disabled={loadingMore === 'reports'} onClick={() => void loadMoreReports()}>
                  {loadingMore === 'reports' ? 'Loading…' : `Load more reports (${queue.reportsTotal - queue.reports.length} remaining)`}
                </button>
              </div>
            )}
          </section>
          <section className="admin-section">
            <div className="admin-section-heading">
              <div><span className="eyebrow">Published complaint statuses</span><h2>Status updates</h2></div>
              <span className="gov-count">{queue.publishedComplaints.length} / {queue.publishedTotal}</span>
            </div>
            <div className="gov-list">
              {queue.publishedComplaints.map((complaint) => {
                const busy = workingId === complaint.id
                const needsReindex = Boolean(indexingFailedIds[complaint.id])
                return (
                  <article className="gov-card" key={complaint.id}>
                    <div className="gov-card-top">
                      <div><span className="eyebrow">{complaint.categoryName}</span><h2>{complaint.title}</h2></div>
                      <span className={`status-chip status-${complaint.status.replaceAll('_', '-')}`}>{statusLabel(complaint.status)}</span>
                    </div>
                    {needsReindex && <p className="moderation-state" role="status">Semantic indexing failed after approval. Retry indexing so this complaint appears in search.</p>}
                    <div className="gov-card-footer">
                      <label className="admin-status-select">
                        <span>Set status</span>
                        <select disabled={busy} value={complaint.status} onChange={(event) => {
                          const status = event.target.value as ComplaintStatus
                          void runAction(complaint.id, async () => {
                            await updateComplaintStatus(complaint.id, status, complaint.updatedAt)
                            return { notice: `Status changed to ${statusLabel(status)}.` }
                          }, `Status changed to ${statusLabel(status)}.`, complaint.id)
                        }}>
                          {nextStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                        </select>
                      </label>
                      {needsReindex && (
                        <div className="gov-actions">
                          <button className="quiet-button" disabled={busy} onClick={() => void runAction(complaint.id, async () => {
                            await reindexComplaint(complaint.id)
                            setIndexingFailedIds((current) => {
                              const next = { ...current }
                              delete next[complaint.id]
                              return next
                            })
                            return { notice: 'Complaint indexed for search.', skipReload: true }
                          }, 'Complaint indexed for search.', complaint.id)}>Retry indexing</button>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
            {queue.publishedComplaints.length < queue.publishedTotal && (
              <div className="pagination-actions">
                <button className="quiet-button" disabled={loadingMore === 'published'} onClick={() => void loadMorePublished()}>
                  {loadingMore === 'published' ? 'Loading…' : `Load more published (${queue.publishedTotal - queue.publishedComplaints.length} remaining)`}
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  )
}
