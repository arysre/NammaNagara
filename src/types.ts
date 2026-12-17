export type ReportStatus = 'Active' | 'Acknowledged' | 'In progress' | 'Completed'
export type UpdateStatus = Exclude<ReportStatus, 'Active'>
export type TimelineLabel = 'Posted' | UpdateStatus
export type Criticality = 'Low' | 'Medium' | 'High' | 'Critical'
export type Coordinates = [number, number]

export interface TimelineEntry { label: TimelineLabel; date: string }

export interface Report {
  id: string
  author: string
  initials: string
  verified: boolean
  ward: string
  wardNumber: string
  area: string
  department: string
  status: ReportStatus
  criticality: Criticality
  title: string
  body: string
  time: string
  amplifies: number
  affected: number
  comments: number
  color: string
  coords: Coordinates
  image?: boolean
  mediaUrl?: string
  mediaType?: string
  timeline: TimelineEntry[]
}

export interface Ward { id: string; label: string; coords: Coordinates }
export interface FiltersState { ward: string; status: string; sort: string; department: string; query: string }
export interface Comment { name: string; text: string; time: string }
export interface Suggestion { id: string; text: string; date: string }
export type OpenReport = (report: Report) => void
export type CloseProps = { onClose: () => void }
