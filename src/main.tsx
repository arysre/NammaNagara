import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './context/AppContext'
import './index.css'
import './experience.css'
import './glass/civic-glass.css'
import './glass/liquid-glass.css'
import './glass/webgl-material.css'
import { installWebGLMaterial } from './glass/webgl-material'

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

installWebGLMaterial()
