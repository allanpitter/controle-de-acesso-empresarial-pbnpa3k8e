import React from 'react'
import { Outlet } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import { useAuth } from '@/contexts/AuthContext'

export default function Layout() {
  const { user } = useAuth()

  return (
    <div className="flex flex-col min-h-dvh bg-background text-foreground">
      {/* Exibe Navbar quando o usuário está conectado */}
      {user && <Navbar />}

      <main id="main" className="flex-1 flex flex-col focus:outline-none">
        <Outlet />
      </main>

      <footer className="border-t py-4 text-center text-xs text-muted-foreground bg-card">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            PortariaSeg © {new Date().getFullYear()} — Plataforma de Controle de Acesso Empresarial
          </span>
          <span>Versão 1.0 • PABX & WhatsApp Integrados</span>
        </div>
      </footer>
    </div>
  )
}
