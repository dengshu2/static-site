import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ToastProvider } from '@/components/ui/toast'
import '@/styles/globals.css'
import { ArchiveApp } from './ArchiveApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <ArchiveApp />
    </ToastProvider>
  </StrictMode>,
)
