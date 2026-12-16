import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/anton/400.css'
import '@fontsource/caveat/600.css'
import '@fontsource/caveat/700.css'
import '@fontsource-variable/bricolage-grotesque/index.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/componentes.css'
import App from './App'

// O painel é carregado à parte: o cliente do site nunca baixa esse código.
const AdminApp = lazy(() => import('./admin/AdminApp'))
const ehAdmin = /^\/admin(\/|$)/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {ehAdmin ? (
      <Suspense fallback={<div className="tela-estado" role="status">Carregando o painel…</div>}>
        <AdminApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
