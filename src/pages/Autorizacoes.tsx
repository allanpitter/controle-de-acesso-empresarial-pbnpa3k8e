// src/pages/Autorizacoes.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { useRealtime } from '@/hooks/use-realtime'
import { SolicitacaoRecord } from '@/services/accessControl'
import { AudioPlayerCompact } from '@/components/AudioPlayerCompact'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  Clock,
  CheckCircle,
  XCircle,
  Send,
  PhoneCall,
  Search,
  Building2,
  User,
  Radio,
  FileCheck2,
} from 'lucide-react'
import { toast } from 'sonner'

export const Autorizacoes: React.FC = () => {
  const { user } = useAuth()
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoRecord[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('todos')
  const [canalFilter, setCanalFilter] = useState<string>('todos')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)

  // Modal Simulador de Retorno PABX Webhook (Critério 3)
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false)
  const [simTargetSol, setSimTargetSol] = useState<SolicitacaoRecord | null>(null)
  const [simStatus, setSimStatus] = useState<'APPROVED' | 'REJECTED'>('APPROVED')
  const [simDtmf, setSimDtmf] = useState('1')
  const [simDuration, setSimDuration] = useState(45)
  const [simRecordingUrl, setSimRecordingUrl] = useState(
    'https://pabx.dominio.com.br/recordings/2026/12/01/1732629481.452.wav',
  )

  const carregarSolicitacoes = async () => {
    try {
      setLoading(true)
      let filter = ''
      if (user?.role === 'autorizador' && user.unit_company) {
        filter = `condomino_id.unidade = "${user.unit_company}"`
      }

      const res = await pb.collection<SolicitacaoRecord>('solicitacoes').getFullList({
        filter,
        sort: '-created',
        expand: 'condomino_id,visitante_id,veiculo_id',
      })
      setSolicitacoes(res)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregarSolicitacoes()
  }, [user])

  // Realtime updates
  useRealtime<SolicitacaoRecord>('solicitacoes', () => {
    carregarSolicitacoes()
  })

  // Disparar Webhook do Simulador PABX (Critério 3: atualiza status na tela da portaria em tempo real e anexa áudio)
  const handleExecutarRetornoPABX = async () => {
    if (!simTargetSol) return

    try {
      // Chama o endpoint de webhook oficial do backend Skip Cloud
      const res = await pb.send('/backend/v1/pabx/webhook', {
        method: 'POST',
        body: {
          request_id: simTargetSol.id,
          status: simStatus,
          dtmf_digit: simDtmf,
          duration_seconds: simDuration,
          recording_url: simRecordingUrl,
        },
      })

      toast.success(`Webhook PABX processado: ${simStatus}! Status atualizado e áudio vinculado.`)
      setIsSimulatorOpen(false)
      carregarSolicitacoes()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao chamar webhook do PABX')
    }
  }

  // Filtragem
  const filtradas = solicitacoes.filter((s) => {
    if (statusFilter !== 'todos' && s.status !== statusFilter) return false
    if (canalFilter !== 'todos' && s.canal !== canalFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchProt = s.protocolo.toLowerCase().includes(term)
      const matchVis = s.expand?.visitante_id?.nome.toLowerCase().includes(term)
      const matchCond = s.expand?.condomino_id?.unidade.toLowerCase().includes(term)
      const matchPlaca = s.expand?.veiculo_id?.placa.toLowerCase().includes(term)
      return matchProt || matchVis || matchCond || matchPlaca
    }
    return true
  })

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            Central de Autorizações & Solicitações
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe o status em tempo real das liberações por canal, contingências manuais e
            gravações de voz.
          </p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-card p-3 rounded-lg border shadow-sm">
        {/* Filtro Status */}
        <Tabs value={statusFilter} onValueChange={setStatusFilter} className="w-full lg:w-auto">
          <TabsList className="grid grid-cols-4 w-full lg:w-auto">
            <TabsTrigger value="todos" className="text-xs">
              Todos
            </TabsTrigger>
            <TabsTrigger value="pendente" className="text-xs">
              Pendentes
            </TabsTrigger>
            <TabsTrigger value="autorizado" className="text-xs">
              Autorizados
            </TabsTrigger>
            <TabsTrigger value="negado" className="text-xs">
              Negados
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Filtro Canal e Busca */}
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <select
            aria-label="Filtrar por canal"
            value={canalFilter}
            onChange={(e) => setCanalFilter(e.target.value)}
            className="text-xs h-9 rounded-md border border-input bg-background px-3 py-1 shadow-sm w-full sm:w-44 focus:outline-none"
          >
            <option value="todos">Todos os Canais</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="pabx">PABX Telefônico</option>
            <option value="contingencia_manual">Contingência Manual</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar protocolo, visitante, placa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Tabela de Solicitações */}
      <Card className="shadow-sm">
        <CardContent className="p-0 sm:p-4">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Carregando autorizações...
            </div>
          ) : filtradas.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              Nenhuma solicitação encontrada com os filtros selecionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo / Data</TableHead>
                    <TableHead>Visitante / Documento</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Áudio / Evidência</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtradas.map((sol) => {
                    const vis = sol.expand?.visitante_id
                    const cond = sol.expand?.condomino_id
                    const veic = sol.expand?.veiculo_id

                    return (
                      <TableRow key={sol.id}>
                        <TableCell>
                          <span className="font-mono text-xs font-bold block">{sol.protocolo}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(sol.created).toLocaleString('pt-BR')}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-sm flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            {vis?.nome || '—'}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {vis?.documento_tipo}: {vis?.documento_numero}
                            {veic && (
                              <span className="ml-1 font-mono font-medium">({veic.placa})</span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="outline" className="text-xs font-bold">
                            {cond?.unidade || 'N/A'}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground block truncate max-w-[130px]">
                            {cond?.razao_social}
                          </span>
                        </TableCell>

                        <TableCell>
                          {sol.canal === 'whatsapp' && (
                            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                              <Send className="h-3 w-3" />
                              WhatsApp
                            </Badge>
                          )}
                          {sol.canal === 'pabx' && (
                            <Badge className="bg-blue-600 text-white text-[10px] gap-1">
                              <PhoneCall className="h-3 w-3" />
                              PABX / URA
                            </Badge>
                          )}
                          {sol.canal === 'contingencia_manual' && (
                            <Badge className="bg-amber-600 text-white text-[10px] gap-1">
                              <FileCheck2 className="h-3 w-3" />
                              Contingência
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell>
                          {sol.status === 'autorizado' && (
                            <Badge className="bg-emerald-600 text-white text-xs gap-1">
                              <CheckCircle className="h-3 w-3" />
                              Autorizado
                            </Badge>
                          )}
                          {sol.status === 'negado' && (
                            <Badge variant="destructive" className="text-xs gap-1">
                              <XCircle className="h-3 w-3" />
                              Negado
                            </Badge>
                          )}
                          {sol.status === 'pendente' && (
                            <Badge className="bg-amber-500 text-white text-xs gap-1">
                              <Clock className="h-3 w-3" />
                              Pendente
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="min-w-[200px]">
                          {sol.recording_url ? (
                            <AudioPlayerCompact
                              url={sol.recording_url}
                              protocolo={sol.protocolo}
                              duracaoSegundos={sol.duracao_chamada_segundos || 45}
                            />
                          ) : sol.motivo_contingencia ? (
                            <span className="text-xs text-amber-700 dark:text-amber-300 italic block">
                              Contingência: {sol.motivo_contingencia}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Sem áudio</span>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          {/* Botão para testar simulador de webhook PABX (Critério 3) */}
                          {sol.canal === 'pabx' && sol.status === 'pendente' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 text-blue-600 border-blue-200 hover:bg-blue-50"
                              onClick={() => {
                                setSimTargetSol(sol)
                                setIsSimulatorOpen(true)
                              }}
                            >
                              <Radio className="h-3.5 w-3.5 mr-1" />
                              Simular Retorno PABX
                            </Button>
                          )}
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

      {/* Modal Simulador de Retorno PABX Webhook (Critério 3) */}
      <Dialog open={isSimulatorOpen} onOpenChange={setIsSimulatorOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <PhoneCall className="h-5 w-5" />
              Simulador de Webhook de Retorno do PABX
            </DialogTitle>
            <DialogDescription className="text-xs">
              Simula o webhook POST que o gateway de telefonia/URA envia ao concluir a ligação com
              gravação de áudio vinculada.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="bg-muted p-2 rounded">
              Protocolo Alvo: <strong>{simTargetSol?.protocolo}</strong>
              <br />
              Visitante: <strong>{simTargetSol?.expand?.visitante_id?.nome}</strong>
            </div>

            <div className="space-y-1">
              <Label htmlFor="sim-status" className="text-xs font-medium">
                Status Retornado pela URA
              </Label>
              <select
                id="sim-status"
                aria-label="Status Retornado pela URA"
                value={simStatus}
                onChange={(e) => setSimStatus(e.target.value as 'APPROVED' | 'REJECTED')}
                className="w-full h-8 text-xs rounded border bg-background px-2"
              >
                <option value="APPROVED">APPROVED (Digitou 1 para autorizar)</option>
                <option value="REJECTED">REJECTED (Digitou 2 para recusar)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="sim-dtmf" className="text-xs font-medium">
                  Dígito DTMF
                </Label>
                <Input
                  id="sim-dtmf"
                  value={simDtmf}
                  onChange={(e) => setSimDtmf(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sim-duration" className="text-xs font-medium">
                  Duração (segundos)
                </Label>
                <Input
                  id="sim-duration"
                  type="number"
                  value={simDuration}
                  onChange={(e) => setSimDuration(Number(e.target.value))}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="sim-rec-url" className="text-xs font-medium">
                URL da Gravação de Áudio (Contrato PRD)
              </Label>
              <Input
                id="sim-rec-url"
                value={simRecordingUrl}
                onChange={(e) => setSimRecordingUrl(e.target.value)}
                className="h-8 text-xs font-mono"
              />
              <span className="text-[10px] text-muted-foreground block">
                Link do arquivo .wav/.mp3 retornado pelo PABX para anexar ao log.
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setIsSimulatorOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleExecutarRetornoPABX}
            >
              Disparar Webhook
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default Autorizacoes
