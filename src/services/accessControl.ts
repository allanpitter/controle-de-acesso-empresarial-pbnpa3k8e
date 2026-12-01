// src/services/accessControl.ts
import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface CondominoRecord extends RecordModel {
  razao_social: string
  nome_fantasia?: string
  cnpj: string
  unidade: string
  status: 'ativo' | 'inativo' | 'bloqueado'
  vagas_patio: number
}

export interface AutorizadorRecord extends RecordModel {
  condomino_id: string
  nome: string
  cargo?: string
  email: string
  telefone: string
  prioridade: number
  pin_code?: string
  ativo: boolean
}

export interface VisitanteRecord extends RecordModel {
  nome: string
  documento_tipo: 'CPF' | 'RG' | 'CNH'
  documento_numero: string
  empresa_origem?: string
  telefone?: string
  foto?: string
  anonimizado?: boolean
}

export interface VeiculoRecord extends RecordModel {
  placa: string
  tipo: 'carro' | 'utilitario_pequeno' | 'moto' | 'caminhao' | 'van'
  modelo?: string
  cor?: string
}

export interface Ocupante {
  nome: string
  documento_tipo: 'CPF' | 'RG' | 'CNH'
  documento_numero: string
}

export interface SolicitacaoRecord extends RecordModel {
  protocolo: string
  condomino_id: string
  visitante_id: string
  veiculo_id?: string
  modalidade: 'acesso_unico' | 'acesso_recorrente' | 'pre_autorizacao'
  status: 'pendente' | 'autorizado' | 'negado' | 'expirado' | 'cancelado'
  canal: 'whatsapp' | 'pabx' | 'contingencia_manual'
  data_inicio?: string
  data_fim?: string
  dias_semana?: string[]
  horario_inicio?: string
  horario_fim?: string
  nfe?: string
  transportadora?: string
  doca?: string
  ocupantes?: Ocupante[]
  motivo_contingencia?: string
  autorizador_nome?: string
  operador_id?: string
  duracao_chamada_segundos?: number
  dtmf_digit?: string
  recording_url?: string
  whatsapp_eventos?: Array<{ event: string; timestamp: string; payload?: unknown }>
  expand?: {
    condomino_id?: CondominoRecord
    visitante_id?: VisitanteRecord
    veiculo_id?: VeiculoRecord
  }
}

export interface EntradaSaidaRecord extends RecordModel {
  solicitacao_id: string
  condomino_id: string
  visitante_id: string
  veiculo_id?: string
  status: 'no_local' | 'concluido'
  data_entrada: string
  data_saida?: string
  tempo_limite_horas?: number
  doca?: string
  observacoes?: string
  expand?: {
    condomino_id?: CondominoRecord
    visitante_id?: VisitanteRecord
    veiculo_id?: VeiculoRecord
    solicitacao_id?: SolicitacaoRecord
  }
}

export interface BlacklistRecord extends RecordModel {
  tipo: 'cpf' | 'placa'
  valor: string
  nome_referencia?: string
  motivo: string
  ativo: boolean
}

export interface AuditoriaRecord extends RecordModel {
  timestamp: string
  usuario_nome: string
  perfil: string
  acao: string
  categoria: string
  protocolo?: string
  evidencia?: Record<string, unknown>
  audio_url?: string
}

// Helpers de Auditoria
export async function registrarAuditoria(params: {
  usuario_nome: string
  perfil: string
  acao: string
  categoria: string
  protocolo?: string
  evidencia?: Record<string, unknown>
  audio_url?: string
}) {
  try {
    await pb.collection('auditoria').create({
      timestamp: new Date().toISOString(),
      usuario_nome: params.usuario_nome,
      perfil: params.perfil,
      acao: params.acao,
      categoria: params.categoria,
      protocolo: params.protocolo || '',
      evidencia: params.evidencia || {},
      audio_url: params.audio_url || '',
    })
  } catch (err) {
    console.error('Falha ao registrar log de auditoria:', err)
  }
}

// Helpers de verificação de Blacklist
export async function verificarBlacklist(
  cpfOuRg: string,
  placa?: string,
): Promise<{ bloqueado: boolean; registros: BlacklistRecord[] }> {
  try {
    const limpoDoc = cpfOuRg.replace(/\D/g, '')
    const limpaPlaca = placa ? placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : ''

    const bls = await pb.collection<BlacklistRecord>('blacklist').getFullList({
      filter: 'ativo = true',
    })

    const encontrados = bls.filter((item) => {
      const valLimpo = item.valor.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
      if (item.tipo === 'cpf' && limpoDoc && valLimpo === limpoDoc) return true
      if (item.tipo === 'placa' && limpaPlaca && valLimpo === limpaPlaca) return true
      return false
    })

    return {
      bloqueado: encontrados.length > 0,
      registros: encontrados,
    }
  } catch (err) {
    console.error('Erro ao verificar blacklist:', err)
    return { bloqueado: false, registros: [] }
  }
}
