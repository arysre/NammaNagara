import type { Dispatch, ReactNode, SetStateAction } from 'react'
import type { User } from '@supabase/supabase-js'
import type { FiltersState, Profile, Report, Category, StatusUpdate, Ward } from '../types'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  confirmAdult as confirmAdultRequest,
  fetchCategories,
  fetchComplaint,
  fetchFeed,
  fetchProfile,
  fetchStatusHistory,
  fetchWards,
} from '../lib/civicApi'
import { authCallbackHadCode, supabase, supabaseSetupMessage } from '../lib/supabase'

interface AppContextValue {
  user: User | null
  profile: Profile | null
  authReady: boolean
  isConfigured: boolean
  setupMessage: string
  authError: string
  setAuthError: (message: string) => void
  posts: Report[]
  postsVersion: number
  loading: boolean
  feedError: string
  total: number
  page: number
  hasMore: boolean
  categories: Category[]
  wards: Ward[]
  filters: FiltersState
  setFilters: Dispatch<SetStateAction<FiltersState>>
  loadMore: () => Promise<void>
  refreshPosts: () => Promise<void>
  fetchComplaintDetail: (id: string) => Promise<Report | null>
  refreshProfile: () => Promise<void>
  confirmAdult: () => Promise<void>
  signOut: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

const initialFilters: FiltersState = {
  ward: 'all',
  category: 'all',
  status: 'all',
  query: '',
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authError, setAuthError] = useState('')
  const [posts, setPosts] = useState<Report[]>([])
  const [loading, setLoading] = useState(false)
  const [feedError, setFeedError] = useState('')
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [categories, setCategories] = useState<Category[]>([])
  const [wards, setWards] = useState<Ward[]>([])
  const [filters, setFilters] = useState<FiltersState>(initialFilters)
  const [refreshKey, setRefreshKey] = useState(0)
  const loadRequest = useRef(0)

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      setFeedError(supabaseSetupMessage)
      return
    }

    let active = true
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      setUser(session?.user || null)
      setAuthReady(true)
      setAuthError('')
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(error.message)
      else if (authCallbackHadCode && !data.session?.user) {
        setAuthError('The sign-in link could not be completed. It may have expired or been opened in a different browser. Request a new link and open it in the same browser you used to request it.')
      }
      setUser(data.session?.user || null)
      setAuthReady(true)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const userId = user?.id

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null)
      return
    }
    const nextProfile = await fetchProfile(userId)
    setProfile(nextProfile)
  }, [userId])

  useEffect(() => {
    let active = true
    setProfile(null)
    if (!userId) return
    void fetchProfile(userId).then((nextProfile) => {
      if (active) setProfile(nextProfile)
    }).catch((error: unknown) => {
      if (active) setAuthError(error instanceof Error ? error.message : 'Could not load your profile.')
    })
    return () => { active = false }
  }, [userId])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void Promise.all([fetchCategories(), fetchWards()]).then(([nextCategories, nextWards]) => {
      if (!active) return
      setCategories(nextCategories)
      setWards(nextWards)
    }).catch((error: unknown) => {
      if (active) setFeedError(error instanceof Error ? error.message : 'Could not load categories and wards.')
    })
    return () => { active = false }
  }, [])

  const loadPage = useCallback(async (nextPage: number, append: boolean) => {
    if (!supabase) return
    const requestId = ++loadRequest.current
    setLoading(true)
    setFeedError('')
    try {
      const result = await fetchFeed(filters, nextPage)
      if (requestId !== loadRequest.current) return
      setPosts((current) => append ? [...current, ...result.items] : result.items)
      setTotal(result.total)
      setPage(nextPage)
    } catch (error) {
      if (requestId !== loadRequest.current) return
      setFeedError(error instanceof Error ? error.message : 'Could not load the complaint feed.')
    } finally {
      if (requestId === loadRequest.current) setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    void loadPage(0, false)
  }, [loadPage, refreshKey, user?.id])

  const loadMore = useCallback(async () => {
    if (!loading && posts.length < total) await loadPage(page + 1, true)
  }, [loadPage, loading, page, posts.length, total])

  const refreshPosts = useCallback(async () => {
    setRefreshKey((current) => current + 1)
  }, [])

  const fetchComplaintDetail = useCallback(async (id: string) => {
    const report = await fetchComplaint(id)
    if (!report) return null
    const timeline: StatusUpdate[] = await fetchStatusHistory(id)
    return { ...report, timeline }
  }, [])

  const confirmAdult = useCallback(async () => {
    await confirmAdultRequest()
    await refreshProfile()
  }, [refreshProfile])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const value = useMemo<AppContextValue>(() => ({
    user,
    profile,
    authReady,
    isConfigured: Boolean(supabase),
    setupMessage: supabaseSetupMessage,
    authError,
    setAuthError,
    posts,
    postsVersion: refreshKey,
    loading,
    feedError,
    total,
    page,
    hasMore: posts.length < total,
    categories,
    wards,
    filters,
    setFilters,
    loadMore,
    refreshPosts,
    fetchComplaintDetail,
    refreshProfile,
    confirmAdult,
    signOut,
  }), [
    user, profile, authReady, authError, posts, refreshKey, loading, feedError, total, page,
    categories, wards, filters, loadMore, refreshPosts, fetchComplaintDetail,
    refreshProfile, confirmAdult, signOut,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
