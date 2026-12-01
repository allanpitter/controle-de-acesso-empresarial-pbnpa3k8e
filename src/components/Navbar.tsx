// src/components/Navbar.tsx
import React from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth, UserRole } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ShieldAlert,
  Building2,
  Users,
  KeyRound,
  FileText,
  Settings,
  LogOut,
  MapPin,
  Clock,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export const Navbar: React.FC = () => {
  const { user, logout, switchDemoRole } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const getRoleBadge = (role?: UserRole) => {
    switch (role) {
      case 'admin':
        return <Badge className="bg-purple-600 hover:bg-purple-700 text-white">Administrador</Badge>
      case 'portaria':
        return <Badge className="bg-blue-600 hover:bg-blue-700 text-white">Operador Portaria</Badge>
      case 'autorizador':
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white">
            Autorizador Condômino
          </Badge>
        )
      default:
        return <Badge variant="outline">Visitante</Badge>
    }
  }

  return (
    <header className="border-b bg-card sticky top-0 z-40 shadow-sm">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logotipo e Nome */}
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-bold text-lg text-primary tracking-tight"
          >
            <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-black shadow-md">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <span>PortariaSeg</span>
              <span className="text-[10px] text-muted-foreground font-normal">
                Controle de Acesso Empresarial
              </span>
            </div>
          </Link>

          {/* Links de navegação principal por perfil */}
          <nav aria-label="Principal" className="hidden md:flex items-center gap-1">
            {/* Portaria e Admin */}
            {(user?.role === 'admin' || user?.role === 'portaria') && (
              <>
                <NavLink
                  to="/portaria"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`
                  }
                >
                  <KeyRound className="h-4 w-4" />
                  Portaria
                </NavLink>

                <NavLink
                  to="/no-local"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`
                  }
                >
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  No Local Agora
                </NavLink>
              </>
            )}

            {/* Todos podem ver Autorizações (autorizador vê só as suas) */}
            <NavLink
              to="/autorizacoes"
              className={({ isActive }) =>
                `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`
              }
            >
              <Clock className="h-4 w-4" />
              Autorizações
            </NavLink>

            {/* Condôminos - Admin e Portaria */}
            {(user?.role === 'admin' ||
              user?.role === 'portaria' ||
              user?.role === 'autorizador') && (
              <NavLink
                to="/condominos"
                className={({ isActive }) =>
                  `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`
                }
              >
                <Building2 className="h-4 w-4" />
                Condôminos
              </NavLink>
            )}

            {/* Visitantes & Veículos */}
            {(user?.role === 'admin' || user?.role === 'portaria') && (
              <NavLink
                to="/visitantes-veiculos"
                className={({ isActive }) =>
                  `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`
                }
              >
                <Users className="h-4 w-4" />
                Visitantes & Veículos
              </NavLink>
            )}

            {/* Relatórios - Admin e Portaria */}
            {(user?.role === 'admin' || user?.role === 'portaria') && (
              <NavLink
                to="/relatorios"
                className={({ isActive }) =>
                  `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`
                }
              >
                <FileText className="h-4 w-4" />
                Relatórios
              </NavLink>
            )}

            {/* Configurações - Apenas Admin */}
            {user?.role === 'admin' && (
              <NavLink
                to="/configuracoes"
                className={({ isActive }) =>
                  `px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`
                }
              >
                <Settings className="h-4 w-4" />
                Configurações
              </NavLink>
            )}
          </nav>
        </div>

        {/* Lado Direito: Seletor de Perfil Demonstração + Usuário Logado */}
        <div className="flex items-center gap-3">
          {/* Alternador Rápido de Perfis RBAC para Testes de Avaliação */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex text-xs h-8 gap-1.5 border-dashed"
              >
                <span className="text-muted-foreground">Perfil:</span>
                <span className="font-semibold capitalize">{user?.role || 'Selecione'}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Alternar Perfil (Simulação RBAC)</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => switchDemoRole('admin')}>
                <div className="flex flex-col">
                  <span className="font-semibold text-purple-600">Administrador Geral</span>
                  <span className="text-[11px] text-muted-foreground">
                    Acesso total, PABX, LGPD e logs
                  </span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => switchDemoRole('portaria')}>
                <div className="flex flex-col">
                  <span className="font-semibold text-blue-600">Operador de Portaria</span>
                  <span className="text-[11px] text-muted-foreground">
                    Disparos, contingência, check-in/out
                  </span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => switchDemoRole('autorizador')}>
                <div className="flex flex-col">
                  <span className="font-semibold text-emerald-600">Autorizador Condômino</span>
                  <span className="text-[11px] text-muted-foreground">
                    Restrito ao Galpão 01 / unidade
                  </span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Dados do Usuário */}
          <div className="flex items-center gap-2">
            <div className="hidden lg:flex flex-col items-end text-xs leading-tight">
              <span className="font-semibold text-foreground">{user?.name}</span>
              <div className="flex items-center gap-1">
                {getRoleBadge(user?.role)}
                {user?.unit_company && (
                  <span className="text-[10px] text-muted-foreground">({user.unit_company})</span>
                )}
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Sair do sistema"
              aria-label="Sair da conta"
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
