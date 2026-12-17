import type { Dispatch, ReactNode, SetStateAction } from 'react'
import type { Comment, FiltersState, Report, Suggestion, TimelineLabel, UpdateStatus } from '../types'

interface AppState {
  posts: Report[]
  amplified: string[]
  affected: string[]
}

type AppAction =
  | { type: 'toggle-amplify' | 'toggle-affected' | 'add-comment'; id: string }
  | { type: 'update-status'; id: string; status: UpdateStatus; date: string }
  | { type: 'add-post'; post: Report }

interface AppContextValue extends AppState {
  commentsByPost: Record<string, Comment[]>
  suggestions: Suggestion[]
  filters: FiltersState
  setFilters: Dispatch<SetStateAction<FiltersState>>
  toggleAmplify: (id: string) => void
  toggleAffected: (id: string) => void
  updateStatus: (id: string, status: UpdateStatus) => void
  addPost: (post: Report) => void
  addComment: (id: string, text: string) => void
  addSuggestion: (text: string) => void
}

import { createContext, useContext, useMemo, useReducer, useState } from 'react'
import { initialPosts } from '../data/posts'

const AppContext = createContext<AppContextValue | null>(null)
const statusLabels: TimelineLabel[] = ['Posted', 'Acknowledged', 'In progress', 'Completed']

function appReducer(state: AppState, action: AppAction): AppState {
  if (action.type === 'toggle-amplify' || action.type === 'toggle-affected') {
    const key = action.type === 'toggle-amplify' ? 'amplified' : 'affected'
    const countKey = action.type === 'toggle-amplify' ? 'amplifies' : 'affected'
    const active = state[key].includes(action.id)
    return {
      ...state,
      [key]: active ? state[key].filter((id) => id !== action.id) : [...state[key], action.id],
      posts: state.posts.map((post) => post.id === action.id
        ? { ...post, [countKey]: post[countKey] + (active ? -1 : 1) }
        : post),
    }
  }
  if (action.type === 'update-status') {
    const target = statusLabels.indexOf(action.status)
    return {
      ...state,
      posts: state.posts.map((post) => {
        if (post.id !== action.id) return post
        const timeline = post.timeline.filter((item) => statusLabels.indexOf(item.label) < target)
        return { ...post, status: action.status, timeline: [...timeline, { label: action.status, date: action.date }] }
      }),
    }
  }
  if (action.type === 'add-post') return { ...state, posts: [action.post, ...state.posts] }
  if (action.type === 'add-comment') {
    return {
      ...state,
      posts: state.posts.map((post) => post.id === action.id ? { ...post, comments: post.comments + 1 } : post),
    }
  }
  return state
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, { posts: initialPosts, amplified: [], affected: [] })
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Comment[]>>(() => Object.fromEntries(initialPosts.map((post) => [post.id, [
    { name: 'A resident nearby', text: 'I have reported this too. The issue is still there this morning.', time: '2h ago' },
    { name: 'Ward volunteer', text: 'Thanks for documenting the location. I have shared it with the local team.', time: '1h ago' },
  ]])))
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [filters, setFilters] = useState<FiltersState>({
    ward: 'all',
    status: 'All conditions',
    sort: 'Recent',
    department: 'All departments',
    query: '',
  })
  const toggleAmplify = (id: string) => dispatch({ type: 'toggle-amplify', id })
  const toggleAffected = (id: string) => dispatch({ type: 'toggle-affected', id })
  const updateStatus = (id: string, status: UpdateStatus) => dispatch({ type: 'update-status', id, status, date: new Date().toISOString() })
  const addPost = (post: Report) => dispatch({ type: 'add-post', post })
  const addSuggestion = (text: string) => setSuggestions((current) => [
    { id: `suggestion-${Date.now()}`, text, date: new Date().toISOString() },
    ...current,
  ])
  const addComment = (id: string, text: string) => {
    setCommentsByPost((current) => ({
      ...current,
      [id]: [...(current[id] || []), { name: 'You', text, time: 'just now' }],
    }))
    dispatch({ type: 'add-comment', id })
  }
  const value = useMemo<AppContextValue>(() => ({
    posts: state.posts, commentsByPost, suggestions, filters, setFilters, amplified: state.amplified, affected: state.affected, toggleAmplify, toggleAffected,
    updateStatus, addPost, addComment, addSuggestion,
  }), [state, commentsByPost, suggestions, filters])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
