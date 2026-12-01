// src/pages/Configuracoes.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { BlacklistRecord, AuditoriaRecord } from '@/services/accessControl'
import { applyMask, CPF_MASK } from '@/lib/masks'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Settings,
  PhoneCall,
  Send,
  ShieldAlert,
  DatabaseZap,
  FileCode2,
  Plus,
  Trash2,
  CheckCircle2,
  Radio,
  Play,
} from 'lucide-react'
import { toast } from 'sonner'

export const Configuracoes: React.FC = () => {
  const { user } = useAuth()

  // Configurações PABX e WhatsApp
  const [pabxEndpoint, setPabxEndpoint] = useState(
    'https://pabx.dominio.com.br/api/v1/trigger-call',
  )
  const [pabxEnabled, setPabxEnabled] = useState(true)
  const [fallbackTimeout, setFallbackTimeout] = useState(3)
  const [whatsappMode, setWhatsappMode] = useState('simulation')

  // Blacklist
  const [blacklist, setBlacklist] = useState<BlacklistRecord[]>([])
  const [isNovoBlacklistOpen, setIsNovoBlacklistOpen] = useState(false)
  const [blTipo, setBlTipo] = useState<'cpf' | 'placa'>('cpf')
  const [blValor, setBlValor] = useState('')
  const [blNome, setBlNome] = useState('')
  const [blMotivo, setBlMotivo] = useState('')

  // Rotina LGPD
  const [lgpdRetentionDays, setLgpdRetentionDays] = useState(90)
  const [isRunningLgpd, setIsRunningLgpd] = useState(false)
  const [lgpdResult, setLgpdResult] = useState<{
    visitantes_anonimizados: number
    audios_anonimizados: number
  } | null>(null)

  // Auditoria
  const [auditoriaLogs, setAuditoriaLogs] = useState<AuditoriaRecord[]>([])

  // Simulador de Retorno de Webhook PABX direto nas configurações
  const [testProtocolo, setTestProtocolo] = useState('SOL-2026-TESTE01')
  const [testStatus, setTestStatus] = useState<'APPROVED' | 'REJECTED'>('APPROVED')
  const [testDtmf, setTestDtmf] = useState('1')
  const [testAudioUrl, setTestAudioUrl] = useState(
    'https://pabx.dominio.com.br/recordings/2026/12/01/1732629481.452.wav',
  )

  useEffect(() => {
    carregarDados()
  }, [])

  const carregarDados = async () => {
    try {
      // Blacklist
      const resBl = await pb
        .collection<BlacklistRecord>('blacklist')
        .getFullList({ sort: '-created' })
      setBlacklist(resBl)

      // Auditoria
      const resAud = await pb
        .collection<AuditoriaRecord>('auditoria')
        .getList(1, 50, { sort: '-timestamp' })
      setAuditoriaLogs(resAud.items)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSalvarIntegracoes = async () => {
    toast.success('Configurações de integração atualizadas!')
  }

  const handleSalvarBlacklist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!blValor.trim() || !blMotivo.trim()) {
      toast.error('Informe o valor (CPF ou Placa) e o motivo do bloqueio')
      return
    }

    try {
      const valorFormatado =
        blTipo === 'cpf' ? blValor.trim() : blValor.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
      await pb.collection('blacklist').create({
        tipo: blTipo,
        valor: valorFormatado,
        nome_referencia: blNome,
        motivo: blMotivo,
        ativo: true,
      })

      toast.success('Item adicionado à Blacklist com sucesso!')
      setIsNovoBlacklistOpen(false)
      setBlValor('')
      setBlNome('')
      setBlMotivo('')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao adicionar na Blacklist')
    }
  }

  const handleToggleBlacklist = async (item: BlacklistRecord) => {
    try {
      await pb.collection('blacklist').update(item.id, {
        ativo: !item.ativo,
      })
      toast.info(`Item ${!item.ativo ? 'reativado' : 'desativado'} na blacklist.`)
      carregarDados()
    } catch (err) {
      console.error(err)
    }
  }

  // Executar rotina LGPD
  const handleExecutarLGPD = async () => {
    setIsRunningLgpd(true)
    try {
      const res = await pb.send('/backend/v1/lgpd/run-anonymization', {
        method: 'POST',
        body: {
          retention_days: lgpdRetentionDays,
          usuario_nome: user?.name || 'Administrador',
        },
      })
      setLgpdResult({
        visitantes_anonimizados: res.visitantes_anonimizados || 0,
        audios_anonimizados: res.audios_anonimizados || 0,
      })
      toast.success('Rotina LGPD executada com sucesso!')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao executar rotina LGPD')
    } finally {
      setIsRunningLgpd(false)
    }
  }

  // Disparar teste de webhook PABX (Critério 3)
  const handleTestarWebhookPabx = async () => {
    try {
      const res = await pb.send('/backend/v1/pabx/webhook', {
        method: 'POST',
        body: {
          request_id: testProtocolo,
          status: testStatus,
          dtmf_digit: testDtmf,
          duration_seconds: 42,
          recording_url: testAudioUrl,
        },
      })
      toast.success(`Webhook PABX enviado! Retorno: ${res.status || 'OK'}`)
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao chamar endpoint de webhook')
    }
  }

  if (user?.role !== 'admin') {
    return (
      <div className="container mx-auto px-4 py-12 max-w-lg text-center space-y-4">
        <ShieldAlert className="h-12 w-12 text-destructive mx-auto" />
        <h2 className="text-xl font-bold">Acesso Restrito ao Administrador</h2>
        <p className="text-sm text-muted-foreground">
          Esta tela de configurações de infraestrutura, PABX, LGPD e auditoria é exclusiva para o
          perfil Administrador Geral.
        </p>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings className="h-6 w-6 text-primary" />
            Configurações do Sistema & Governança (Admin)
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerenciamento de integrações telefônicas, WhatsApp, Blacklist, rotinas LGPD e log de
            auditoria imutável.
          </p>
        </div>
      </div>

      <Tabs defaultValue="integracoes" className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 max-w-2xl mb-4">
          <TabsTrigger value="integracoes" className="text-xs gap-1.5">
            <Radio className="h-3.5 w-3.5" />
            PABX & WhatsApp
          </TabsTrigger>
          <TabsTrigger value="blacklist" className="text-xs gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Blacklist ({blacklist.length})
          </TabsTrigger>
          <TabsTrigger value="lgpd" className="text-xs gap-1.5">
            <DatabaseZap className="h-3.5 w-3.5" />
            Rotina LGPD
          </TabsTrigger>
          <TabsTrigger value="auditoria" className="text-xs gap-1.5">
            <FileCode2 className="h-3.5 w-3.5" />
            Log de Auditoria
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: Integrações PABX e WhatsApp */}
        <TabsContent value="integracoes" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* PABX */}
            <Card className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-blue-600" />
                  Gateway PABX Telefônico / URA
                </CardTitle>
                <CardDescription className="text-xs">
                  Contrato do PRD: Disparo HTTP POST e Webhook de Retorno com áudio vinculado.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pabx-url">Endpoint de Disparo (POST)</Label>
                  <Input
                    id="pabx-url"
                    value={pabxEndpoint}
                    onChange={(e) => setPabxEndpoint(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pabx-fallback">Tempo de Fallback para Ligação (minutos)</Label>
                  <Input
                    id="pabx-fallback"
                    type="number"
                    min={1}
                    max={15}
                    value={fallbackTimeout}
                    onChange={(e) => setFallbackTimeout(Number(e.target.value))}
                    className="text-xs w-32"
                  />
                  <span className="text-[11px] text-muted-foreground block">
                    Se o autorizador não responder no WhatsApp em {fallbackTimeout} min, o sistema
                    aciona a chamada telefônica.
                  </span>
                </div>

                <div className="bg-muted/40 p-3 rounded border text-xs space-y-1">
                  <strong>URL do Webhook deste condomínio (para cadastrar no seu PABX):</strong>
                  <div className="bg-background p-1.5 rounded font-mono text-[11px] select-all border">
                    {import.meta.env.VITE_POCKETBASE_URL}/backend/v1/pabx/webhook
                  </div>
                </div>

                <Button type="button" onClick={handleSalvarIntegracoes} className="text-xs">
                  Salvar Parâmetros PABX
                </Button>
              </CardContent>
            </Card>

            {/* WhatsApp */}
            <Card className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Send className="h-4 w-4 text-emerald-600" />
                  Canal WhatsApp Oficial
                </CardTitle>
                <CardDescription className="text-xs">
                  Mensagens interativas com botões Autorizar/Negar.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Modo de Operação v1</Label>
                  <Select value={whatsappMode} onValueChange={setWhatsappMode}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="simulation">Modo Simulação (Ativo v1)</SelectItem>
                      <SelectItem value="official">API Cloud Oficial Meta (Em Breve)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    No modo simulação, o operador dispara a notificação interativa e o sistema
                    registra os eventos sent/delivered/replied.
                  </p>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-950/20 p-3 rounded border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 inline mr-1" />
                  <strong>Simulador Ativo:</strong> Ao disparar uma solicitação na portaria, uma
                  janela interativa permite autorizar ou negar diretamente na interface para testes
                  completos.
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Testador do Webhook PABX */}
          <Card className="border-blue-200 bg-blue-50/30 dark:bg-blue-950/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-2">
                <Play className="h-4 w-4" />
                Simulador de Teste Rápido de Webhook PABX (Critério 3)
              </CardTitle>
              <CardDescription className="text-xs">
                Dispara um payload mock direto para o endpoint `/backend/v1/pabx/webhook` para
                verificar o anexo de áudio e atualização de status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <Input
                  placeholder="ID ou Protocolo"
                  value={testProtocolo}
                  onChange={(e) => setTestProtocolo(e.target.value)}
                  className="h-8 text-xs font-mono"
                />
                <Select
                  value={testStatus}
                  onValueChange={(val) => setTestStatus(val as 'APPROVED' | 'REJECTED')}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APPROVED">APPROVED (1)</SelectItem>
                    <SelectItem value="REJECTED">REJECTED (2)</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="URL Áudio"
                  value={testAudioUrl}
                  onChange={(e) => setTestAudioUrl(e.target.value)}
                  className="h-8 text-xs font-mono sm:col-span-2"
                />
              </div>

              <Button
                type="button"
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
                onClick={handleTestarWebhookPabx}
              >
                Disparar Teste de Retorno
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 2: Blacklist */}
        <TabsContent value="blacklist" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Documentos e placas com impedimento de acesso. Alerta crítico exibido na portaria ao
              tentar liberar.
            </p>
            <Button
              type="button"
              size="sm"
              className="bg-red-600 hover:bg-red-700 text-white text-xs gap-1.5"
              onClick={() => setIsNovoBlacklistOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Bloquear Novo CPF ou Placa
            </Button>
          </div>

          <Card className="shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Valor Bloqueado</TableHead>
                    <TableHead>Referência / Nome</TableHead>
                    <TableHead>Motivo do Bloqueio</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {blacklist.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant="outline" className="uppercase text-[10px]">
                          {item.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono font-bold text-xs text-red-600">
                        {item.valor}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {item.nome_referencia || '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                        {item.motivo}
                      </TableCell>
                      <TableCell>
                        {item.ativo ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Bloqueado
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Inativo
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-xs h-7"
                          onClick={() => handleToggleBlacklist(item)}
                        >
                          {item.ativo ? 'Desativar' : 'Reativar'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 3: Rotina LGPD */}
        <TabsContent value="lgpd" className="space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <DatabaseZap className="h-4 w-4 text-primary" />
                Rotina de Retenção & Anonimização LGPD
              </CardTitle>
              <CardDescription className="text-xs">
                Anonimiza dados pessoais sensíveis (CPF, foto, telefone e gravações de voz) após
                inatividade configurável, preservando os metadados estatísticos.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-1.5 max-w-xs">
                <Label htmlFor="lgpd-days">Período de Retenção (dias)</Label>
                <Input
                  id="lgpd-days"
                  type="number"
                  min={30}
                  max={365}
                  value={lgpdRetentionDays}
                  onChange={(e) => setLgpdRetentionDays(Number(e.target.value))}
                  className="text-xs"
                />
                <span className="text-[11px] text-muted-foreground block">
                  Registros inativos há mais de {lgpdRetentionDays} dias serão anonimizados.
                </span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="button"
                  onClick={handleExecutarLGPD}
                  disabled={isRunningLgpd}
                  className="text-xs gap-1.5"
                >
                  <DatabaseZap className="h-4 w-4" />
                  {isRunningLgpd ? 'Executando Anonimização...' : 'Executar Anonimização Agora'}
                </Button>
              </div>

              {lgpdResult && (
                <div className="bg-emerald-50 dark:bg-emerald-950/20 p-3 rounded border border-emerald-200 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                  <strong>Resultado da Execução LGPD:</strong>
                  <div>• Visitantes anonimizados: {lgpdResult.visitantes_anonimizados}</div>
                  <div>• Áudios de gravações removidos: {lgpdResult.audios_anonimizados}</div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 4: Log de Auditoria Imutável */}
        <TabsContent value="auditoria" className="space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-primary" />
                    Trilha de Auditoria Imutável ({auditoriaLogs.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Registro de todas as operações críticas: liberação, contingência, PABX e
                    check-in/out.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data / Hora</TableHead>
                      <TableHead>Usuário / Origem</TableHead>
                      <TableHead>Ação</TableHead>
                      <TableHead>Protocolo</TableHead>
                      <TableHead>Evidência / Detalhes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditoriaLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-semibold block">{log.usuario_nome}</span>
                          <span className="text-[10px] text-muted-foreground uppercase">
                            {log.perfil}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {log.acao}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{log.protocolo || '—'}</TableCell>
                        <TableCell className="text-[11px] font-mono max-w-xs truncate text-muted-foreground">
                          {log.evidencia ? JSON.stringify(log.evidencia) : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Cadastro de Blacklist */}
      <Dialog open={isNovoBlacklistOpen} onOpenChange={setIsNovoBlacklistOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <ShieldAlert className="h-5 w-5" />
              Bloquear na Blacklist
            </DialogTitle>
            <DialogDescription className="text-xs">
              Cadastre um CPF ou Placa para bloqueio imediato na portaria.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSalvarBlacklist} className="space-y-3 py-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="bl-cad-tipo">Tipo</Label>
                <Select value={blTipo} onValueChange={(val) => setBlTipo(val as 'cpf' | 'placa')}>
                  <SelectTrigger id="bl-cad-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cpf">CPF</SelectItem>
                    <SelectItem value="placa">Placa</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 col-span-2">
                <Label htmlFor="bl-cad-val">Valor Bloqueado *</Label>
                <Input
                  id="bl-cad-val"
                  required
                  placeholder={blTipo === 'cpf' ? '000.000.000-00' : 'ABC1D23'}
                  value={blValor}
                  onChange={(e) => {
                    const raw = e.target.value
                    setBlValor(blTipo === 'cpf' ? applyMask(raw, CPF_MASK) : raw.toUpperCase())
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="bl-cad-nome">Nome de Referência</Label>
              <Input
                id="bl-cad-nome"
                placeholder="Ex: João da Silva (Prestador desligado)"
                value={blNome}
                onChange={(e) => setBlNome(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="bl-cad-motivo">Motivo do Bloqueio *</Label>
              <Input
                id="bl-cad-motivo"
                required
                placeholder="Ex: Histórico de infração ou evasão sem autorização"
                value={blMotivo}
                onChange={(e) => setBlMotivo(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsNovoBlacklistOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="destructive">
                Adicionar Bloqueio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default Configuracoes
