import type { FormEvent } from 'react'
import { useRef, useState } from 'react'
import { Flag, X } from 'lucide-react'
import { useDialogBehavior } from '../hooks/useDialogBehavior'
import { errorMessage, reportComplaint } from '../lib/civicApi'

export default function ReportModal({ complaintId, onClose }: { complaintId: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null)
  const [reason, setReason] = useState<'spam' | 'inaccurate' | 'abusive' | 'other'>('inaccurate')
  const [details, setDetails] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useDialogBehavior(dialogRef, onClose, { disabled: working })

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setWorking(true)
    setError('')
    try {
      await reportComplaint(complaintId, reason, details)
      setSubmitted(true)
    } catch (submitError) {
      setError(errorMessage(submitError, 'Could not submit this report.'))
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="modal-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget && !working) onClose() }}>
      <section ref={dialogRef} className="utility-modal modal-surface" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div className="modal-topline">
          <div><span className="eyebrow">Community safety</span><h2 id="report-title"><Flag size={18} />Report complaint</h2></div>
          <button className="icon-button" onClick={onClose} disabled={working} aria-label="Close report dialog"><X size={18} /></button>
        </div>
        {submitted ? (
          <div className="success-note" role="status">Thanks. Your report is now available for admin review.</div>
        ) : (
          <form className="grievance-form" onSubmit={(event) => void submit(event)}>
            <label className="form-field">
              <span>Reason</span>
              <select value={reason} onChange={(event) => setReason(event.target.value as typeof reason)}>
                <option value="inaccurate">Inaccurate information</option>
                <option value="spam">Spam</option>
                <option value="abusive">Abusive content</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="form-field">
              <span>Details (optional)</span>
              <textarea rows={3} maxLength={1000} value={details} onChange={(event) => setDetails(event.target.value)} />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="quiet-button" onClick={onClose} disabled={working}>Cancel</button>
              <button type="submit" className="primary-button" disabled={working}>{working ? 'Sending…' : 'Send report'}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
