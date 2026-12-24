import { useCallback, useEffect, useState } from 'react'
import { Check, Flag, ShieldAlert } from 'lucide-react'
import type { ComplaintStatus, Report, ReportFlag } from '../types'
import {
  fetchAdminQueue,
  markReportReviewed,
  reviewComplaintWithAI,
  updateComplaintStatus,
  updateModeration,
} from '../lib/civicApi'
import { statusLabel } from '../components/PostCard'
import { useApp } from '../context/AppContext'
import { formatRelative } from '../components/PostCard'

interface AdminQueue {
  complaints: Report[]
  reports: ReportFlag[]
  reportedComplaints: Report[]
  publishedComplaints: Report[]
}

const nextStatuses: ComplaintStatus[] = ['open', 'acknowledged', 'in_progress', 'resolved']

export default function AdminPage() {
  const { refreshPosts } = useApp()
  const [queue, setQueue] = useState<AdminQueue>({ complaints: [], reports: [], reportedComplaints: [], publishedComplaints: [] })
  const [loading, setLoading] = useState(true)
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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

  const runAction = async (id: string, action: () => Promise<void | string>, success: string) => {
    setWorkingId(id)
    setError('')
    setNotice('')
    let actionError = ''
    let actionNotice = success
    try {
      try {
        const result = await action()
        if (typeof result === 'string') actionNotice = result
      } catch (caughtError) {
        actionError = caughtError instanceof Error ? caughtError.message : 'The admin action failed.'
      }
      await loadQueue()
      await refreshPosts()
      if (actionError) {
        setError(actionError)
      } else {
        setNotice(actionNotice)
      }
    } finally {
      setWorkingId('')
    }
  }

  const reportTitles = new Map(queue.reportedComplaints.map((complaint) => [complaint.id, complaint.title]))

  return (
    <section className="screen-column">
      <div className="page-heading">
        <span className="eyebrow">Admin-only · database role verified</span>
        <h1>Review queue</h1>
        <p>Only accounts with the admin role can read reports or change moderation and status.</p>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status"><Check size={15} />{notice}</div>}
      {loading && <div className="screen-loading" role="status">Loading review queue…</div>}
      {!loading && (
        <>
          <section className="admin-section">
            <div className="admin-section-heading"><div><span className="eyebrow">Moderation</span><h2><ShieldAlert size={16} />Complaints awaiting review</h2></div><span className="gov-count">{queue.complaints.length}</span></div>
            {!queue.complaints.length && <div className="empty-state compact-empty"><h2>No complaints to review</h2><p>New and held submissions will appear here.</p></div>}
            <div className="gov-list">
              {queue.complaints.map((complaint) => (
                <article className="gov-card" key={complaint.id}>
                  <div className="gov-card-top">
                    <div><span className="eyebrow">{complaint.categoryName} · {complaint.wardName || 'Ward not assigned'}</span><h2>{complaint.title}</h2></div>
                    <span className="status-chip">{complaint.moderationStatus === 'held' ? 'Held' : 'Pending'}</span>
                  </div>
                  <p>{complaint.description}</p>
                  {complaint.photoUrl && <img className="admin-photo" src={complaint.photoUrl} alt="Complaint attachment for review" />}
                  <div className="gov-card-footer">
                    <span>{formatRelative(complaint.createdAt)}</span>
                    <div className="gov-actions">
                      <button className="quiet-button" disabled={workingId === complaint.id} onClick={() => void runAction(
                        complaint.id,
                        async () => {
                          const status = await reviewComplaintWithAI(complaint.id, complaint.updatedAt)
                          return status === 'approved'
                            ? 'AI review approved and published the complaint.'
                            : 'AI review kept the complaint in the admin queue.'
                        },
                        'AI review complete.',
                      )}>AI review</button>
                      <button className="quiet-button" disabled={workingId === complaint.id} onClick={() => {
                        if (window.confirm('Reject this complaint? It will be removed from the review queue and will not be published.')) {
                          void runAction(complaint.id, () => updateModeration(complaint.id, 'rejected', complaint.updatedAt), 'Complaint rejected.')
                        }
                      }}>Reject</button>
                      <button className="primary-button" disabled={workingId === complaint.id} onClick={() => void runAction(complaint.id, () => updateModeration(complaint.id, 'approved', complaint.updatedAt), 'Complaint approved and published.')}>Approve</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="admin-section">
            <div className="admin-section-heading"><div><span className="eyebrow">Community flags</span><h2><Flag size={16} />Reports on published complaints</h2></div><span className="gov-count">{queue.reports.length}</span></div>
            {!queue.reports.length && <div className="empty-state compact-empty"><h2>No open reports</h2><p>Resident-submitted flags will appear here.</p></div>}
            <div className="gov-list">
              {queue.reports.map((report) => (
                <article className="gov-card" key={report.id}>
                  <div className="gov-card-top">
                    <div><span className="eyebrow">{report.reason} · {formatRelative(report.created_at)}</span><h2>{reportTitles.get(report.complaint_id) || 'Complaint unavailable'}</h2></div>
                  </div>
                  {report.details && <p>{report.details}</p>}
                  <div className="gov-card-footer">
                    <span>Resident report · not verified</span>
                    <div className="gov-actions">
                      <button className="quiet-button" disabled={workingId === report.id} onClick={() => {
                        if (window.confirm('Remove this complaint from the public site?')) void runAction(report.id, async () => {
                          const reported = queue.reportedComplaints.find((complaint) => complaint.id === report.complaint_id)
                          await updateModeration(report.complaint_id, 'rejected', reported?.updatedAt)
                          await markReportReviewed(report.id)
                        }, 'Complaint removed.')
                      }}>Remove complaint</button>
                      <button className="primary-button" disabled={workingId === report.id} onClick={() => void runAction(report.id, () => markReportReviewed(report.id), 'Flag marked reviewed.')}>Mark reviewed</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="admin-section">
            <div className="admin-section-heading"><div><span className="eyebrow">Published complaint statuses</span><h2>Status updates</h2></div></div>
            <div className="gov-list">
              {queue.publishedComplaints.map((complaint) => (
                <article className="gov-card" key={complaint.id}>
                  <div className="gov-card-top"><div><span className="eyebrow">{complaint.categoryName}</span><h2>{complaint.title}</h2></div><span className={`status-chip status-${complaint.status.replaceAll('_', '-')}`}>{statusLabel(complaint.status)}</span></div>
                  <div className="gov-card-footer">
                    <label className="admin-status-select"><span>Set status</span><select value={complaint.status} onChange={(event) => {
                      const status = event.target.value as ComplaintStatus
                      void runAction(complaint.id, () => updateComplaintStatus(complaint.id, status), `Status changed to ${statusLabel(status)}.`)
                    }}>{nextStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
                  </div>
                </article>
              ))}
            </div>
            {queue.publishedComplaints.length === 100 && <p className="fine-print">Showing the 100 most recent published complaints.</p>}
          </section>
        </>
      )}
    </section>
  )
}
