import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { GuidePointer } from '@shared/axFrames'
import { PointerOverlay } from './PointerOverlay'
import '../app.css'

function App() {
  const [target, setTarget] = useState<GuidePointer | null>(null)
  useEffect(() => window.ambient.onGuidePointer(setTarget), [])
  return <PointerOverlay target={target} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
