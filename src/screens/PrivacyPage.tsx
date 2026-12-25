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
        <li>
          When you upload through the website, your browser resizes and re-encodes the photo as JPEG to remove
          EXIF metadata before upload. Direct uploads made outside the browser interface would bypass this
          client-side step; server-side EXIF stripping is not currently enabled.
        </li>
        <li>Reports you flag and any 18+ confirmation are linked to your account so abuse can be limited to one report per resident per complaint.</li>
        <li>Short-lived rolling rate-limit timestamps (complaint submissions, report flags, and search/account-deletion requests) used only for abuse prevention.</li>
      </ul>

      <h2 className="section-title section-title-spaced">What is public</h2>
      <p>
        Once a report is approved by a human administrator, its title, description, category, map pin, photo, status and ward
        (when official ward boundaries are loaded) are visible to anyone on this site. Your email address,
        display name and account ID are never shown on public pages.
      </p>
      <p>Reports awaiting review are visible only to you and to admins. Reports are not sent to any government agency.</p>

      <h2 className="section-title section-title-spaced">Who processes the data</h2>
      <ul className="privacy-list">
        <li>Supabase hosts the database, sign-in, photo storage and server functions.</li>
        <li>GitHub Pages serves the static site files. Fonts (IBM Plex Sans and IBM Plex Mono) are self-hosted with the site, so no requests are sent to Google Fonts.</li>
        <li>OpenStreetMap tiles are loaded when you open a map.</li>
        <li>
          Complaint search uses Supabase&apos;s built-in embedding model and returns site records for authenticated users.
          Live queries, conversation history, complaints and status notes are not sent to Google Gemini.
          External AI summaries, translation and moderation are blocked pending an appropriate privacy basis
          and verified synthetic-data isolation. Configuring an API key or feature flag does not remove this block.
          Redaction and consent alone cannot protect information about other people. Any future external
          processing requires clear disclosure and explicit opt-in. The labelled Gemini demo buttons opt in to sending only fixed server-defined fictional questions and records to Google Gemini. Arbitrary input, history and live records are excluded. Automated AI tests use mocked responses;
          moderation remains recommendation-only with human approval required.
          Google&apos;s <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Gemini API terms</a> state
          that unpaid-service inputs and outputs may be used to improve products and reviewed by humans,
          and prohibit submitting personal, sensitive or confidential information.
        </li>
      </ul>

      <h2 className="section-title section-title-spaced">Deleting your account</h2>
      <p>
        Sign in, open <Link to="/profile">My reports</Link>, and use <strong>Delete my account</strong>. This
        permanently removes your account, your reports, their status history, your flags, your rolling
        rate-limit records, and your uploaded photos. Deletion cannot be undone.
      </p>
      <p>
        For any other privacy request, open an issue on the project&apos;s{' '}
        <a href="https://github.com/arysre/NammaNagara/issues" target="_blank" rel="noreferrer">GitHub repository</a>.
      </p>

      <p className="fine-print">NammaNagara is an independent community site for Bengaluru. It is not affiliated with a government agency.</p>
    </section>
  )
}
