// src/pages/VisitantesVeiculos.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { VisitanteRecord, VeiculoRecord } from '@/services/accessControl'
import { validateDocument, isValidPlaca } from '@/lib/validators'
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
import { Users, Car, Plus, Search, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

export const VisitantesVeiculos: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'visitantes' | 'veiculos'>('visitantes')
  const [searchTerm, setSearchTerm] = useState('')

  // Visitantes
  const [visitantes, setVisitantes] = useState<VisitanteRecord[]>([])
  const [isNovoVisModalOpen, setIsNovoVisModalOpen] = useState(false)
  const [visNome, setVisNome] = useState('')
  const [visDocTipo, setVisDocTipo] = useState<'CPF' | 'RG' | 'CNH'>('CPF')
  const [visDocNum, setVisDocNum] = useState('')
  const [visEmpresa, setVisEmpresa] = useState('')
  const [visTelefone, setVisTelefone] = useState('')

  // Veículos
  const [veiculos, setVeiculos] = useState<VeiculoRecord[]>([])
  const [isNovoVeicModalOpen, setIsNovoVeicModalOpen] = useState(false)
  const [veicPlaca, setVeicPlaca] = useState('')
  const [veicTipo, setVeicTipo] = useState<
    'carro' | 'utilitario_pequeno' | 'moto' | 'caminhao' | 'van'
  >('carro')
  const [veicModelo, setVeicModelo] = useState('')
  const [veicCor, setVeicCor] = useState('')

  const carregarDados = async () => {
    try {
      const resV = await pb
        .collection<VisitanteRecord>('visitantes')
        .getFullList({ sort: '-created' })
      setVisitantes(resV)
      const resVeic = await pb
        .collection<VeiculoRecord>('veiculos')
        .getFullList({ sort: '-created' })
      setVeiculos(resVeic)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    carregarDados()
  }, [])

  // Salvar Visitante com Validação Estrita (Critério 1)
  const handleSalvarVisitante = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!visNome.trim()) {
      toast.error('Informe o nome completo do visitante')
      return
    }

    const docCheck = validateDocument(visDocTipo, visDocNum)
    if (!docCheck.valid) {
      toast.error(docCheck.message || 'Documento inválido')
      return
    }

    try {
      await pb.collection('visitantes').create({
        nome: visNome,
        documento_tipo: visDocTipo,
        documento_numero: visDocNum.trim(),
        empresa_origem: visEmpresa,
        telefone: visTelefone,
      })

      toast.success('Visitante cadastrado com sucesso!')
      setIsNovoVisModalOpen(false)
      setVisNome('')
      setVisDocNum('')
      setVisEmpresa('')
      setVisTelefone('')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cadastrar visitante')
    }
  }

  // Salvar Veículo com Validação Estrita de Placa (Critério 2)
  const handleSalvarVeiculo = async (e: React.FormEvent) => {
    e.preventDefault()
    const placaLimpa = veicPlaca.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
    if (!isValidPlaca(placaLimpa)) {
      toast.error('Placa inválida! Utilize o padrão Brasil (ABC1234) ou Mercosul (ABC1D23)')
      return
    }

    try {
      await pb.collection('veiculos').create({
        placa: placaLimpa,
        tipo: veicTipo,
        modelo: veicModelo,
        cor: veicCor,
      })

      toast.success('Veículo cadastrado com sucesso!')
      setIsNovoVeicModalOpen(false)
      setVeicPlaca('')
      setVeicModelo('')
      setVeicCor('')
      carregarDados()
    } catch (err) {
      console.error(err)
      toast.error('Erro ao cadastrar veículo')
    }
  }

  const visitantesFiltrados = visitantes.filter(
    (v) =>
      v.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.documento_numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.empresa_origem && v.empresa_origem.toLowerCase().includes(searchTerm.toLowerCase())),
  )

  const veiculosFiltrados = veiculos.filter(
    (v) =>
      v.placa.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.modelo && v.modelo.toLowerCase().includes(searchTerm.toLowerCase())) ||
      v.tipo.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Visitantes & Veículos
          </h1>
          <p className="text-sm text-muted-foreground">
            Base cadastral centralizada de pedestres, motoristas, prestadores e frotas autorizadas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'visitantes' ? (
            <Button
              type="button"
              className="bg-primary text-primary-foreground text-xs gap-1.5"
              onClick={() => setIsNovoVisModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Novo Visitante
            </Button>
          ) : (
            <Button
              type="button"
              className="bg-primary text-primary-foreground text-xs gap-1.5"
              onClick={() => setIsNovoVeicModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Novo Veículo
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as 'visitantes' | 'veiculos')}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid grid-cols-2 w-full sm:w-64">
            <TabsTrigger value="visitantes" className="text-xs gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Visitantes ({visitantes.length})
            </TabsTrigger>
            <TabsTrigger value="veiculos" className="text-xs gap-1.5">
              <Car className="h-3.5 w-3.5" />
              Veículos ({veiculos.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={
              activeTab === 'visitantes'
                ? 'Buscar nome, CPF ou empresa...'
                : 'Buscar placa ou modelo...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {activeTab === 'visitantes' && (
        <Card className="shadow-sm">
          <CardContent className="p-0 sm:p-4">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Documento Validado</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Status LGPD</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visitantesFiltrados.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-semibold text-sm">{v.nome}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {v.documento_tipo}: {v.documento_numero}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {v.empresa_origem || 'Particular / Não informada'}
                      </TableCell>
                      <TableCell className="text-xs">{v.telefone || '—'}</TableCell>
                      <TableCell>
                        {v.anonimizado ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Anonimizado (LGPD)
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                            <ShieldCheck className="h-3 w-3" />
                            Ativo
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'veiculos' && (
        <Card className="shadow-sm">
          <CardContent className="p-0 sm:p-4">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Placa Validada</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Modelo</TableHead>
                    <TableHead>Cor</TableHead>
                    <TableHead>Cadastrado em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {veiculosFiltrados.map((veic) => (
                    <TableRow key={veic.id}>
                      <TableCell>
                        <Badge className="bg-slate-900 text-white font-mono text-xs tracking-wider">
                          {veic.placa}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        {veic.tipo.replace('_', ' ')}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{veic.modelo || '—'}</TableCell>
                      <TableCell className="text-xs">{veic.cor || '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(veic.created).toLocaleDateString('pt-BR')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal Novo Visitante */}
      <Dialog open={isNovoVisModalOpen} onOpenChange={setIsNovoVisModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cadastrar Visitante</DialogTitle>
            <DialogDescription className="text-xs">
              Validação obrigatória de formato e dígito verificador para CPF/RG/CNH.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSalvarVisitante} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="vis-cad-nome">Nome Completo *</Label>
              <Input
                id="vis-cad-nome"
                required
                placeholder="Ex: Amanda Silva"
                value={visNome}
                onChange={(e) => setVisNome(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="vis-cad-tipo">Tipo</Label>
                <Select
                  value={visDocTipo}
                  onValueChange={(val) => setVisDocTipo(val as 'CPF' | 'RG' | 'CNH')}
                >
                  <SelectTrigger id="vis-cad-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CPF">CPF</SelectItem>
                    <SelectItem value="CNH">CNH</SelectItem>
                    <SelectItem value="RG">RG</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 col-span-2">
                <Label htmlFor="vis-cad-num">Nº Documento *</Label>
                <Input
                  id="vis-cad-num"
                  required
                  placeholder={visDocTipo === 'CPF' ? '000.000.000-00' : 'Documento oficial'}
                  value={visDocNum}
                  onChange={(e) => {
                    const raw = e.target.value
                    setVisDocNum(visDocTipo === 'CPF' ? applyMask(raw, CPF_MASK) : raw)
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="vis-cad-emp">Empresa de Origem</Label>
                <Input
                  id="vis-cad-emp"
                  placeholder="Ex: Total Express"
                  value={visEmpresa}
                  onChange={(e) => setVisEmpresa(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="vis-cad-tel">Telefone / WhatsApp</Label>
                <Input
                  id="vis-cad-tel"
                  placeholder="(11) 99999-9999"
                  value={visTelefone}
                  onChange={(e) => setVisTelefone(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsNovoVisModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar Visitante</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Novo Veículo */}
      <Dialog open={isNovoVeicModalOpen} onOpenChange={setIsNovoVeicModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cadastrar Veículo</DialogTitle>
            <DialogDescription className="text-xs">
              Validação estrita de padrão Brasil tradicional ou Mercosul.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSalvarVeiculo} className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="veic-cad-placa">Placa *</Label>
                <Input
                  id="veic-cad-placa"
                  required
                  placeholder="ABC1D23"
                  className="uppercase font-mono font-bold"
                  value={veicPlaca}
                  onChange={(e) => setVeicPlaca(e.target.value.toUpperCase())}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="veic-cad-tipo">Tipo</Label>
                <Select
                  value={veicTipo}
                  onValueChange={(val) =>
                    setVeicTipo(val as 'carro' | 'utilitario_pequeno' | 'moto' | 'caminhao' | 'van')
                  }
                >
                  <SelectTrigger id="veic-cad-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="carro">Carro</SelectItem>
                    <SelectItem value="utilitario_pequeno">Utilitário</SelectItem>
                    <SelectItem value="van">Van</SelectItem>
                    <SelectItem value="caminhao">Caminhão</SelectItem>
                    <SelectItem value="moto">Moto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="veic-cad-mod">Modelo</Label>
                <Input
                  id="veic-cad-mod"
                  placeholder="Ex: Renault Master"
                  value={veicModelo}
                  onChange={(e) => setVeicModelo(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="veic-cad-cor">Cor</Label>
                <Input
                  id="veic-cad-cor"
                  placeholder="Ex: Prata"
                  value={veicCor}
                  onChange={(e) => setVeicCor(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsNovoVeicModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar Veículo</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default VisitantesVeiculos
