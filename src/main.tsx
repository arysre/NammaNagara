import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './context/AppContext'
import { sanitizeNextPath } from './lib/validation'
import './index.css'
import './experience.css'
import './glass/frost.css'
import './glass/civic-glass.css'

const params = new URLSearchParams(window.location.search)
const routeParams = new URLSearchParams()
const rawNext = params.get('next')
if (rawNext !== null) {
  params.delete('next')
  if (sanitizeNextPath(rawNext) === rawNext) {
    routeParams.set('next', rawNext)
  }
}
for (const key of ['error', 'error_code']) {
  const value = params.get(key)
  if (value) {
    params.delete(key)
    routeParams.set(key, value)
  }
}
// Never reflect arbitrary error_description text into the trusted auth banner.
if (params.has('error_description')) {
  params.delete('error_description')
  if (!routeParams.has('error') && !routeParams.has('error_code')) {
    routeParams.set('error', 'callback_failed')
  }
}
const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
if (rawHash && !rawHash.startsWith('/')) {
  const hashParams = new URLSearchParams(rawHash)
  for (const key of ['error', 'error_code']) {
    const value = hashParams.get(key)
    if (value) routeParams.set(key, value)
  }
  if (hashParams.has('error_description') && !routeParams.has('error') && !routeParams.has('error_code')) {
    routeParams.set('error', 'callback_failed')
  }
}
if (routeParams.size) {
  const query = params.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}#/auth?${routeParams.toString()}`)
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
