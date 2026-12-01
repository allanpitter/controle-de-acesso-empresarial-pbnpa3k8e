/* Main App Component - Handles routing (using react-router-dom) */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'

import Layout from './components/Layout'
import Login from './pages/Login'
import Portaria from './pages/Portaria'
import NoLocal from './pages/NoLocal'
import Condominos from './pages/Condominos'
import VisitantesVeiculos from './pages/VisitantesVeiculos'
import Autorizacoes from './pages/Autorizacoes'
import Relatorios from './pages/Relatorios'
import Configuracoes from './pages/Configuracoes'
import NotFound from './pages/NotFound'

// Rota protegida com verificação de perfil
const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({
  children,
  allowedRoles,
}) => {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-sm text-muted-foreground">
        Carregando perfil...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redireciona para sua área permitida
    return <Navigate to="/autorizacoes" replace />
  }

  return <>{children}</>
}

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/portaria" replace />} />

        {/* Portaria & No Local: Admin e Portaria */}
        <Route
          path="/portaria"
          element={
            <ProtectedRoute allowedRoles={['admin', 'portaria']}>
              <Portaria />
            </ProtectedRoute>
          }
        />
        <Route
          path="/no-local"
          element={
            <ProtectedRoute allowedRoles={['admin', 'portaria']}>
              <NoLocal />
            </ProtectedRoute>
          }
        />

        {/* Condôminos: Todos os perfis têm acesso (Autorizador vê sua unidade) */}
        <Route
          path="/condominos"
          element={
            <ProtectedRoute>
              <Condominos />
            </ProtectedRoute>
          }
        />

        {/* Visitantes & Veículos: Admin e Portaria */}
        <Route
          path="/visitantes-veiculos"
          element={
            <ProtectedRoute allowedRoles={['admin', 'portaria']}>
              <VisitantesVeiculos />
            </ProtectedRoute>
          }
        />

        {/* Autorizações: Todos os perfis */}
        <Route
          path="/autorizacoes"
          element={
            <ProtectedRoute>
              <Autorizacoes />
            </ProtectedRoute>
          }
        />

        {/* Relatórios: Admin e Portaria */}
        <Route
          path="/relatorios"
          element={
            <ProtectedRoute allowedRoles={['admin', 'portaria']}>
              <Relatorios />
            </ProtectedRoute>
          }
        />

        {/* Configurações: Apenas Admin */}
        <Route
          path="/configuracoes"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <Configuracoes />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner position="top-right" />
        <AppRoutes />
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
