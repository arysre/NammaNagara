import { similarityInputError } from '../../supabase/functions/_shared/similarity'
import type {
  AIReviewResult,
  Category,
  ComplaintStatus,
  Coordinates,
  FiltersState,
  ModerationStatus,
  Profile,
  Report,
  ReportFlag,
  SimilarComplaint,
  StatusUpdate,
  Ward,
} from '../types'
import { requireSupabase } from './supabase'
import { escapeIlikePattern } from './validation'

const pageSize = 20
const mapLimit = 200
export const adminPageSize = 50
const feedColumns = 'id,category_id,category_name,ward_id,ward_name,title,description,location_geojson,photo_path,status,moderation_status,created_at,updated_at'

interface FeedRow {
  id: string
  category_id: string
  category_name: string
  ward_id: string | null
  ward_name: string | null
  title: string
  description: string
  location_geojson: { type?: string; coordinates?: unknown } | null
  photo_path: string | null
  status: ComplaintStatus
  moderation_status: ModerationStatus
  created_at: string
  updated_at: string
}

function coordinatesFromGeoJson(location: FeedRow['location_geojson']): Coordinates {
  const coordinates = location?.coordinates
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    throw new Error('A complaint returned an invalid map location.')
  }
  const longitude = Number(coordinates[0])
  const latitude = Number(coordinates[1])
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('A complaint returned an invalid map location.')
  }
  return [latitude, longitude]
}

async function signedPhotoUrls(rows: FeedRow[]) {
  const client = requireSupabase()
  const paths = [...new Set(rows.flatMap((row) => row.photo_path ? [row.photo_path] : []))]
  if (!paths.length) return new Map<string, string>()
  const { data, error } = await client.storage
    .from('complaint-photos')
    .createSignedUrls(paths, 3600)
  if (error) throw error
  return new Map(
    (data || []).flatMap((item) => item.path && item.signedUrl
      ? [[item.path, item.signedUrl] as const]
      : []),
  )
}

function mapRowWithoutPhotoUrl(row: FeedRow): Report {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    wardId: row.ward_id,
    wardName: row.ward_name,
    status: row.status,
    moderationStatus: row.moderation_status,
    coordinates: coordinatesFromGeoJson(row.location_geojson),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photoPath: row.photo_path,
    photoUrl: null,
    timeline: [],
  }
}

async function mapRows(rows: FeedRow[]): Promise<Report[]> {
  const urls = await signedPhotoUrls(rows)
  return rows.map((row) => ({
    ...mapRowWithoutPhotoUrl(row),
    photoUrl: row.photo_path ? urls.get(row.photo_path) || null : null,
  }))
}

export function errorMessage(error: unknown, fallback: string) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : fallback
}

export async function functionErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: unknown }).context
    if (context && typeof (context as Response).json === 'function') {
      try {
        const body = await (context as Response).json() as { error?: unknown }
        if (typeof body.error === 'string' && body.error) return body.error
      } catch {
        // Fall back to the generic error message below.
      }
    }
  }
  return errorMessage(error, fallback)
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await requireSupabase()
    .from('categories')
    .select('id,name')
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return data || []
}

export async function fetchWards(): Promise<Ward[]> {
  const { data, error } = await requireSupabase()
    .from('wards')
    .select('id,name,official_code')
    .order('name')
  if (error) throw error
  return data || []
}

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('id,display_name,role,adult_confirmed_at')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

function applyFeedFilters<T extends {
  eq: (column: string, value: string) => T
  ilike: (column: string, pattern: string) => T
}>(query: T, filters: FiltersState): T {
  let next = query
  if (filters.category !== 'all') next = next.eq('category_id', filters.category)
  if (filters.status !== 'all') next = next.eq('status', filters.status)
  if (filters.ward !== 'all') next = next.eq('ward_id', filters.ward)
  const search = filters.query.trim()
  if (search) next = next.ilike('search_text', `%${escapeIlikePattern(search)}%`)
  return next
}

