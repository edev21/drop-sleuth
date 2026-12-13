import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts ship with the app (no font server), so they also work offline.
// The "opsz" version draws large titles finer than small text.
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/opsz-italic.css' // pencil numbers
import '@fontsource-variable/instrument-sans/wght.css'
import './index.css'
import App from './ui/App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
