// src/pages/Portaria.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import {
  CondominoRecord,
  AutorizadorRecord,
  VisitanteRecord,
  VeiculoRecord,
  SolicitacaoRecord,
  verificarBlacklist,
  registrarAuditoria,
  BlacklistRecord,
  Ocupante,
} from '@/services/accessControl'
import { validateDocument, isValidPlaca } from '@/lib/validators'
import { applyMask, CPF_MASK } from '@/lib/masks'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
  ShieldAlert,
  Car,
  User,
  PhoneCall,
  Send,
  AlertTriangle,
  Plus,
  Trash2,
  CheckCircle,
  FileCheck2,
  Clock,
  Sparkles,
  KeyRound,
  Building2,
} from 'lucide-react'
import { toast } from 'sonner'

export const Portaria: React.FC = () => {
  const { user } = useAuth()

  // Estados principais
  const [condominos, setCondominos] = useState<CondominoRecord[]>([])
  const [selectedCondominoId, setSelectedCondominoId] = useState<string>('')
  const [autorizadores, setAutorizadores] = useState<AutorizadorRecord[]>([])
  const [selectedAutorizadorId, setSelectedAutorizadorId] = useState<string>('')

  // Modalidade de liberação
  const [modalidade, setModalidade] = useState<
    'acesso_unico' | 'acesso_recorrente' | 'pre_autorizacao'
  >('acesso_unico')

  // Visitante
  const [nomeVisitante, setNomeVisitante] = useState('')
  const [docTipoVisitante, setDocTipoVisitante] = useState<'CPF' | 'RG' | 'CNH'>('CPF')
  const [docNumVisitante, setDocNumVisitante] = useState('')
  const [empresaVisitante, setEmpresaVisitante] = useState('')
  const [telVisitante, setTelVisitante] = useState('')
  const [fotoVisitante, setFotoVisitante] = useState<File | null>(null)

  // Veículo e Logística
  const [temVeiculo, setTemVeiculo] = useState(false)
  const [placa, setPlaca] = useState('')
  const [tipoVeiculo, setTipoVeiculo] = useState<
    'carro' | 'utilitario_pequeno' | 'moto' | 'caminhao' | 'van'
  >('carro')
  const [modeloVeiculo, setModeloVeiculo] = useState('')
  const [corVeiculo, setCorVeiculo] = useState('')
  const [transportadora, setTransportadora] = useState('')
  const [nfe, setNfe] = useState('')
  const [doca, setDoca] = useState('')

  // Ocupantes / Ajudantes
  const [ocupantes, setOcupantes] = useState<Ocupante[]>([])

  // Alerta de Blacklist em tempo real
  const [blacklistAlert, setBlacklistAlert] = useState<{
    bloqueado: boolean
    registros: BlacklistRecord[]
  }>({
    bloqueado: false,
    registros: [],
  })

  // Modal de Contingência Manual
  const [isContingenciaOpen, setIsContingenciaOpen] = useState(false)
  const [motivoContingencia, setMotivoContingencia] = useState('')
  const [autorizadorContingenciaNome, setAutorizadorContingenciaNome] = useState('')

  // Modal de Simulação WhatsApp Interativo
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false)
  const [currentSolicitacao, setCurrentSolicitacao] = useState<SolicitacaoRecord | null>(null)
  const [simulatedProtocol, setSimulatedProtocol] = useState('')

  // Carregamento de Condôminos
  useEffect(() => {
    pb.collection<CondominoRecord>('condominos')
      .getFullList({ sort: 'unidade' })
      .then((res) => {
        setCondominos(res)
        if (res.length > 0) {
          // Se for autorizador restrito a unidade, pré-seleciona
          if (user?.role === 'autorizador' && user.unit_company) {
            const match = res.find((c) => c.unidade === user.unit_company)
            if (match) setSelectedCondominoId(match.id)
            else setSelectedCondominoId(res[0].id)
          } else {
            setSelectedCondominoId(res[0].id)
          }
        }
      })
      .catch((err) => console.error('Erro ao buscar condôminos:', err))
  }, [user])

  // Carregamento de Autorizadores ao selecionar Condômino
  useEffect(() => {
    if (!selectedCondominoId) {
      setAutorizadores([])
      return
    }
    pb.collection<AutorizadorRecord>('autorizadores')
      .getFullList({
        filter: `condomino_id = "${selectedCondominoId}" && ativo = true`,
        sort: 'prioridade',
      })
      .then((res) => {
        setAutorizadores(res)
        if (res.length > 0) setSelectedAutorizadorId(res[0].id)
        else setSelectedAutorizadorId('')
      })
      .catch((err) => console.error('Erro ao buscar autorizadores:', err))
  }, [selectedCondominoId])

  // Verificação de Blacklist em tempo real ao digitar documento ou placa
  useEffect(() => {
    const runCheck = async () => {
      if (!docNumVisitante && !placa) {
        setBlacklistAlert({ bloqueado: false, registros: [] })
        return
      }
      const res = await verificarBlacklist(docNumVisitante, temVeiculo ? placa : undefined)
      setBlacklistAlert(res)
    }
    const timer = setTimeout(runCheck, 300)
    return () => clearTimeout(timer)
  }, [docNumVisitante, placa, temVeiculo])

  // Manipulação de Ocupantes
  const adicionarOcupante = () => {
    setOcupantes([...ocupantes, { nome: '', documento_tipo: 'CPF', documento_numero: '' }])
  }

  const atualizarOcupante = (idx: number, campo: keyof Ocupante, valor: string) => {
    const list = [...ocupantes]
    list[idx] = { ...list[idx], [campo]: valor }
    setOcupantes(list)
  }

  const removerOcupante = (idx: number) => {
    setOcupantes(ocupantes.filter((_, i) => i !== idx))
  }

  // Preenchimento de exemplo rápido para testes
  const preencherExemplo = (comVeiculo: boolean = true) => {
    setNomeVisitante('Lucas Mendes Oliveira')
    setDocTipoVisitante('CPF')
    setDocNumVisitante('123.456.789-09')
    setEmpresaVisitante('Express Log Cargas')
    setTelVisitante('(11) 98123-4567')
    if (comVeiculo) {
      setTemVeiculo(true)
      setPlaca('BRA2E19')
      setTipoVeiculo('van')
      setModeloVeiculo('Mercedes Sprinter')
      setCorVeiculo('Branca')
      setTransportadora('Rodonaves Log')
      setNfe('NF-e 8847291')
      setDoca('Doca 02')
      setOcupantes([
        {
          nome: 'Marcos Vinicius (Ajudante)',
          documento_tipo: 'CPF',
          documento_numero: '234.567.890-12',
        },
      ])
    } else {
      setTemVeiculo(false)
      setPlaca('')
      setOcupantes([])
    }
    toast.info('Dados de exemplo preenchidos com sucesso!')
  }

  // Validação estrita de formulário (Critérios de Aceite 1 e 2)
  const validarDados = (): boolean => {
    if (!selectedCondominoId) {
      toast.error('Selecione a empresa/condômino de destino')
      return false
    }

    if (!nomeVisitante.trim()) {
      toast.error('Informe o nome completo do visitante')
      return false
    }

    // Critério de Aceite 1: Não é possível concluir o cadastro sem informar um documento válido do visitante
    const docCheck = validateDocument(docTipoVisitante, docNumVisitante)
    if (!docCheck.valid) {
      toast.error(docCheck.message || 'Documento do visitante inválido')
      return false
    }

    // Critério de Aceite 1: e de todos os ocupantes, se houver veículo
    if (temVeiculo && ocupantes.length > 0) {
      for (let i = 0; i < ocupantes.length; i++) {
        const oc = ocupantes[i]
        if (!oc.nome.trim()) {
          toast.error(`Informe o nome do ocupante #${i + 1}`)
          return false
        }
        const ocCheck = validateDocument(oc.documento_tipo, oc.documento_numero)
        if (!ocCheck.valid) {
          toast.error(`Ocupante #${i + 1} (${oc.nome || 'sem nome'}): ${ocCheck.message}`)
          return false
        }
      }
    }

    // Critério de Aceite 2: Quando o acesso envolver veículo, o sistema exige a placa e vincula o veículo
    if (temVeiculo) {
      if (!placa.trim()) {
        toast.error('A placa do veículo é obrigatória quando o acesso envolver veículo')
        return false
      }
      if (!isValidPlaca(placa)) {
        toast.error('Placa do veículo inválida! Use padrão Brasil (ABC-1234) ou Mercosul (ABC1D23)')
        return false
      }
    }

    if (blacklistAlert.bloqueado) {
      toast.error('ATENÇÃO: Documento ou placa consta na BLACKLIST! Liberação bloqueada.')
      return false
    }

    return true
  }

  // Criação ou reutilização de Visitante e Veículo + Gravação da Solicitação
  const prepararRegistros = async (canalEscolhido: 'whatsapp' | 'pabx' | 'contingencia_manual') => {
    // 1. Visitante
    let visitanteId = ''
    const cleanDoc = docNumVisitante.trim()
    try {
      const existing = await pb
        .collection<VisitanteRecord>('visitantes')
        .getFirstListItem(`documento_numero = "${cleanDoc}"`)
      visitanteId = existing.id
      // Atualizar dados se necessário
      await pb.collection('visitantes').update(existing.id, {
        nome: nomeVisitante,
        empresa_origem: empresaVisitante,
        telefone: telVisitante,
      })
    } catch (_) {
      const formData = new FormData()
      formData.append('nome', nomeVisitante)
      formData.append('documento_tipo', docTipoVisitante)
      formData.append('documento_numero', cleanDoc)
      formData.append('empresa_origem', empresaVisitante)
      formData.append('telefone', telVisitante)
      if (fotoVisitante) {
        formData.append('foto', fotoVisitante)
      }
      const novoVisitante = await pb.collection('visitantes').create(formData)
      visitanteId = novoVisitante.id
    }

    // 2. Veículo (se houver)
    let veiculoId = ''
    if (temVeiculo && placa.trim()) {
      const placaFormatada = placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
      try {
        const existingV = await pb
          .collection<VeiculoRecord>('veiculos')
          .getFirstListItem(`placa = "${placaFormatada}"`)
        veiculoId = existingV.id
        await pb.collection('veiculos').update(existingV.id, {
          tipo: tipoVeiculo,
          modelo: modeloVeiculo,
          cor: corVeiculo,
        })
      } catch (_) {
        const novoV = await pb.collection('veiculos').create({
          placa: placaFormatada,
          tipo: tipoVeiculo,
          modelo: modeloVeiculo,
          cor: corVeiculo,
        })
        veiculoId = novoV.id
      }
    }

    // 3. Gerar protocolo único
    const timestampStr = Date.now().toString().slice(-6)
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase()
    const protocolo = `SOL-${new Date().getFullYear()}-${timestampStr}${randomHex}`

    // 4. Buscar autorizador selecionado
    const aut = autorizadores.find((a) => a.id === selectedAutorizadorId)

    // 5. Criar solicitação
    const solData: Record<string, unknown> = {
      protocolo,
      condomino_id: selectedCondominoId,
      visitante_id: visitanteId,
      veiculo_id: veiculoId || undefined,
      modalidade,
      status: 'pendente',
      canal: canalEscolhido,
      nfe: nfe || undefined,
      transportadora: transportadora || undefined,
      doca: doca || undefined,
      ocupantes: ocupantes.length > 0 ? ocupantes : undefined,
      autorizador_nome: aut?.nome || 'Autorizador Geral',
      operador_id: user?.id || undefined,
    }

    const solicitacaoCriada = await pb.collection<SolicitacaoRecord>('solicitacoes').create(solData)
    return { solicitacaoCriada, protocolo, aut, visitanteId, veiculoId }
  }

  // Disparo WhatsApp (Simulação)
  const handleDispararWhatsApp = async () => {
    if (!validarDados()) return

    try {
      const { solicitacaoCriada, protocolo, aut } = await prepararRegistros('whatsapp')
      setCurrentSolicitacao(solicitacaoCriada)
      setSimulatedProtocol(protocolo)

      // Chamar endpoint backend de simulação
      await pb.send('/backend/v1/whatsapp/dispatch-simulation', {
        method: 'POST',
        body: {
          solicitacao_id: solicitacaoCriada.id,
          phone: aut?.telefone || '(11) 98765-4321',
          authorizer_name: aut?.nome || 'Autorizador',
          operador_nome: user?.name || 'Operador Portaria',
        },
      })

      toast.success(`WhatsApp disparado com sucesso! Protocolo: ${protocolo}`)
      setWhatsAppModalOpen(true)
    } catch (err) {
      console.error(err)
      toast.error(
        'Erro ao disparar WhatsApp: ' + (err instanceof Error ? err.message : 'Erro desconhecido'),
      )
    }
  }

  // Disparo PABX / URA Telefônica
  const handleDispararPABX = async () => {
    if (!validarDados()) return

    try {
      const { solicitacaoCriada, protocolo, aut } = await prepararRegistros('pabx')
      const cond = condominos.find((c) => c.id === selectedCondominoId)

      // Disparo para o backend
      await pb.send('/backend/v1/pabx/dispatch-simulation', {
        method: 'POST',
        body: {
          solicitacao_id: solicitacaoCriada.id,
          destination_number: aut?.telefone || '11987654321',
          authorizer_name: aut?.nome || 'Autorizador Responsável',
          visitor_name: nomeVisitante,
          visitor_document: docNumVisitante,
          vehicle_plate: temVeiculo ? placa : 'N/A (Pedestre)',
          company_name: cond?.razao_social || 'Condomínio',
          pin_required: Boolean(aut?.pin_code),
          operador_nome: user?.name || 'Operador Portaria',
        },
      })

      toast.success(
        `Chamada PABX disparada para ${aut?.nome || 'autorizador'}! Aguardando DTMF/retorno.`,
      )
      toast.info(
        `Você pode simular o retorno da URA no simulador da tela de Autorizações ou Configurações.`,
      )
    } catch (err) {
      console.error(err)
      toast.error('Erro ao disparar chamada PABX')
    }
  }

  // Contingência Manual (Critério 4)
  const handleConfirmarContingencia = async () => {
    if (!motivoContingencia.trim()) {
      toast.error('A justificativa da contingência é obrigatória!')
      return
    }
    if (!autorizadorContingenciaNome.trim()) {
      toast.error('Informe o nome do autorizador que autorizou verbalmente/presencialmente')
      return
    }

    try {
      const { solicitacaoCriada, protocolo } = await prepararRegistros('contingencia_manual')

      // Atualiza solicitação imediatamente para 'autorizado'
      await pb.collection('solicitacoes').update(solicitacaoCriada.id, {
        status: 'autorizado',
        motivo_contingencia: motivoContingencia,
        autorizador_nome: autorizadorContingenciaNome,
      })

      // Critério 4: Registra operador responsável no log de auditoria
      await registrarAuditoria({
        usuario_nome: user?.name || 'Operador Portaria',
        perfil: user?.role || 'portaria',
        acao: 'CONTINGENCIA_MANUAL_LIBERADA',
        categoria: 'contingencia',
        protocolo,
        evidencia: {
          solicitacao_id: solicitacaoCriada.id,
          motivo_contingencia: motivoContingencia,
          autorizador_identificado: autorizadorContingenciaNome,
          operador_responsavel_id: user?.id,
          operador_responsavel_nome: user?.name,
        },
      })

      setIsContingenciaOpen(false)
      setMotivoContingencia('')
      setAutorizadorContingenciaNome('')
      toast.success(`Acesso liberado via CONTINGÊNCIA MANUAL! Protocolo: ${protocolo}`)
    } catch (err) {
      console.error(err)
      toast.error('Erro ao registrar contingência')
    }
  }

  // Simular resposta do WhatsApp (Aprovar / Recusar)
  const handleSimularRespostaWhatsApp = async (statusAprovacao: 'autorizado' | 'negado') => {
    if (!currentSolicitacao) return

    try {
      await pb.collection('solicitacoes').update(currentSolicitacao.id, {
        status: statusAprovacao,
        whatsapp_eventos: [
          ...(currentSolicitacao.whatsapp_eventos || []),
          {
            event: 'replied',
            timestamp: new Date().toISOString(),
            payload: { status: statusAprovacao, button_clicked: statusAprovacao.toUpperCase() },
          },
        ],
      })

      await registrarAuditoria({
        usuario_nome: 'Simulação WhatsApp',
        perfil: 'sistema',
        acao: statusAprovacao === 'autorizado' ? 'WHATSAPP_APROVADO' : 'WHATSAPP_NEGADO',
        categoria: 'autorizacoes',
        protocolo: currentSolicitacao.protocolo,
        evidencia: {
          solicitacao_id: currentSolicitacao.id,
          status: statusAprovacao,
        },
      })

      toast.success(`Resposta do WhatsApp registrada: ${statusAprovacao.toUpperCase()}!`)
      setWhatsAppModalOpen(false)
    } catch (err) {
      console.error(err)
      toast.error('Erro ao atualizar status pelo WhatsApp')
    }
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo / Header da Portaria */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-primary" />
            Terminal de Portaria & Liberação de Acesso
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre visitantes e veículos, valide documentos e dispare aprovações em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => preencherExemplo(true)}
            className="text-xs gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Preencher Veículo
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => preencherExemplo(false)}
            className="text-xs gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Preencher Pedestre
          </Button>
        </div>
      </div>

      {/* Alerta Crítico de Blacklist */}
      {blacklistAlert.bloqueado && (
        <Alert
          variant="destructive"
          className="border-2 border-red-600 animate-pulse bg-red-50 dark:bg-red-950/50"
        >
          <AlertTriangle className="h-6 w-6 text-red-600" />
          <AlertTitle className="text-base font-bold text-red-800 dark:text-red-300">
            ALERTA CRÍTICO DE SEGURANÇA: ITEM EM BLACKLIST DETECTADO!
          </AlertTitle>
          <AlertDescription className="text-sm text-red-700 dark:text-red-400 mt-1 space-y-1">
            <p>
              Este documento ou placa possui impedimento ativo de entrada nas dependências do
              condomínio.
            </p>
            {blacklistAlert.registros.map((item) => (
              <div key={item.id} className="bg-red-100 dark:bg-red-900/60 p-2 rounded text-xs mt-1">
                <strong>
                  {item.tipo.toUpperCase()}: {item.valor}
                </strong>{' '}
                — {item.nome_referencia}
                <br />
                <em>Motivo: {item.motivo}</em>
              </div>
            ))}
          </AlertDescription>
        </Alert>
      )}

      {/* Modalidades de Liberação */}
      <Tabs
        value={modalidade}
        onValueChange={(val) =>
          setModalidade(val as 'acesso_unico' | 'acesso_recorrente' | 'pre_autorizacao')
        }
        className="w-full"
      >
        <TabsList className="grid grid-cols-3 max-w-md">
          <TabsTrigger value="acesso_unico">Acesso Único</TabsTrigger>
          <TabsTrigger value="acesso_recorrente">Recorrente</TabsTrigger>
          <TabsTrigger value="pre_autorizacao">Pré-autorização</TabsTrigger>
        </TabsList>

        <div className="mt-2 text-xs text-muted-foreground">
          {modalidade === 'acesso_unico' &&
            '• Janela de data/hora específica para entrega ou visita pontual.'}
          {modalidade === 'acesso_recorrente' &&
            '• Período estendido com horários pré-definidos (prestadores contínuos).'}
          {modalidade === 'pre_autorizacao' &&
            '• Convite antecipado cadastrado previamente pela empresa.'}
        </div>
      </Tabs>

      {/* Grid de Cadastro da Solicitação */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna 1: Empresa & Autorizador */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Destino & Autorizador
            </CardTitle>
            <CardDescription className="text-xs">
              Selecione o condômino e quem receberá a solicitação
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sel-condomino">Condômino / Galpão / Sala</Label>
              <Select value={selectedCondominoId} onValueChange={setSelectedCondominoId}>
                <SelectTrigger id="sel-condomino">
                  <SelectValue placeholder="Selecione o condômino" />
                </SelectTrigger>
                <SelectContent>
                  {condominos.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.unidade} - {c.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="sel-autorizador">Autorizador Responsável</Label>
                <span className="text-[11px] text-muted-foreground">Ordem de Prioridade</span>
              </div>
              <Select value={selectedAutorizadorId} onValueChange={setSelectedAutorizadorId}>
                <SelectTrigger id="sel-autorizador">
                  <SelectValue placeholder="Selecione o autorizador" />
                </SelectTrigger>
                <SelectContent>
                  {autorizadores.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      Prioridade #{a.prioridade} — {a.nome} {a.cargo ? `(${a.cargo})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {autorizadores.length === 0 && (
                <p className="text-xs text-amber-600">
                  Nenhum autorizador ativo encontrado para esta unidade.
                </p>
              )}
            </div>

            {/* Ficha do Autorizador Ativo */}
            {selectedAutorizadorId && (
              <div className="bg-muted/40 p-3 rounded-lg text-xs space-y-1 border">
                {(() => {
                  const a = autorizadores.find((x) => x.id === selectedAutorizadorId)
                  if (!a) return null
                  return (
                    <>
                      <div className="font-semibold text-foreground">{a.nome}</div>
                      <div className="text-muted-foreground">Telefone: {a.telefone}</div>
                      <div className="text-muted-foreground">E-mail: {a.email}</div>
                      {a.pin_code && (
                        <Badge variant="outline" className="text-[10px] bg-background">
                          Exige PIN de 4 dígitos na URA
                        </Badge>
                      )}
                    </>
                  )
                })()}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Coluna 2: Dados do Visitante */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Visitante / Motorista
            </CardTitle>
            <CardDescription className="text-xs">
              Validação estrita de CPF, RG ou CNH (Critério 1)
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vis-nome">
                Nome completo <span className="text-destructive">*</span>
              </Label>
              <Input
                id="vis-nome"
                required
                placeholder="Ex: João Ferreira da Silva"
                value={nomeVisitante}
                onChange={(e) => setNomeVisitante(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5 col-span-1">
                <Label htmlFor="vis-doc-tipo">Tipo</Label>
                <Select
                  value={docTipoVisitante}
                  onValueChange={(val) => setDocTipoVisitante(val as 'CPF' | 'RG' | 'CNH')}
                >
                  <SelectTrigger id="vis-doc-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CPF">CPF</SelectItem>
                    <SelectItem value="CNH">CNH</SelectItem>
                    <SelectItem value="RG">RG</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="vis-doc-num">
                  Nº do Documento <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="vis-doc-num"
                  required
                  placeholder={docTipoVisitante === 'CPF' ? '000.000.000-00' : 'Número oficial'}
                  value={docNumVisitante}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (docTipoVisitante === 'CPF') {
                      setDocNumVisitante(applyMask(raw, CPF_MASK))
                    } else {
                      setDocNumVisitante(raw)
                    }
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="vis-empresa">Empresa de Origem</Label>
                <Input
                  id="vis-empresa"
                  placeholder="Ex: Correios, Mercado Livre"
                  value={empresaVisitante}
                  onChange={(e) => setEmpresaVisitante(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vis-tel">WhatsApp / Telefone</Label>
                <Input
                  id="vis-tel"
                  placeholder="(11) 90000-0000"
                  value={telVisitante}
                  onChange={(e) => setTelVisitante(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vis-foto">Foto do Visitante / Câmera</Label>
              <Input
                id="vis-foto"
                type="file"
                accept="image/*"
                onChange={(e) => setFotoVisitante(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </div>
          </CardContent>
        </Card>

        {/* Coluna 3: Veículo, NF-e e Ocupantes */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Car className="h-4 w-4 text-primary" />
                Veículo & Logística
              </CardTitle>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="chk-veiculo"
                  checked={temVeiculo}
                  onChange={(e) => setTemVeiculo(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <Label htmlFor="chk-veiculo" className="text-xs font-semibold cursor-pointer">
                  Possui Veículo?
                </Label>
              </div>
            </div>
            <CardDescription className="text-xs">
              Validação de placa e cadastro individual de ocupantes (Critério 2)
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {temVeiculo ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-placa">
                      Placa <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="veic-placa"
                      placeholder="ABC1D23 ou ABC-1234"
                      className="uppercase font-mono font-bold"
                      value={placa}
                      onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="veic-tipo">Tipo de Veículo</Label>
                    <Select
                      value={tipoVeiculo}
                      onValueChange={(val) =>
                        setTipoVeiculo(
                          val as 'carro' | 'utilitario_pequeno' | 'moto' | 'caminhao' | 'van',
                        )
                      }
                    >
                      <SelectTrigger id="veic-tipo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="carro">Carro de Passeio</SelectItem>
                        <SelectItem value="utilitario_pequeno">Utilitário Pequeno</SelectItem>
                        <SelectItem value="van">Van de Carga</SelectItem>
                        <SelectItem value="caminhao">Caminhão / Toco / Truck</SelectItem>
                        <SelectItem value="moto">Motocicleta</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-modelo">Modelo</Label>
                    <Input
                      id="veic-modelo"
                      placeholder="Ex: Fiat Fiorino"
                      value={modeloVeiculo}
                      onChange={(e) => setModeloVeiculo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-cor">Cor</Label>
                    <Input
                      id="veic-cor"
                      placeholder="Ex: Prata"
                      value={corVeiculo}
                      onChange={(e) => setCorVeiculo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-transp">Transportadora</Label>
                    <Input
                      id="veic-transp"
                      placeholder="Nome"
                      value={transportadora}
                      onChange={(e) => setTransportadora(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-nfe">NF-e</Label>
                    <Input
                      id="veic-nfe"
                      placeholder="Nº da Nota"
                      value={nfe}
                      onChange={(e) => setNfe(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="veic-doca">Doca</Label>
                    <Input
                      id="veic-doca"
                      placeholder="Doca 01"
                      value={doca}
                      onChange={(e) => setDoca(e.target.value)}
                    />
                  </div>
                </div>

                {/* Seção de Ocupantes / Ajudantes */}
                <div className="border-t pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">
                      Ocupantes Adicionais ({ocupantes.length})
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={adicionarOcupante}
                      className="h-7 text-xs gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      Adicionar
                    </Button>
                  </div>

                  {ocupantes.map((oc, idx) => (
                    <div key={idx} className="bg-muted/30 p-2 rounded border space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-muted-foreground">
                          Ocupante #{idx + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removerOcupante(idx)}
                          className="h-6 w-6 text-destructive"
                          aria-label={`Remover ocupante #${idx + 1}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>

                      <Input
                        placeholder="Nome do ocupante"
                        value={oc.nome}
                        onChange={(e) => atualizarOcupante(idx, 'nome', e.target.value)}
                        className="h-8 text-xs"
                      />

                      <div className="grid grid-cols-3 gap-1">
                        <Select
                          value={oc.documento_tipo}
                          onValueChange={(val) =>
                            atualizarOcupante(idx, 'documento_tipo', val as 'CPF' | 'RG' | 'CNH')
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CPF">CPF</SelectItem>
                            <SelectItem value="CNH">CNH</SelectItem>
                            <SelectItem value="RG">RG</SelectItem>
                          </SelectContent>
                        </Select>

                        <Input
                          placeholder="Documento"
                          value={oc.documento_numero}
                          onChange={(e) => {
                            const val =
                              oc.documento_tipo === 'CPF'
                                ? applyMask(e.target.value, CPF_MASK)
                                : e.target.value
                            atualizarOcupante(idx, 'documento_numero', val)
                          }}
                          className="col-span-2 h-8 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
                <User className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-xs">Acesso pedestre selecionado.</p>
                <p className="text-[11px] text-muted-foreground">
                  Marque &quot;Possui Veículo&quot; para registrar placa, doca, NF-e e ajudantes.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Barra de Ações e Canais de Disparo */}
      <Card className="shadow-md border-primary/20 bg-card">
        <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-4 w-4 text-primary" />
            <span>
              Fallback automático configurado: se WhatsApp não responder em 3 min, liga via PABX.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Canal WhatsApp */}
            <Button
              type="button"
              variant="default"
              onClick={handleDispararWhatsApp}
              disabled={blacklistAlert.bloqueado}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 flex-1 sm:flex-initial"
            >
              <Send className="h-4 w-4" />
              Disparar WhatsApp (Simulação)
            </Button>

            {/* Canal PABX */}
            <Button
              type="button"
              variant="default"
              onClick={handleDispararPABX}
              disabled={blacklistAlert.bloqueado}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-2 flex-1 sm:flex-initial"
            >
              <PhoneCall className="h-4 w-4" />
              Ligar via PABX / URA
            </Button>

            {/* Contingência Manual */}
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsContingenciaOpen(true)}
              className="border-amber-500 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 gap-2 flex-1 sm:flex-initial"
            >
              <FileCheck2 className="h-4 w-4" />
              Contingência Manual
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Modal de Contingência Manual (Critério 4) */}
      <Dialog open={isContingenciaOpen} onOpenChange={setIsContingenciaOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
              Liberação por Contingência Manual
            </DialogTitle>
            <DialogDescription className="text-xs">
              Utilize esta opção em caso de indisponibilidade telefônica ou internet. Esta ação
              exige justificativa obrigatória e é registrada de forma imutável na auditoria.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="cont-autorizador">
                Autorizador que autorizou (Nome e Cargo) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cont-autorizador"
                required
                placeholder="Ex: Carlos Mendes (Gerente Operacional)"
                value={autorizadorContingenciaNome}
                onChange={(e) => setAutorizadorContingenciaNome(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cont-motivo">
                Justificativa / Motivo da Contingência <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="cont-motivo"
                required
                placeholder="Ex: URA PABX ocupada no momento e autorizador deu liberação verbal via rádio comunicador da doca."
                rows={3}
                value={motivoContingencia}
                onChange={(e) => setMotivoContingencia(e.target.value)}
              />
            </div>

            <div className="bg-muted p-2 rounded text-xs text-muted-foreground">
              Operador logado responsável: <strong>{user?.name}</strong> ({user?.email})
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={() => setIsContingenciaOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={handleConfirmarContingencia}
            >
              Confirmar Liberação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Simulador Interativo do WhatsApp (v1 simulação) */}
      <Dialog open={whatsAppModalOpen} onOpenChange={setWhatsAppModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <Send className="h-5 w-5" />
              Simulador WhatsApp Interativo (v1)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Protocolo: <strong>{simulatedProtocol}</strong>. Simule a mensagem interativa enviada
              ao celular do autorizador.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-lg space-y-3">
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Mensagem Interativa Recebida no WhatsApp:
            </div>

            <div className="bg-white dark:bg-card p-3 rounded shadow-sm text-xs space-y-1.5 border">
              <p>
                🏢 <strong>Solicitação de Acesso na Portaria</strong>
              </p>
              <p>
                👤 <strong>Visitante:</strong> {nomeVisitante}
              </p>
              <p>
                🪪 <strong>Documento:</strong> {docNumVisitante} ({docTipoVisitante})
              </p>
              <p>
                🏬 <strong>Empresa:</strong> {empresaVisitante || 'Particular'}
              </p>
              {temVeiculo && (
                <p>
                  🚗 <strong>Veículo:</strong> {placa} ({tipoVeiculo})
                </p>
              )}
              <p className="text-muted-foreground pt-1">
                Você autoriza a entrada desta pessoa e veículo no condomínio?
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                onClick={() => handleSimularRespostaWhatsApp('autorizado')}
              >
                <CheckCircle className="h-4 w-4" />
                Botão: AUTORIZAR
              </Button>

              <Button
                type="button"
                variant="destructive"
                className="flex-1 gap-1"
                onClick={() => handleSimularRespostaWhatsApp('negado')}
              >
                <AlertTriangle className="h-4 w-4" />
                Botão: NEGAR
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setWhatsAppModalOpen(false)}>
              Fechar Simulador
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default Portaria
