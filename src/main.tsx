import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/hq.css'
import './styles/arcade.css'
import './styles/pitch.css'
import './styles/classroom.css'
import './styles/shop.css'
import './styles/display.css'
import './styles/extras.css'
import './lib/display'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
