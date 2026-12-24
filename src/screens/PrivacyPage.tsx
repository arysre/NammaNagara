import { Link } from 'react-router-dom'

export default function PrivacyPage() {
  return (
    <section className="screen-column privacy-screen">
      <div className="page-heading">
        <span className="eyebrow">Privacy notice</span>
        <h1>What NammaNagara stores about you</h1>
        <p>This notice explains what the site collects, who can see it, and how to delete it.</p>
      </div>

      <h2 className="section-title">What is stored</h2>
      <ul className="privacy-list">
        <li>Your account email address and display name, provided when you sign in through Supabase Auth.</li>
        <li>The timestamp of your 18+ confirmation. The site does not store your date of birth.</li>
        <li>The reports you submit: title, description, category, map coordinates, an optional photo, and the status history for that report.</li>
        <li>Photos are resized, re-encoded as JPEG, and uploaded without EXIF metadata.</li>
        <li>Reports you flag and any 18+ confirmation are linked to your account so abuse can be limited to one report per resident per complaint.</li>
      </ul>

      <h2 className="section-title section-title-spaced">What is public</h2>
      <p>
        Once a report is approved by an admin, its title, description, category, map pin, photo, status and ward
        (when official ward boundaries are loaded) are visible to anyone on this site. Your email address,
        display name and account ID are never shown on public pages.
      </p>
      <p>Reports awaiting review are visible only to you and to admins. Reports are not sent to any government agency.</p>

      <h2 className="section-title section-title-spaced">Who processes the data</h2>
      <ul className="privacy-list">
        <li>Supabase hosts the database, sign-in, photo storage and server functions.</li>
        <li>GitHub Pages serves the static site files.</li>
        <li>OpenStreetMap tiles are loaded when you open a map.</li>
        <li>
          If an admin runs AI moderation, the report text is sent to Google Gemini after best-effort redaction of
          emails, phone numbers, account IDs and likely names. Similar-complaint and chatbot embeddings are
          computed by Supabase's own embedding model after contact details are redacted.
        </li>
      </ul>

      <h2 className="section-title section-title-spaced">Deleting your account</h2>
      <p>
        Sign in, open <Link to="/profile">My reports</Link>, and use <strong>Delete my account</strong>. This
        permanently removes your account, your reports, their status history, your flags and your uploaded
        photos. Deletion cannot be undone.
      </p>
      <p>
        For any other privacy request, open an issue on the project's{' '}
        <a href="https://github.com/arysre/NammaNagara/issues" target="_blank" rel="noreferrer">GitHub repository</a>.
      </p>

      <p className="fine-print">NammaNagara is an independent community site for Bengaluru. It is not affiliated with a government agency.</p>
    </section>
  )
}
