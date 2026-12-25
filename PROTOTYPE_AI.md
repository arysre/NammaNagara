# Fictional prototype Gemini

Enable only on a fictional-data prototype. Free-form civic queries (including multilingual text and typos) are supported; there is no vocabulary allowlist. Gemini may provide labelled general guidance without matching records. Known identifiers block external processing; contact redaction and filtering are best-effort, not anonymization guarantees. Names, addresses or sensitive facts in arbitrary languages may evade detection. Do not use for real citizen conversations without a suitable privacy basis.

Approved fictional snapshots remain server-controlled via exact SHA-256 fingerprints. Queries cannot opt records into processing. Status notes are excluded. Moderation never publishes automatically. Flags, exhausted budgets and failed providers use deterministic fallback. Existing model configuration is reused.

## PowerShell configuration and deployment (run only after review)

Create `fictional-records.json` containing an array of reviewed fictional rows with fields `id`, `title`, `description`, `category_id`, `status`. Export only the records you have independently verified as fictional. Never include credentials. The commands below approve exact snapshots; changing text requires renewed review. All valid workflow status snapshots are included for retrieval so normal status updates keep working.

```powershell
$rows = Get-Content -Raw .\fictional-records.json | ConvertFrom-Json
$hashes = foreach ($row in $rows) {
  $snapshots = @()
  foreach ($status in @('open','acknowledged','in_progress','resolved','closed')) {
    $snapshots += ,@($row.id,$row.title,$row.category_id,$status)
  }
  $snapshots += ,@($row.title,$row.description,$row.category_id)
  foreach ($snapshot in $snapshots) {
    $json = ConvertTo-Json -InputObject $snapshot -Compress -Depth 5
    $sha = [Security.Cryptography.SHA256]::Create()
    try { ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($json)))).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
  }
}
supabase secrets set "ENABLE_PROTOTYPE_AI=true" "ENABLE_GEMINI_CHAT=true" "ENABLE_GEMINI_MODERATION=true" "PROTOTYPE_FIXTURE_HASHES=$($hashes -join ',')"
# Reuse the existing GEMINI_API_KEY secret. No key needs to be printed or supplied again.
supabase functions deploy civic-chat
supabase functions deploy moderate-complaint
```

Run against the intended already-linked project only. JSON escaping must match JavaScript JSON.stringify: use ordinary fictional text without HTML-sensitive characters escaped differently by PowerShell, or compute fingerprints with Node for exact parity. Missing/mismatched fingerprints safely exclude a record. No migrations are needed. Disable with `supabase secrets set ENABLE_PROTOTYPE_AI=false`.

No live provider or production testing was performed. Automated tests use mocked responses. Browser and multilingual answer quality still require an operator walkthrough after deployment.
