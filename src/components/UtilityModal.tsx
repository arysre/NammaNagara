import { X } from 'lucide-react'

export function AboutDialog() {
  return (
    <dialog className="about-dialog" id="about-modal">
      <div className="modal-topline">
        <div><span className="eyebrow">Project note</span><h2>About NammaNagara</h2></div>
        <form method="dialog"><button className="icon-button" aria-label="Close about"><X size={18} /></button></form>
      </div>
      <p>NammaNagara is an independent civic reporting service for Bengaluru. It is not affiliated with or integrated into any government agency.</p>
      <p>Reports are resident submissions, and a visible status reflects only records on this site. No complaint is forwarded to the government or guaranteed an official response.</p>
      <p>Ward assignment is unavailable until an official ward-boundary dataset is added.</p>
      <p><a href="#/privacy" onClick={(event) => { event.preventDefault(); (event.currentTarget.closest('dialog') as HTMLDialogElement | null)?.close(); window.location.hash = '#/privacy' }}>Read the privacy notice</a></p>
      <form method="dialog"><button className="primary-button">Close</button></form>
    </dialog>
  )
}
