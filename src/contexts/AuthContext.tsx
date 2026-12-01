// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type UserRole = 'admin' | 'portaria' | 'autorizador'

export interface AppUser {
  id: string
  email: string
  name: string
  role: UserRole
  unit_company?: string
}

interface AuthContextType {
  user: AppUser | null
  token: string | null
  isLoading: boolean
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  switchDemoRole: (role: UserRole) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function mapRecordToUser(rec: RecordModel | null): AppUser | null {
  if (!rec) return null
  return {
    id: rec.id,
    email: rec.email || '',
    name: rec.name || rec.email || 'Usuário',
    role: (rec.role as UserRole) || 'portaria',
    unit_company: rec.unit_company || '',
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(mapRecordToUser(pb.authStore.record))
  const [token, setToken] = useState<string | null>(pb.authStore.token)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  useEffect(() => {
    const unsub = pb.authStore.onChange((tok, model) => {
      setToken(tok)
      setUser(mapRecordToUser(model))
    })

    // Auto-login com usuário seed se vazio para agilizar demonstração/portaria
    if (!pb.authStore.isValid) {
      pb.collection('users')
        .authWithPassword('admin@condominio.com.br', 'Skip@Pass')
        .catch(() => {
          // Fallback para allanpitter
          pb.collection('users')
            .authWithPassword('allanpitter@gmail.com', 'Skip@Pass')
            .catch(() => {})
        })
        .finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }

    return () => {
      unsub()
    }
  }, [])

  const login = async (email: string, pass: string) => {
    try {
      const res = await pb.collection('users').authWithPassword(email, pass)
      setUser(mapRecordToUser(res.record))
      return { success: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao autenticar'
      return { success: false, error: msg }
    }
  }

  const logout = () => {
    pb.authStore.clear()
    setUser(null)
    setToken(null)
  }

  const switchDemoRole = async (role: UserRole) => {
    let email = 'admin@condominio.com.br'
    if (role === 'portaria') email = 'portaria@condominio.com.br'
    if (role === 'autorizador') email = 'autorizador.galpao1@empresa.com.br'

    try {
      await pb.collection('users').authWithPassword(email, 'Skip@Pass')
    } catch (err) {
      console.warn('Não foi possível trocar papel via seed:', err)
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, switchDemoRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider')
  }
  return context
}
