import type { FormEvent } from 'react'
import { Bot, MessageCircle, Send, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { supabase } from '../lib/supabase'

interface ChatMessage {
  from: 'bot' | 'you'
  text: string
}

export default function Chatbot() {
  const { user } = useApp()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [working, setWorking] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    { from: 'bot', text: 'Ask about a civic issue. Answers use complaint records from this site only.' },
  ])

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = input.trim()
    if (!query || working) return
    if (!user) {
      navigate('/auth')
      return
    }
    if (!supabase) {
      setMessages((current) => [...current, { from: 'you', text: query }, { from: 'bot', text: 'Supabase is not configured for this deployment.' }])
      setInput('')
      return
    }
    setWorking(true)
    setInput('')
    setMessages((current) => [...current, { from: 'you', text: query }])
    try {
      const { data, error } = await supabase.functions.invoke<{ answer: string }>('civic-chat', {
        body: { query },
      })
      setMessages((current) => [
        ...current,
        { from: 'bot', text: error ? `Could not search complaint records: ${error.message}` : data?.answer || 'No answer was returned from the complaint records.' },
      ])
    } catch (requestError) {
      setMessages((current) => [
        ...current,
        { from: 'bot', text: requestError instanceof Error
          ? `Could not search complaint records: ${requestError.message}`
          : 'Could not search complaint records. Try again later.' },
      ])
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="chatbot">
      {open && <section className="chat-panel" aria-label="Civic complaint search">
        <header>
          <span className="chat-icon"><Bot size={16} /></span>
          <div><strong>Complaint search</strong><span>Answers only from site records</span></div>
          <button className="icon-button" onClick={() => setOpen(false)} aria-label="Close chat"><X size={17} /></button>
        </header>
        <div className="chat-messages" aria-live="polite">
          {messages.map((message, index) => <p key={`${index}-${message.from}`} className={`chat-message chat-${message.from}`}>{message.text}</p>)}
          {working && <p className="chat-message chat-bot" role="status">Searching…</p>}
        </div>
        <form className="chat-form" onSubmit={(event) => void send(event)}>
          <input value={input} onChange={(event) => setInput(event.target.value)} maxLength={500} placeholder={user ? 'Describe the issue' : 'Sign in to search reports'} aria-label="Ask about a civic issue" />
          <button className="primary-button" aria-label="Send question" disabled={working || !input.trim()}><Send size={15} /></button>
        </form>
      </section>}
      <button className={`chat-toggle ${open ? 'chat-toggle-open' : ''}`} onClick={() => setOpen(!open)} aria-label={open ? 'Close issue search' : 'Open complaint search'}>
        {open ? <X size={19} /> : <><MessageCircle size={18} /><span>Search complaints</span></>}
      </button>
    </div>
  )
}