export interface FeedStats {
  open: number
  acknowledged: number
  in_progress: number
  resolved: number
}

export async function fetchFeedStats(): Promise<FeedStats> {
  const client = requireSupabase()
  const statuses: (keyof FeedStats)[] = ['open', 'acknowledged', 'in_progress', 'resolved']
  const results = await Promise.all(
    statuses.map((status) =>
      client
        .from('complaint_feed')
        .select('id', { count: 'exact', head: true })
        .eq('moderation_status', 'approved')
        .eq('status', status),
    ),
  )
  for (const res of results) {
    if (res.error) throw res.error
  }
  return {
    open: results[0].count ?? 0,
    acknowledged: results[1].count ?? 0,
    in_progress: results[2].count ?? 0,
    resolved: results[3].count ?? 0,
  }
}

export async function fetchFeed(filters: FiltersState, page: number) {
  const client = requireSupabase()
  const baseQuery = client.from('complaint_feed')
    .select(feedColumns, { count: 'exact' })
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1)

  const { data, count, error } = await applyFeedFilters(baseQuery, filters)
  if (error) throw error
  return { items: await mapRows(data || []), total: count || 0 }
}

// Dedicated map fetch avoids paginating pins to 20 items and skips upfront
// signed photo URL generation; photos load on demand when a complaint opens.
export async function fetchMapComplaints(filters: FiltersState): Promise<{ items: Report[]; total: number; truncated: boolean }> {
  const client = requireSupabase()
  const baseQuery = client.from('complaint_feed')
    .select(feedColumns, { count: 'exact' })
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .limit(mapLimit)

  const { data, count, error } = await applyFeedFilters(baseQuery, filters)
  if (error) throw error
  const items = (data || []).map(mapRowWithoutPhotoUrl)
  const total = count ?? items.length
  return { items, total, truncated: total > items.length }
}

export async function fetchMyComplaints(): Promise<Report[]> {
  const { data, error } = await requireSupabase()
    .from('my_complaints')
    .select(feedColumns)
    .order('created_at', { ascending: false })
  if (error) throw error
  return mapRows(data || [])
}

export async function fetchComplaint(id: string): Promise<Report | null> {
  const { data, error } = await requireSupabase()
    .from('complaint_feed')
    .select(feedColumns)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? (await mapRows([data]))[0] : null
}

