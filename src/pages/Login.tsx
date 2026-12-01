// src/pages/Login.tsx
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, UserRole } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ShieldAlert, Lock, Mail, Loader2, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'

export const Login: React.FC = () => {
  const { login, switchDemoRole } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) {
      toast.error('Informe e-mail e senha')
      return
    }

    setIsSubmitting(true)
    const res = await login(email, password)
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Login efetuado com sucesso!')
      navigate('/portaria')
    } else {
      toast.error(res.error || 'Credenciais inválidas.')
    }
  }

  const handleQuickRole = async (role: UserRole) => {
    setIsSubmitting(true)
    await switchDemoRole(role)
    setIsSubmitting(false)
    toast.success(`Entrando como perfil ${role}`)
    navigate('/portaria')
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-muted/30">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 rounded-xl bg-primary text-primary-foreground items-center justify-center shadow-lg mb-2">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">PortariaSeg Empresarial</h1>
          <p className="text-sm text-muted-foreground">
            Plataforma Centralizada de Controle de Acesso e Gestão de Portaria
          </p>
        </div>

        <Card className="border shadow-md">
          <CardHeader>
            <CardTitle className="text-lg">Acesso ao Sistema</CardTitle>
            <CardDescription>
              Entre com suas credenciais ou selecione um perfil de teste
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">E-mail corporativo</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    required
                    placeholder="exemplo@condominio.com.br"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Senha de acesso</Label>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    className="pl-9"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4">
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  'Entrar no Sistema'
                )}
              </Button>

              <div className="w-full border-t pt-4">
                <p className="text-xs text-muted-foreground text-center mb-2.5 font-medium">
                  Acesso rápido por perfil (Demonstração RBAC):
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-9 text-purple-700 border-purple-200 hover:bg-purple-50 dark:hover:bg-purple-950"
                    onClick={() => handleQuickRole('admin')}
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Admin
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-9 text-blue-700 border-blue-200 hover:bg-blue-50 dark:hover:bg-blue-950"
                    onClick={() => handleQuickRole('portaria')}
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Portaria
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-9 text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                    onClick={() => handleQuickRole('autorizador')}
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Autorizador
                  </Button>
                </div>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}
export default Login
