// src/pages/Condominos.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/contexts/AuthContext'
import { CondominoRecord, AutorizadorRecord, SolicitacaoRecord } from '@/services/accessControl'
import { AudioPlayerCompact } from '@/components/AudioPlayerCompact'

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Building2,
  Users,
  History,
  Plus,
  ShieldCheck,
  Phone,
  Mail,
  KeyRound,
  CheckCircle,
  XCircle,
  Clock,
  Car,
} from 'lucide-react'
import { toast } from 'sonner'

export const Condominos: React.FC = () => {
  const { user } = useAuth()
  const [condominos, setCondominos] = useState<CondominoRecord[]>([])
  const [selectedCondomino, setSelectedCondomino] = useState<CondominoRecord | null>(null)

  // Autorizadores e Histórico do Condômino selecionado
  const [autorizadores, setAutorizadores] = useState<AutorizadorRecord[]>([])
  const [historicoAcessos, setHistoricoAcessos] = useState<SolicitacaoRecord[]>([])
  const [loadingDetails, setLoadingDetails] = useState(false)

  // Modal Novo Condômino
  const [isNovoCondModalOpen, setIsNovoCondModalOpen] = useState(false)
  const [razaoSocial, setRazaoSocial] = useState('')
  const [nomeFantasia, setNomeFantasia] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [unidade, setUnidade] = useState('')
  const [vagasPatio, setVagasPatio] = useState(4)

  // Modal Novo Autorizador
  const [isNovoAutModalOpen, setIsNovoAutModalOpen] = useState(false)
  const [autNome, setAutNome] = useState('')
  const [autCargo, setAutCargo] = useState('')
  const [autEmail, setAutEmail] = useState('')
  const [autTelefone, setAutTelefone] = useState('')
  const [autPrioridade, setAutPrioridade] = useState(1)
  const [autPin, setAutPin] = useState('')

  const carregarCondominos = async () => {
    try {
      let filter = ''
      if (user?.role === 'autorizador' && user.unit_company) {
        filter = `unidade = "${user.unit_company}"`
      }

      const res = await pb.collection<CondominoRecord>('condominos').getFullList({
        filter,
        sort: 'unidade',
      })
      setCondominos(res)
      if (res.length > 0 && !selectedCondomino) {
        setSelectedCondomino(res[0])
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    carregarCondominos()
  }, [user])

  // Carregar dados da empresa selecionada (autorizadores e histórico completo)
  useEffect(() => {
    if (!selectedCondomino) return
    const fetchDetails = async () => {
      setLoadingDetails(true)
      try {
        // Autorizadores com prioridade e PIN
        const resAut = await pb.collection<AutorizadorRecord>('autorizadores').getFullList({
          filter: `condomino_id = "${selectedCondomino.id}"`,
          sort: 'prioridade',
        })
        setAutorizadores(resAut)

        // Histórico de solicitações com player de áudio
        const resHist = await pb.collection<SolicitacaoRecord>('solicitacoes').getFullList({
          filter: `condomino_id = "${selectedCondomino.id}"`,
          sort: '-created',
          expand: 'visitante_id,veiculo_id',
        })
        setHistoricoAcessos(resHist)
      } catch (err) {
        console.error(err)
      } finally {
        setLoadingDetails(false)
      }
    }
    fetchDetails()
  }, [selectedCondomino])

  // Salvar Novo Condômino
  const handleSalvarCondomino = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!razaoSocial || !cnpj || !unidade) {
      toast.error('Preencha os campos obrigatórios da empresa')
      return
    }

    try {
      const novo = await pb.collection<CondominoRecord>('condominos').create({
        razao_social: razaoSocial,
        nome_fantasia: nomeFantasia,
        cnpj,
        unidade,
        status: 'ativo',
        vagas_patio: vagasPatio,
      })

      toast.success('Condômino/empresa cadastrado com sucesso!')
      setIsNovoCondModalOpen(false)
      setRazaoSocial('')
      setNomeFantasia('')
      setCnpj('')
      setUnidade('')
      carregarCondominos()
      setSelectedCondomino(novo)
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cadastrar condômino')
    }
  }

  // Salvar Novo Autorizador
  const handleSalvarAutorizador = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCondomino) return
    if (!autNome || !autEmail || !autTelefone) {
      toast.error('Informe nome, e-mail e telefone do autorizador')
      return
    }

    try {
      await pb.collection('autorizadores').create({
        condomino_id: selectedCondomino.id,
        nome: autNome,
        cargo: autCargo,
        email: autEmail,
        telefone: autTelefone,
        prioridade: autPrioridade,
        pin_code: autPin ? autPin.slice(0, 4) : undefined,
        ativo: true,
      })

      toast.success('Autorizador cadastrado com sucesso!')
      setIsNovoAutModalOpen(false)
      setAutNome('')
      setAutCargo('')
      setAutEmail('')
      setAutTelefone('')
      setAutPin('')
      // Recarrega autorizadores
      const resAut = await pb.collection<AutorizadorRecord>('autorizadores').getFullList({
        filter: `condomino_id = "${selectedCondomino.id}"`,
        sort: 'prioridade',
      })
      setAutorizadores(resAut)
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cadastrar autorizador')
    }
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            Condôminos, Unidades & Autorizadores
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie as empresas instaladas, seus autorizadores prioritários com PIN e consulte a
            auditoria de áudio.
          </p>
        </div>

        {user?.role === 'admin' && (
          <Button
            type="button"
            className="bg-primary text-primary-foreground text-xs gap-1.5"
            onClick={() => setIsNovoCondModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Nova Unidade / Empresa
          </Button>
        )}
      </div>

      {/* Grid: Lista de Condôminos à esquerda e Ficha Completa à direita */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Lista de Unidades */}
        <Card className="shadow-sm md:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Empresas Cadastradas ({condominos.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 space-y-1">
            {condominos.map((c) => {
              const isSelected = selectedCondomino?.id === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCondomino(c)}
                  className={`w-full text-left p-3 rounded-lg transition-colors flex flex-col gap-1 border ${
                    isSelected
                      ? 'bg-primary/10 border-primary text-primary font-medium'
                      : 'hover:bg-muted/50 border-transparent text-foreground'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs">{c.unidade}</span>
                    <Badge
                      variant={c.status === 'ativo' ? 'default' : 'secondary'}
                      className="text-[10px] py-0"
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <span className="text-xs truncate">{c.razao_social}</span>
                  <span className="text-[11px] text-muted-foreground">CNPJ: {c.cnpj}</span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        {/* Ficha com Abas: Dados, Autorizadores e Histórico com Áudio */}
        <Card className="shadow-sm md:col-span-2">
          {selectedCondomino ? (
            <>
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-primary text-primary-foreground font-bold">
                        {selectedCondomino.unidade}
                      </Badge>
                      <CardTitle className="text-lg">{selectedCondomino.razao_social}</CardTitle>
                    </div>
                    <CardDescription className="text-xs mt-1">
                      CNPJ: {selectedCondomino.cnpj} • Vagas no Pátio:{' '}
                      {selectedCondomino.vagas_patio}
                    </CardDescription>
                  </div>

                  <Badge variant="outline" className="text-xs">
                    Status: <strong className="ml-1 uppercase">{selectedCondomino.status}</strong>
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="p-4">
                <Tabs defaultValue="autorizadores" className="w-full">
                  <TabsList className="grid grid-cols-2 max-w-sm mb-4">
                    <TabsTrigger value="autorizadores" className="text-xs gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Autorizadores ({autorizadores.length})
                    </TabsTrigger>
                    <TabsTrigger value="historico" className="text-xs gap-1.5">
                      <History className="h-3.5 w-3.5" />
                      Histórico & Áudios ({historicoAcessos.length})
                    </TabsTrigger>
                  </TabsList>

                  {/* Aba 1: Autorizadores */}
                  <TabsContent value="autorizadores" className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        Pessoas autorizadas a liberar acessos pelo WhatsApp ou telefone (URA PABX).
                      </p>

                      {(user?.role === 'admin' || user?.role === 'autorizador') && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-xs gap-1"
                          onClick={() => setIsNovoAutModalOpen(true)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Adicionar Autorizador
                        </Button>
                      )}
                    </div>

                    {autorizadores.length === 0 ? (
                      <div className="text-center p-8 border border-dashed rounded-lg text-xs text-muted-foreground">
                        Nenhum autorizador cadastrado para esta empresa.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {autorizadores.map((a) => (
                          <div
                            key={a.id}
                            className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 rounded-lg border bg-card text-xs gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="font-bold text-[10px]">
                                  Prioridade #{a.prioridade}
                                </Badge>
                                <span className="font-semibold text-sm">{a.nome}</span>
                                {a.cargo && (
                                  <span className="text-muted-foreground">({a.cargo})</span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-4 text-muted-foreground text-[11px]">
                                <span className="flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  {a.telefone}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  {a.email}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {a.pin_code ? (
                                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 text-[10px] gap-1">
                                  <KeyRound className="h-3 w-3" />
                                  PIN Configurado
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-muted-foreground"
                                >
                                  Sem PIN
                                </Badge>
                              )}

                              <Badge className="bg-emerald-600 text-white text-[10px]">Ativo</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  {/* Aba 2: Histórico com Player de Áudio */}
                  <TabsContent value="historico" className="space-y-4">
                    <p className="text-xs text-muted-foreground">
                      Registro em tempo real de acessos permitidos, negados e pendentes com
                      evidência sonora gravada pela URA.
                    </p>

                    {historicoAcessos.length === 0 ? (
                      <div className="text-center p-8 border border-dashed rounded-lg text-xs text-muted-foreground">
                        Nenhum registro de acesso encontrado para este condômino.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {historicoAcessos.map((h) => {
                          const vis = h.expand?.visitante_id
                          const veic = h.expand?.veiculo_id

                          return (
                            <div
                              key={h.id}
                              className="border rounded-lg p-3.5 space-y-2.5 bg-card hover:bg-muted/10 transition-colors"
                            >
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-foreground">
                                    {h.protocolo}
                                  </span>

                                  {h.status === 'autorizado' && (
                                    <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                                      <CheckCircle className="h-3 w-3" />
                                      Autorizado
                                    </Badge>
                                  )}
                                  {h.status === 'negado' && (
                                    <Badge variant="destructive" className="text-[10px] gap-1">
                                      <XCircle className="h-3 w-3" />
                                      Negado
                                    </Badge>
                                  )}
                                  {h.status === 'pendente' && (
                                    <Badge className="bg-amber-500 text-white text-[10px] gap-1">
                                      <Clock className="h-3 w-3" />
                                      Pendente
                                    </Badge>
                                  )}

                                  <Badge variant="outline" className="text-[10px] uppercase">
                                    {h.canal.replace('_', ' ')}
                                  </Badge>
                                </div>

                                <span className="text-[11px] text-muted-foreground">
                                  {new Date(h.created).toLocaleString('pt-BR')}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
                                <div>
                                  <strong>Visitante:</strong> {vis?.nome || 'Não informado'}
                                  <br />
                                  <strong>Documento:</strong> {vis?.documento_tipo}:{' '}
                                  {vis?.documento_numero}
                                </div>

                                <div>
                                  <strong>Veículo:</strong>{' '}
                                  {veic
                                    ? `${veic.placa} (${veic.modelo || veic.tipo})`
                                    : 'Pedestre'}
                                  <br />
                                  <strong>Autorizador:</strong> {h.autorizador_nome || 'N/A'}
                                </div>
                              </div>

                              {/* Contingência (se houver) */}
                              {h.canal === 'contingencia_manual' && h.motivo_contingencia && (
                                <div className="bg-amber-50 dark:bg-amber-950/30 p-2 rounded text-xs text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                                  <strong>Justificativa da Contingência:</strong>{' '}
                                  {h.motivo_contingencia}
                                </div>
                              )}

                              {/* Player de Áudio da Gravação do PABX */}
                              {h.recording_url && (
                                <div className="pt-1">
                                  <AudioPlayerCompact
                                    url={h.recording_url}
                                    protocolo={h.protocolo}
                                    duracaoSegundos={h.duracao_chamada_segundos || 45}
                                  />
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </>
          ) : (
            <CardContent className="p-8 text-center text-xs text-muted-foreground">
              Selecione uma empresa para visualizar os detalhes.
            </CardContent>
          )}
        </Card>
      </div>

      {/* Modal Cadastro de Condômino */}
      <Dialog open={isNovoCondModalOpen} onOpenChange={setIsNovoCondModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cadastrar Nova Empresa / Unidade</DialogTitle>
            <DialogDescription className="text-xs">
              Informe a razão social, CNPJ e o galpão ou sala do condomínio.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSalvarCondomino} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="cond-razao">Razão Social *</Label>
              <Input
                id="cond-razao"
                required
                placeholder="Logística XYZ S.A."
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="cond-fantasia">Nome Fantasia</Label>
              <Input
                id="cond-fantasia"
                placeholder="XYZ Log"
                value={nomeFantasia}
                onChange={(e) => setNomeFantasia(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="cond-cnpj">CNPJ *</Label>
                <Input
                  id="cond-cnpj"
                  required
                  placeholder="00.000.000/0001-00"
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="cond-unidade">Unidade / Galpão *</Label>
                <Input
                  id="cond-unidade"
                  required
                  placeholder="Galpão 03 / Sala 102"
                  value={unidade}
                  onChange={(e) => setUnidade(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cond-vagas">Limite de Vagas no Pátio</Label>
              <Input
                id="cond-vagas"
                type="number"
                min={1}
                value={vagasPatio}
                onChange={(e) => setVagasPatio(Number(e.target.value))}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsNovoCondModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar Condômino</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Cadastro de Autorizador */}
      <Dialog open={isNovoAutModalOpen} onOpenChange={setIsNovoAutModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Autorizador — {selectedCondomino?.unidade}</DialogTitle>
            <DialogDescription className="text-xs">
              Cadastre o autorizador, defina a ordem de prioridade para acionamento e PIN opcional
              de 4 dígitos.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSalvarAutorizador} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="aut-nome">Nome Completo *</Label>
              <Input
                id="aut-nome"
                required
                placeholder="Ex: Carlos Eduardo"
                value={autNome}
                onChange={(e) => setAutNome(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="aut-cargo">Cargo / Função</Label>
              <Input
                id="aut-cargo"
                placeholder="Gerente de Operações"
                value={autCargo}
                onChange={(e) => setAutCargo(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="aut-tel">Telefone WhatsApp / PABX *</Label>
                <Input
                  id="aut-tel"
                  required
                  placeholder="(11) 98765-4321"
                  value={autTelefone}
                  onChange={(e) => setAutTelefone(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="aut-email">E-mail *</Label>
                <Input
                  id="aut-email"
                  type="email"
                  required
                  placeholder="autorizador@empresa.com"
                  value={autEmail}
                  onChange={(e) => setAutEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="aut-prio">Prioridade de Acionamento</Label>
                <Input
                  id="aut-prio"
                  type="number"
                  min={1}
                  max={10}
                  value={autPrioridade}
                  onChange={(e) => setAutPrioridade(Number(e.target.value))}
                />
                <span className="text-[10px] text-muted-foreground block">
                  1 = Primeiro a ser chamado
                </span>
              </div>

              <div className="space-y-1">
                <Label htmlFor="aut-pin">PIN de 4 dígitos (Opcional)</Label>
                <Input
                  id="aut-pin"
                  maxLength={4}
                  placeholder="1234"
                  value={autPin}
                  onChange={(e) => setAutPin(e.target.value.replace(/\D/g, ''))}
                />
                <span className="text-[10px] text-muted-foreground block">
                  Exigido na URA telefônica
                </span>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsNovoAutModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar Autorizador</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default Condominos
