import type { FormEvent } from 'react'
import { Bot, MessageCircle, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { supabase } from '../lib/supabase'

interface CitedComplaint {
  id: string
  title: string
  categoryId: string
  status: string
}

type ChatMode = 'records_only' | 'records_only_fallback' | 'ai_summary'

interface ChatMessage {
  from: 'bot' | 'you'
  text: string
  mode?: ChatMode
  citedComplaints?: CitedComplaint[]
  translationUsed?: boolean
}

const MAX_HISTORY_MESSAGES = 6

const initialMessages: ChatMessage[] = [
  { from: 'bot', text: 'Ask about a civic issue. Answers use approved complaint records from this site only. Do not include names, phone numbers, or UPI IDs.' },
]

export default function Chatbot() {
  const { user, setupMessage } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [working, setWorking] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const prevUserIdRef = useRef<string | undefined>(user?.id)

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, open, working])

  useEffect(() => {
    if (location.pathname === '/auth') {
      setOpen(false)
    }
  }, [location.pathname])

  useEffect(() => {
    if (prevUserIdRef.current !== user?.id) {
      prevUserIdRef.current = user?.id
      setMessages(initialMessages)
      setInput('')
      setOpen(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('.modal-surface, dialog[open]')) return
        event.stopPropagation()
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  const closePanel = () => {
    setOpen(false)
    toggleRef.current?.focus()
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = input.trim()
    if (!query || working) return
    if (!user) {
      setOpen(false)
      setInput('')
      navigate('/auth')
      return
    }
    if (!supabase) {
      setMessages((current) => [
        ...current,
        { from: 'you', text: query },
        { from: 'bot', text: setupMessage || 'This service is temporarily unavailable.' },
      ])
      setInput('')
      return
    }
    const history = messages
      .slice(1)
      .slice(-MAX_HISTORY_MESSAGES)
      .map((item) => ({
        role: item.from === 'you' ? 'user' : 'assistant',
        text: item.text.slice(0, 400),
      }))
    setMessages((current) => [...current, { from: 'you', text: query }])
    setInput('')
    setWorking(true)
    try {
      const { data, error } = await supabase.functions.invoke<{
        answer?: string
        mode?: ChatMode
        citedComplaints?: CitedComplaint[]
        translationUsed?: boolean
      }>('civic-chat', {
        body: { query, history },
      })
      if (error || !data?.answer) throw error || new Error('No response from search service.')
      const citations = Array.isArray(data.citedComplaints)
        ? data.citedComplaints.filter((c) => c && typeof c.id === 'string' && typeof c.title === 'string')
        : []
      setMessages((current) => [
        ...current,
        {
          from: 'bot',
          text: data.answer || 'No matching records found.',
          mode: data.mode,
          citedComplaints: citations,
          translationUsed: Boolean(data.translationUsed),
        },
      ])
    } catch {
      setMessages((current) => [
        ...current,
        { from: 'bot', text: 'Complaint search is temporarily unavailable. Use the feed filters or try again later.' },
      ])
    } finally {
      setWorking(false)
    }
  }

  const runDemo = async (demoId: string) => {
    if (!user || !supabase || working) return
    setWorking(true)
    try {
      const { data, error } = await supabase.functions.invoke<{ answer: string }>('civic-chat', { body: { demoId } })
      if (error || !data?.answer) throw error
      setMessages((current) => [...current, { from: 'bot', text: data.answer }])
    } catch {
      setMessages((current) => [...current, { from: 'bot', text: 'Synthetic Gemini demo unavailable. Try again later.' }])
    } finally { setWorking(false) }
  }

  return (
    <div className="chatbot">
      {open && <section className="chat-panel" role="dialog" aria-modal="false" aria-label="Civic complaint search">
        <header>
          <span className="chat-icon"><Bot size={16} /></span>
          <div><strong>Complaint search</strong><span>Live records search / synthetic Gemini demo</span></div>
          <button className="icon-button" onClick={closePanel} aria-label="Close chat"><X size={17} /></button>
        </header>
        {user && <div className="similar-box">
          <strong>Gemini demo - synthetic data only</strong>
          <p>These buttons opt in to sending a fixed fictional question and fictional records to Google Gemini. Your input and chat history are never included.</p>
          <button className="quiet-button" disabled={working} onClick={() => void runDemo('pothole')}>Demo: pothole status</button>
          <button className="quiet-button" disabled={working} onClick={() => void runDemo('moderation')}>Demo: AI moderation</button>
        </div>}
        <div className="chat-messages" aria-live="polite">
          {messages.map((message, index) => (
            <div key={`${index}-${message.from}`} className={`chat-message chat-${message.from}`}>
              <p>{message.text}</p>
              {message.mode === 'ai_summary' && (
                <small className="chat-mode-note">AI summary — verify against cited records below.</small>
              )}
              {message.mode === 'records_only_fallback' && (
                <small className="chat-mode-note">Showing matching site records (assistant summary unavailable).</small>
              )}
              {message.translationUsed && (
                <small className="chat-mode-note">Search query translated for English complaint matching.</small>
              )}
              {message.citedComplaints && message.citedComplaints.length > 0 && (
                <ul className="chat-citations">
                  {message.citedComplaints.map((item) => (
                    <li key={item.id}>
                      <Link to={`/feed?post=${encodeURIComponent(item.id)}`} onClick={() => setOpen(false)}>
                        {item.title}
                      </Link>
                      <span>{item.status.replaceAll('_', ' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {working && <p className="chat-message chat-bot" role="status">Searching…</p>}
          <div ref={endRef} />
        </div>
        <form className="chat-form" onSubmit={(event) => void send(event)}>
          <input ref={inputRef} value={input} onChange={(event) => setInput(event.target.value)} maxLength={500} placeholder={user ? 'Describe the issue' : 'Sign in to search reports'} aria-label="Ask about a civic issue" />
          <button className="primary-button" aria-label="Send question" disabled={working || !input.trim()}><Send size={15} /></button>
        </form>
      </section>}
      <button ref={toggleRef} className={`chat-toggle ${open ? 'chat-toggle-open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close issue search' : 'Open complaint search'}>
        {open ? <X size={19} /> : <><MessageCircle size={18} /><span>Search complaints</span></>}
      </button>
    </div>
  )
}
