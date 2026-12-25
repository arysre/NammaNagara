import { similarityInputError } from '../../supabase/functions/_shared/similarity'
import type { FormEvent } from 'react'
import type { Coordinates, SimilarComplaint } from '../types'
import { FileImage, LoaderCircle, MapPin, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { useDialogBehavior } from '../hooks/useDialogBehavior'
import { errorMessage, findSimilarComplaints, submitComplaint } from '../lib/civicApi'
import { compressAndStripImage } from '../lib/image'
import MapPinPicker from './MapPinPicker'
import { statusLabel } from './PostCard'
import type { CloseProps } from '../types'

export default function GrievanceModal({ onClose }: CloseProps) {
  const { categories, profile, refreshPosts } = useApp()
  const dialogRef = useRef<HTMLElement>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [checking, setChecking] = useState(false)
  const [similarLoading, setSimilarLoading] = useState(false)
  const [similar, setSimilar] = useState<SimilarComplaint[]>([])
  const [similarError, setSimilarError] = useState('')
  const [checkedKey, setCheckedKey] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<'approved' | 'held' | 'pending' | 'rejected' | null>(null)
  useDialogBehavior(dialogRef, onClose, { disabled: checking })

  const currentKey = useMemo(
    () => `${categoryId}\u0000${title.trim()}\u0000${description.trim()}`,
    [categoryId, description, title],
  )

  useEffect(() => {
    if (!photo) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(photo)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const preparePhoto = async (file: File | null) => {
    setPhoto(null)
    setError('')
    if (!file) return
    try {
      setPhoto(await compressAndStripImage(file))
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not process this photo.')
    }
  }

  const checkSimilar = async () => {
    const validationError = similarityInputError(title, description, categoryId)
    if (validationError) {
      setCheckedKey('')
      setSimilarError(validationError)
      return
    }
    setCheckedKey('')
    setSimilarLoading(true)
    setSimilarError('')
    setSimilar([])
    try {
      setSimilar(await findSimilarComplaints(title, description, categoryId))
      setCheckedKey(currentKey)
    } catch (similarCheckError) {
      setSimilarError(similarCheckError instanceof Error
        ? similarCheckError.message
        : 'Similarity search is unavailable. Try again before submitting.')
    } finally {
      setSimilarLoading(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!profile?.adult_confirmed_at) {
      setError('Confirm that you are 18 or older before posting.')
      return
    }
    if (!coordinates) {
      setError('Choose a location on the map.')
      return
    }
    if (checkedKey !== currentKey) {
      setError('Check for similar complaints before submitting.')
      return
    }
    setError('')
    setChecking(true)
    try {
      await submitComplaint({
        title,
        description,
        categoryId,
        latitude: coordinates[0],
        longitude: coordinates[1],
        photo: photo || undefined,
      })
      setResult('pending')
      await refreshPosts()
    } catch (submitError) {
      setError(errorMessage(submitError, 'Could not submit this complaint.'))
    } finally {
      setChecking(false)
    }
  }

  if (!profile?.adult_confirmed_at) {
    return (
      <div className="modal-scrim">
        <section ref={dialogRef} className="form-modal modal-surface" role="dialog" aria-modal="true" aria-labelledby="grievance-title">
          <div className="modal-topline"><h2 id="grievance-title">Age confirmation required</h2><button className="icon-button" onClick={onClose} aria-label="Close form"><X size={18} /></button></div>
          <p>Sign in and confirm that you are at least 18 years old to submit a complaint.</p>
          <Link className="primary-button" to="/auth?next=%2Ffeed" onClick={onClose}>Confirm age</Link>
        </section>
      </div>
    )
  }

  return (
    <div className="modal-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget && !checking) onClose() }}>
      <section ref={dialogRef} className="form-modal modal-surface" role="dialog" aria-modal="true" aria-labelledby="grievance-title">
        <div className="modal-topline">
          <div><span className="eyebrow">Resident submission</span><h2 id="grievance-title">Post a complaint</h2></div>
          <button className="icon-button" onClick={onClose} disabled={checking} aria-label="Close form"><X size={18} /></button>
        </div>
        {result ? (
          <div className="submission-result">
            <h3>Complaint submitted</h3>
            <p>{result === 'approved'
              ? 'Moderation approved this report. It is now visible in the public feed.'
              : result === 'held'
                ? 'The report is held for admin review and is not public yet.'
                : result === 'rejected'
                  ? 'The report was rejected during moderation and is not public.'
                  : 'The report is waiting for admin review and is not public yet.'}</p>
            <p className="fine-print">No government agency has received this complaint.</p>
            <div className="modal-actions"><Link className="quiet-button" to="/profile" onClick={onClose}>View in My reports</Link><button className="primary-button" onClick={onClose}>Done</button></div>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="grievance-form">
            <label className="form-field">
              <span>Title</span>
              <input required minLength={5} maxLength={120} value={title} disabled={similarLoading} onChange={(event) => { setTitle(event.target.value); setCheckedKey('') }} placeholder="Describe the issue briefly" />
            </label>
            <label className="form-field">
              <span>Description</span>
              <textarea required minLength={10} rows={4} maxLength={5000} value={description} disabled={similarLoading} onChange={(event) => { setDescription(event.target.value); setCheckedKey('') }} placeholder="Add details that help explain the problem." />
            </label>
            <label className="form-field">
              <span>Category</span>
              <select required value={categoryId} disabled={similarLoading} onChange={(event) => { setCategoryId(event.target.value); setCheckedKey('') }}>
                <option value="" disabled>Select a category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <section className="pin-section" aria-label="Complaint location">
              <div><strong>Map pin</strong><span>Tap the map to set the complaint location.</span></div>
              <MapPinPicker coordinates={coordinates} onPick={setCoordinates} />
              {coordinates && <p className="fine-print">Selected: {coordinates[0].toFixed(5)}, {coordinates[1].toFixed(5)}</p>}
              <p className="fine-print"><MapPin size={13} /> Ward assignment uses official boundary data. No official boundaries are loaded yet, so the ward will remain unassigned.</p>
            </section>
            <label className="upload-control">
              <FileImage size={17} />
              <span>{photo ? photo.name : 'Add an optional photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void preparePhoto(event.target.files?.[0] || null)} />
            </label>
            {previewUrl && <div className="upload-preview"><img src={previewUrl} alt="Compressed photo preview with metadata removed" /></div>}
            <p className="fine-print">In the browser, photos are resized, converted to JPEG, and re-encoded to remove EXIF metadata before upload. Maximum uploaded size: 5 MB.</p>
            <div className="similar-box">
              <strong>Similar complaints</strong>
              {checkedKey === currentKey && similar.length
                ? similar.map((item) => <div className="similar-item" key={item.id}><span>{item.title}</span><span className="status-chip">{statusLabel(item.status)}</span></div>)
                : <p>{similarLoading ? 'Searching complaint records...' : similarError ? 'Similarity search has not completed successfully.' : checkedKey === currentKey ? 'No close matching complaints found in the records.' : 'Check existing reports before submitting.'}</p>}
              {similarError && <p className="form-error" role="alert">{similarError}</p>}
              <button type="button" className="quiet-button" onClick={() => void checkSimilar()} disabled={similarLoading || checking}>
                {similarLoading ? 'Checking…' : 'Check for similar complaints'}
              </button>
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="moderation-note"><MapPin size={14} />This site is independent. Reports are not sent to government. Similarity checks run on our Supabase backend. If an admin requests an AI recommendation, redacted text is sent to an AI service (human approval is always required); redaction is best-effort, so do not include names, contact details, or account IDs.</div>
            <div className="modal-actions">
              <button type="button" className="quiet-button" onClick={onClose} disabled={checking}>Cancel</button>
              <button type="submit" className="primary-button" disabled={checking || similarLoading || !title.trim() || !description.trim() || !categoryId || !coordinates || checkedKey !== currentKey}>
                {checking ? <><LoaderCircle className="spin" size={15} />Submitting…</> : 'Submit complaint'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