export async function fetchStatusHistory(id: string): Promise<StatusUpdate[]> {
  const { data, error } = await requireSupabase()
    .from('status_updates')
    .select('id,status,note,created_at')
    .eq('complaint_id', id)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function confirmAdult() {
  const { error } = await requireSupabase().rpc('confirm_adult')
  if (error) throw error
}

export async function reviewComplaintWithAI(complaintId: string, expectedUpdatedAt: string): Promise<AIReviewResult> {
  const { data, error } = await requireSupabase().functions.invoke<{
    complaint_id: string
    expected_updated_at: string
    recommendation: AIReviewResult['recommendation']
    flags: string[]
    configured: boolean
    unavailable?: boolean
    requires_human_approval: true
  }>('moderate-complaint', { body: { complaintId, expectedUpdatedAt } })
  if (error) throw new Error(await functionErrorMessage(error, 'AI recommendation could not be retrieved.'))
  if (!data) throw new Error('The moderation service returned no recommendation.')
  return {
    complaintId: data.complaint_id,
    expectedUpdatedAt: data.expected_updated_at,
    recommendation: data.recommendation,
    flags: Array.isArray(data.flags) ? data.flags : [],
    configured: Boolean(data.configured),
    unavailable: Boolean(data.unavailable),
    requiresHumanApproval: true,
  }
}

export async function findSimilarComplaints(
  title: string,
  description: string,
  categoryId: string,
): Promise<SimilarComplaint[]> {
  const validationError = similarityInputError(title, description, categoryId)
  if (validationError) throw new Error(validationError)
  const { data, error } = await requireSupabase().functions.invoke<{
    matches: SimilarComplaint[]
  }>('similar-complaints', {
    body: { title: title.trim(), description: description.trim(), categoryId },
  })
  if (error) throw new Error(await functionErrorMessage(error, 'Similarity search could not connect. Check your connection and try again.'))
  if (!data || !Array.isArray(data.matches)) throw new Error('Similarity search returned an invalid response. Try again.')
  return data.matches
}

export async function submitComplaint(input: {
  title: string
  description: string
  categoryId: string
  latitude: number
  longitude: number
  photo?: File
}): Promise<{ id: string }> {
  const client = requireSupabase()
  const { data: sessionData, error: sessionError } = await client.auth.getSession()
  if (sessionError) throw sessionError
  const user = sessionData.session?.user
  if (!user) throw new Error('Sign in before posting a complaint.')

  let photoPath: string | null = null
  if (input.photo) {
    photoPath = `${user.id}/${crypto.randomUUID()}.jpg`
    const { error: uploadError } = await client.storage
      .from('complaint-photos')
      .upload(photoPath, input.photo, {
        contentType: input.photo.type,
        upsert: false,
      })
    if (uploadError) throw uploadError
  }

  const location = `SRID=4326;POINT(${input.longitude} ${input.latitude})`
  const { data, error } = await client.from('complaints').insert({
    category_id: input.categoryId,
    title: input.title.trim(),
    description: input.description.trim(),
    location,
    photo_path: photoPath,
  }).select('id').single()

  if (error) {
    if (photoPath) {
      const { error: cleanupError } = await client.storage
        .from('complaint-photos')
        .remove([photoPath])
      if (cleanupError) {
        throw new Error(`${error.message} The uploaded photo could not be cleaned up: ${cleanupError.message}`)
      }
    }
    throw error
  }

  return { id: data.id }
}

export async function reportComplaint(
  complaintId: string,
  reason: ReportFlag['reason'],
  details: string,
) {
  const { error } = await requireSupabase().from('reports').insert({
    complaint_id: complaintId,
    reason,
    details: details.trim() || null,
  })
  if (error?.code === '23505') throw new Error('You have already reported this complaint.')
  if (error) throw error
}

export async function fetchAdminPendingPage(offset = 0) {
  const { data, count, error } = await requireSupabase()
    .from('complaint_feed')
    .select(feedColumns, { count: 'exact' })
    .in('moderation_status', ['pending', 'held'])
    .order('created_at', { ascending: true })
    .range(offset, offset + adminPageSize - 1)
  if (error) throw error
  const items = await mapRows(data || [])
  return { items, total: count ?? items.length }
}

export async function fetchAdminReportsPage(offset = 0) {
  const client = requireSupabase()
  const { data, count, error } = await client
    .from('reports')
    .select('id,complaint_id,reason,details,created_at,reviewed_at', { count: 'exact' })
    .is('reviewed_at', null)
    .order('created_at', { ascending: true })
    .range(offset, offset + adminPageSize - 1)
  if (error) throw error
  const reports = (data || []) as ReportFlag[]
  const reportIds = [...new Set(reports.map((report) => report.complaint_id))]
  const reportedResult = reportIds.length
    ? await client.from('complaint_feed').select(feedColumns).in('id', reportIds)
    : { data: [], error: null }
  if (reportedResult.error) throw reportedResult.error
  return {
    reports,
    total: count ?? reports.length,
    reportedComplaints: (reportedResult.data || []).map(mapRowWithoutPhotoUrl),
  }
}

export async function fetchAdminPublishedPage(offset = 0) {
  const { data, count, error } = await requireSupabase()
    .from('complaint_feed')
    .select(feedColumns, { count: 'exact' })
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .range(offset, offset + adminPageSize - 1)
  if (error) throw error
  const items = (data || []).map(mapRowWithoutPhotoUrl)
  return { items, total: count ?? items.length }
}

export async function fetchAdminQueue() {
  const [pendingPage, reportsPage, publishedPage] = await Promise.all([
    fetchAdminPendingPage(0),
    fetchAdminReportsPage(0),
    fetchAdminPublishedPage(0),
  ])
  return {
    complaints: pendingPage.items,
    pendingTotal: pendingPage.total,
    reports: reportsPage.reports,
    reportsTotal: reportsPage.total,
    reportedComplaints: reportsPage.reportedComplaints,
    publishedComplaints: publishedPage.items,
    publishedTotal: publishedPage.total,
  }
}

export async function reindexComplaint(complaintId: string) {
  const client = requireSupabase()
  let indexError: unknown = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await client.functions.invoke('index-approved-complaint', { body: { complaintId } })
    indexError = result.error
    if (!indexError) return
  }
  throw new Error(await functionErrorMessage(indexError, 'Could not save the complaint embedding.'))
}

