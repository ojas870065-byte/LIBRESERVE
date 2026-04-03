import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { Toaster } from 'react-hot-toast'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: '#ffffff',
          color: '#2c2825',
          border: '1.5px solid #e0d9d0',
          borderRadius: '10px',
          fontSize: '13px',
          fontFamily: 'Inter, sans-serif',
          boxShadow: '0 4px 16px rgba(60,40,20,0.12)',
        },
        success: { iconTheme: { primary: '#3db87a', secondary: '#fff' } },
        error:   { iconTheme: { primary: '#e05252', secondary: '#fff' } },
      }}
    />
  </StrictMode>,
)
