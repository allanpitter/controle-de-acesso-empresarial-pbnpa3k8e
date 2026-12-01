// src/pages/NoLocal.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { useRealtime } from '@/hooks/use-realtime'
import {
  EntradaSaidaRecord,
  SolicitacaoRecord,
  CondominoRecord,
  registrarAuditoria,
} from '@/services/accessControl'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  MapPin,
  Clock,
  LogOut,
  Car,
  User,
  AlertTriangle,
  Building2,
  RefreshCw,
  LogIn,
} from 'lucide-react'
import { toast } from 'sonner'

export const NoLocal: React.FC = () => {
  const { user } = useAuth()
  const [entradas, setEntradas] = useState<EntradaSaidaRecord[]>([])
  const [condominos, setCondominos] = useState<CondominoRecord[]>([])
  const [solicitacoesAutorizadas, setSolicitacoesAutorizadas] = useState<SolicitacaoRecord[]>([])
  const [loading, setLoading] = useState(true)

  // Modal de Check-in a partir de solicitação autorizada
  const [isCheckinModalOpen, setIsCheckinModalOpen] = useState(false)
  const [selectedSolParaEntrada, setSelectedSolParaEntrada] = useState<string>('')
  const [tempoLimiteHoras, setTempoLimiteHoras] = useState<number>(4)

  // Carrega dados iniciais
  const carregarDados = useCallback(async () => {
    try {
      setLoading(true)
      // Entradas ativas
      const resEntradas = await pb.collection<EntradaSaidaRecord>('entradas_saidas').getFullList({
        filter: 'status = "no_local"',
        sort: '-data_entrada',
        expand: 'solicitacao_id,condomino_id,visitante_id,veiculo_id',
      })
      setEntradas(resEntradas)

      // Condôminos para controle de pátio
      const resCond = await pb.collection<CondominoRecord>('condominos').getFullList()
      setCondominos(resCond)

      // Solicitações autorizadas prontas para Check-in
      const resSol = await pb.collection<SolicitacaoRecord>('solicitacoes').getFullList({
        filter: 'status = "autorizado"',
        sort: '-updated',
        expand: 'condomino_id,visitante_id,veiculo_id',
      })
      setSolicitacoesAutorizadas(resSol)
    } catch (err) {
      console.error('Erro ao carregar dados do No Local:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregarDados()
  }, [carregarDados])

  // Realtime updates via hook oficial
  useRealtime<EntradaSaidaRecord>('entradas_saidas', () => {
    carregarDados()
  })

  useRealtime<SolicitacaoRecord>('solicitacoes', () => {
    carregarDados()
  })

  // Cálculo de lotação de pátio por galpão/unidade
  const lotacaoPorCondomino = useMemo(() => {
    const mapa: Record<
      string,
      { ocupadas: number; limite: number; unidade: string; razao: string }
    > = {}

    condominos.forEach((c) => {
      mapa[c.id] = {
        ocupadas: 0,
        limite: c.vagas_patio || 2,
        unidade: c.unidade,
        razao: c.razao_social,
      }
    })

    entradas.forEach((e) => {
      // Conta veículo no pátio
      if (e.veiculo_id && mapa[e.condomino_id]) {
        mapa[e.condomino_id].ocupadas += 1
      }
    })

    return mapa
  }, [condominos, entradas])

  // Registrar Check-in (Entrada) - Critério 2: vincula veículo ao registro de entrada/saída
  const handleRegistrarCheckIn = async () => {
    if (!selectedSolParaEntrada) {
      toast.error('Selecione uma solicitação autorizada')
      return
    }

    const sol = solicitacoesAutorizadas.find((s) => s.id === selectedSolParaEntrada)
    if (!sol) return

    try {
      const dataAgora = new Date().toISOString()
      const novoRegistro = await pb.collection<EntradaSaidaRecord>('entradas_saidas').create({
        solicitacao_id: sol.id,
        condomino_id: sol.condomino_id,
        visitante_id: sol.visitante_id,
        veiculo_id: sol.veiculo_id || undefined, // Vincula o veículo se houver (Critério 2)
        status: 'no_local',
        data_entrada: dataAgora,
        tempo_limite_horas: tempoLimiteHoras,
        operador_entrada_id: user?.id || undefined,
        doca: sol.doca || '',
      })

      await registrarAuditoria({
        usuario_nome: user?.name || 'Operador Portaria',
        perfil: user?.role || 'portaria',
        acao: 'CHECK_IN_REALIZADO',
        categoria: 'portaria',
        protocolo: sol.protocolo,
        evidencia: {
          entrada_id: novoRegistro.id,
          solicitacao_id: sol.id,
          veiculo_vinculado: sol.veiculo_id || null,
          data_entrada: dataAgora,
        },
      })

      toast.success(`Check-in registrado com sucesso! Protocolo: ${sol.protocolo}`)
      setIsCheckinModalOpen(false)
      setSelectedSolParaEntrada('')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao registrar Check-in')
    }
  }

  // Registrar Check-out (Saída)
  const handleRegistrarCheckOut = async (registro: EntradaSaidaRecord) => {
    try {
      const dataAgora = new Date().toISOString()
      await pb.collection('entradas_saidas').update(registro.id, {
        status: 'concluido',
        data_saida: dataAgora,
        operador_saida_id: user?.id || undefined,
      })

      await registrarAuditoria({
        usuario_nome: user?.name || 'Operador Portaria',
        perfil: user?.role || 'portaria',
        acao: 'CHECK_OUT_REALIZADO',
        categoria: 'portaria',
        protocolo: registro.expand?.solicitacao_id?.protocolo,
        evidencia: {
          entrada_id: registro.id,
          data_entrada: registro.data_entrada,
          data_saida: dataAgora,
        },
      })

      toast.success('Check-out confirmado com sucesso!')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao realizar Check-out')
    }
  }

  // Cálculo de tempo decorrido e alerta de permanência
  const calcularPermanencia = (dataEntradaIso: string, limiteHoras: number = 4) => {
    const diffMs = Date.now() - new Date(dataEntradaIso).getTime()
    const totalMinutos = Math.floor(diffMs / 60000)
    const horas = Math.floor(totalMinutos / 60)
    const minutos = totalMinutos % 60
    const excedido = horas >= limiteHoras

    return {
      texto: `${horas}h ${minutos < 10 ? '0' : ''}${minutos}m`,
      excedido,
      horasExcedidas: horas - limiteHoras,
    }
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo do Painel */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <MapPin className="h-6 w-6 text-emerald-600 animate-pulse" />
            No Local Agora — Controle em Tempo Real
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhamento instantâneo de pessoas e veículos no condomínio, alertas de permanência e
            vagas de pátio.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={carregarDados}
            className="text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </Button>

          <Button
            type="button"
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
            onClick={() => setIsCheckinModalOpen(true)}
          >
            <LogIn className="h-4 w-4" />
            Novo Check-in
          </Button>
        </div>
      </div>

      {/* Cartões de Lotação do Pátio por Galpão/Unidade */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
          <Car className="h-4 w-4 text-primary" />
          Lotação de Vagas no Pátio por Unidade / Galpão
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(lotacaoPorCondomino).map(([condId, item]) => {
            const atingiuLimite = item.ocupadas >= item.limite
            return (
              <Card
                key={condId}
                className={`border shadow-sm transition-all ${
                  atingiuLimite ? 'border-red-400 bg-red-50/40 dark:bg-red-950/20' : 'bg-card'
                }`}
              >
                <CardContent className="p-3.5 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                      {item.unidade}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate max-w-[130px]">
                      {item.razao}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-extrabold flex items-center gap-1 justify-end">
                      <span className={atingiuLimite ? 'text-red-600' : 'text-emerald-600'}>
                        {item.ocupadas}
                      </span>
                      <span className="text-xs text-muted-foreground font-normal">
                        / {item.limite} vagas
                      </span>
                    </div>

                    {atingiuLimite ? (
                      <Badge variant="destructive" className="text-[9px] py-0 px-1.5">
                        Lotação Máxima
                      </Badge>
                    ) : (
                      <span className="text-[10px] text-emerald-600 font-medium">Disponível</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Tabela de Pessoas e Veículos no Local */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Pessoas e Veículos Presentes ({entradas.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Registros com status ativo de permanência nas instalações
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-4">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Carregando presenças...
            </div>
          ) : entradas.length === 0 ? (
            <div className="p-12 text-center space-y-2 text-muted-foreground">
              <User className="h-8 w-8 mx-auto opacity-40" />
              <p className="text-sm font-medium">
                Nenhum visitante ou veículo no local no momento.
              </p>
              <p className="text-xs text-muted-foreground">
                Clique em &quot;Novo Check-in&quot; para registrar a entrada de solicitações
                autorizadas.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Visitante / Documento</TableHead>
                    <TableHead>Destino (Unidade)</TableHead>
                    <TableHead>Veículo / Placa</TableHead>
                    <TableHead>Entrada</TableHead>
                    <TableHead>Permanência</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entradas.map((e) => {
                    const vis = e.expand?.visitante_id
                    const cond = e.expand?.condomino_id
                    const veic = e.expand?.veiculo_id
                    const perm = calcularPermanencia(e.data_entrada, e.tempo_limite_horas || 4)

                    return (
                      <TableRow
                        key={e.id}
                        className={perm.excedido ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''}
                      >
                        <TableCell>
                          <div className="font-semibold text-sm flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            {vis?.nome || 'Visitante'}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {vis?.documento_tipo}: {vis?.documento_numero}
                            {vis?.empresa_origem && ` • ${vis.empresa_origem}`}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="outline" className="font-medium text-xs">
                            {cond?.unidade || 'N/A'}
                          </Badge>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                            {cond?.razao_social}
                          </div>
                        </TableCell>

                        <TableCell>
                          {veic ? (
                            <div className="space-y-0.5">
                              <Badge className="bg-slate-800 text-white font-mono text-xs tracking-wider">
                                {veic.placa}
                              </Badge>
                              <div className="text-[11px] text-muted-foreground">
                                {veic.tipo} {veic.modelo ? `• ${veic.modelo}` : ''}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">
                              Sem veículo (Pedestre)
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-xs">
                          {new Date(e.data_entrada).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          <span className="text-[11px] text-muted-foreground block">
                            {new Date(e.data_entrada).toLocaleDateString('pt-BR')}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs font-semibold ${perm.excedido ? 'text-red-600' : 'text-foreground'}`}
                            >
                              {perm.texto}
                            </span>
                            {perm.excedido && (
                              <Badge variant="destructive" className="text-[10px] gap-1 py-0">
                                <AlertTriangle className="h-3 w-3" />
                                Limite Excedido
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-xs h-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 border-rose-200"
                            onClick={() => handleRegistrarCheckOut(e)}
                          >
                            <LogOut className="h-3.5 w-3.5 mr-1" />
                            Check-out
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de Check-in a partir de Solicitação Autorizada */}
      <Dialog open={isCheckinModalOpen} onOpenChange={setIsCheckinModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <LogIn className="h-5 w-5" />
              Realizar Check-in (Entrada de Visitante/Veículo)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Selecione uma solicitação previamente aprovada para liberar a cancela e registrar a
              entrada.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="sel-sol-entrada" className="text-xs font-medium text-foreground">
                Solicitação Autorizada
              </Label>
              <select
                id="sel-sol-entrada"
                aria-label="Solicitação Autorizada"
                value={selectedSolParaEntrada}
                onChange={(e) => setSelectedSolParaEntrada(e.target.value)}
                className="w-full text-xs h-9 rounded-md border border-input bg-background px-3 py-1 shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Selecione a autorização...</option>
                {solicitacoesAutorizadas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.protocolo} — {s.expand?.visitante_id?.nome} (
                    {s.expand?.condomino_id?.unidade})
                    {s.expand?.veiculo_id?.placa ? ` • Placa: ${s.expand.veiculo_id.placa}` : ''}
                  </option>
                ))}
              </select>

              {solicitacoesAutorizadas.length === 0 && (
                <p className="text-xs text-amber-600">
                  Nenhuma solicitação com status &quot;Autorizado&quot; no momento.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sel-tempo-limite" className="text-xs font-medium text-foreground">
                Tempo Limite de Permanência (Horas)
              </Label>
              <select
                id="sel-tempo-limite"
                aria-label="Tempo Limite de Permanência (Horas)"
                value={tempoLimiteHoras}
                onChange={(e) => setTempoLimiteHoras(Number(e.target.value))}
                className="w-full text-xs h-9 rounded-md border border-input bg-background px-3 py-1 shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value={1}>1 hora (Entrega Rápida)</option>
                <option value={2}>2 horas</option>
                <option value={4}>4 horas (Padrão)</option>
                <option value={8}>8 horas (Turno Completo / Prestador)</option>
                <option value={12}>12 horas</option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setIsCheckinModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleRegistrarCheckIn}
              disabled={!selectedSolParaEntrada}
            >
              Confirmar Entrada
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default NoLocal
