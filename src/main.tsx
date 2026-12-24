import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './context/AppContext'
import './index.css'
import './experience.css'
import './glass/frost.css'
import './glass/civic-glass.css'

const params = new URLSearchParams(window.location.search)
const next = params.get('next')
if (next?.startsWith('/') && !next.startsWith('//')) {
  params.delete('next')
  const query = params.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}#/auth?next=${encodeURIComponent(next)}`)
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing root element')

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <HashRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </HashRouter>
  </React.StrictMode>,
)
