export type ComplaintStatus =
  | 'open'
  | 'acknowledged'
  | 'in_progress'
  | 'resolved'
  | 'rejected'

export type ModerationStatus = 'pending' | 'approved' | 'held' | 'rejected'

export type Coordinates = [latitude: number, longitude: number]

export interface Profile {
  id: string
  display_name: string
  role: 'resident' | 'admin'
  adult_confirmed_at: string | null
}

export interface Category {
  id: string
  name: string
}

export interface Ward {
  id: string
  name: string
  official_code: string | null
}

export interface StatusUpdate {
  id: string
  status: ComplaintStatus
  note: string | null
  created_at: string
}

export interface Report {
  id: string
  title: string
  description: string
  categoryId: string
  categoryName: string
  wardId: string | null
  wardName: string | null
  status: ComplaintStatus
  moderationStatus: ModerationStatus
  coordinates: Coordinates
  createdAt: string
  updatedAt: string
  photoPath: string | null
  photoUrl: string | null
  timeline: StatusUpdate[]
}

export interface ReportFlag {
  id: string
  complaint_id: string
  reason: 'spam' | 'inaccurate' | 'abusive' | 'other'
  details: string | null
  created_at: string
  reviewed_at: string | null
}

export interface FiltersState {
  ward: string
  category: string
  status: string
  query: string
}

export type OpenReport = (report: Report) => void
export type CloseProps = { onClose: () => void }

export interface FeedPage {
  items: Report[]
  total: number
  page: number
}

export interface SimilarComplaint {
  id: string
  title: string
  status: ComplaintStatus
  category_id: string
  similarity: number
}

export type ModerationRecommendation = 'recommend_approve' | 'recommend_review'

export interface AIReviewResult {
  complaintId: string
  expectedUpdatedAt: string
  recommendation: ModerationRecommendation
  flags: string[]
  configured: boolean
  unavailable: boolean
  requiresHumanApproval: true
}