export async function updateModeration(
  complaintId: string,
  moderationStatus: 'approved' | 'rejected',
  expectedUpdatedAt: string,
): Promise<{ indexingFailed: boolean; indexError?: string }> {
  if (!expectedUpdatedAt) {
    throw new Error('Complaint version is missing. Reload the queue and review it again.')
  }
  const status: ComplaintStatus = moderationStatus === 'rejected' ? 'rejected' : 'open'
  const client = requireSupabase()
  const { data, error } = await client
    .from('complaints')
    .update({ moderation_status: moderationStatus, status })
    .eq('id', complaintId)
    .eq('updated_at', expectedUpdatedAt)
    .select('id')
  if (error) throw error
  if (!data?.length) {
    throw new Error('This complaint changed since you loaded it. Reload the queue and review it again.')
  }
  if (moderationStatus === 'approved') {
    try {
      await reindexComplaint(complaintId)
    } catch (caughtError) {
      return {
        indexingFailed: true,
        indexError: errorMessage(caughtError, 'try retrying semantic indexing.'),
      }
    }
  }
  return { indexingFailed: false }
}

export async function adminRejectReportedComplaint(
  complaintId: string,
  expectedUpdatedAt: string,
): Promise<{ complaintId: string; reportsResolved: number; alreadyRejected: boolean }> {
  if (!expectedUpdatedAt) {
    throw new Error('Complaint version is missing. Reload the queue and review it again.')
  }
  const { data, error } = await requireSupabase().rpc('admin_reject_reported_complaint', {
    target_complaint_id: complaintId,
    expected_updated_at: expectedUpdatedAt,
  })
  if (error) {
    if (error.code === '40001') {
      throw new Error('This complaint changed since you loaded it. Reload the queue and review it again.')
    }
    throw error
  }
  const result = data as { complaint_id?: string; reports_resolved?: number; already_rejected?: boolean } | null
  return {
    complaintId: result?.complaint_id || complaintId,
    reportsResolved: Number(result?.reports_resolved ?? 0),
    alreadyRejected: Boolean(result?.already_rejected),
  }
}

export async function updateComplaintStatus(
  complaintId: string,
  status: ComplaintStatus,
  expectedUpdatedAt: string,
) {
  if (status === 'rejected') throw new Error('Use the rejection action for this status.')
  if (!expectedUpdatedAt) {
    throw new Error('Complaint version is missing. Reload the queue and try again.')
  }
  const { data, error } = await requireSupabase()
    .from('complaints')
    .update({ status })
    .eq('id', complaintId)
    .eq('updated_at', expectedUpdatedAt)
    .select('id')
  if (error) throw error
  if (!data?.length) {
    throw new Error('This complaint changed since you loaded it. Reload the queue and try again.')
  }
}

export async function deleteAccount() {
  const { data, error } = await requireSupabase().functions.invoke<{ deleted?: boolean }>('delete-account')
  if (error) throw new Error(await functionErrorMessage(error, 'Could not delete your account.'))
  if (!data?.deleted) throw new Error('The account deletion service did not confirm deletion.')
}

export async function markReportReviewed(reportId: string) {
  const { error } = await requireSupabase()
    .from('reports')
    .update({ reviewed_at: new Date().toISOString() })
    .eq('id', reportId)
    .is('reviewed_at', null)
  if (error) throw error
}
