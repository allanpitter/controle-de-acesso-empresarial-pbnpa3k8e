// src/pages/Relatorios.tsx
import React, { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { SolicitacaoRecord, CondominoRecord } from '@/services/accessControl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  FileText,
  Download,
  Filter,
  Calendar,
  Building2,
  Printer,
  FileSpreadsheet,
} from 'lucide-react'
import { toast } from 'sonner'

export const Relatorios: React.FC = () => {
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoRecord[]>([])
  const [condominos, setCondominos] = useState<CondominoRecord[]>([])

  // Filtros combinados (Critério 5)
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [condominoId, setCondominoId] = useState('todos')
  const [visitanteFiltro, setVisitanteFiltro] = useState('')
  const [placaFiltro, setPlacaFiltro] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('todos')
  const [canalFiltro, setCanalFiltro] = useState('todos')

  const [loading, setLoading] = useState(false)

  useEffect(() => {
    pb.collection<CondominoRecord>('condominos')
      .getFullList({ sort: 'unidade' })
      .then(setCondominos)
      .catch(console.error)

    carregarDados()
  }, [])

  const carregarDados = async () => {
    try {
      setLoading(true)
      const res = await pb.collection<SolicitacaoRecord>('solicitacoes').getFullList({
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

  // Aplicação dos filtros combinados
  const registrosFiltrados = solicitacoes.filter((item) => {
    // Período
    if (dataInicio) {
      const dItem = new Date(item.created).toISOString().slice(0, 10)
      if (dItem < dataInicio) return false
    }
    if (dataFim) {
      const dItem = new Date(item.created).toISOString().slice(0, 10)
      if (dItem > dataFim) return false
    }

    // Condômino
    if (condominoId !== 'todos' && item.condomino_id !== condominoId) return false

    // Visitante (nome ou documento)
    if (visitanteFiltro.trim()) {
      const vTerm = visitanteFiltro.toLowerCase()
      const vNome = item.expand?.visitante_id?.nome.toLowerCase() || ''
      const vDoc = item.expand?.visitante_id?.documento_numero.toLowerCase() || ''
      if (!vNome.includes(vTerm) && !vDoc.includes(vTerm)) return false
    }

    // Placa
    if (placaFiltro.trim()) {
      const pTerm = placaFiltro.toLowerCase().replace(/[^a-z0-9]/g, '')
      const itemPlaca = (item.expand?.veiculo_id?.placa || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
      if (!itemPlaca.includes(pTerm)) return false
    }

    // Status
    if (statusFiltro !== 'todos' && item.status !== statusFiltro) return false

    // Canal
    if (canalFiltro !== 'todos' && item.canal !== canalFiltro) return false

    return true
  })

  // Exportação CSV (Critério 5)
  const handleExportCSV = () => {
    if (registrosFiltrados.length === 0) {
      toast.error('Nenhum registro para exportar com estes filtros.')
      return
    }

    const headers = [
      'Protocolo',
      'Data/Hora',
      'Unidade',
      'Condomino',
      'Visitante',
      'Documento',
      'Placa',
      'Tipo Veiculo',
      'Status',
      'Canal',
      'Autorizador',
    ]

    const rows = registrosFiltrados.map((s) => [
      `"${s.protocolo}"`,
      `"${new Date(s.created).toLocaleString('pt-BR')}"`,
      `"${s.expand?.condomino_id?.unidade || ''}"`,
      `"${s.expand?.condomino_id?.razao_social || ''}"`,
      `"${s.expand?.visitante_id?.nome || ''}"`,
      `"${s.expand?.visitante_id?.documento_numero || ''}"`,
      `"${s.expand?.veiculo_id?.placa || ''}"`,
      `"${s.expand?.veiculo_id?.tipo || ''}"`,
      `"${s.status}"`,
      `"${s.canal}"`,
      `"${s.autorizador_nome || ''}"`,
    ])

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `relatorio_acessos_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast.success(`Exportado ${registrosFiltrados.length} registros para CSV!`)
  }

  // Exportação PDF via Janela de Impressão Formatada (Critério 5)
  const handleExportPDF = () => {
    if (registrosFiltrados.length === 0) {
      toast.error('Nenhum registro para imprimir/gerar PDF.')
      return
    }

    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      toast.error('Permita popups no navegador para gerar o relatório impresso/PDF.')
      return
    }

    const rowsHtml = registrosFiltrados
      .map(
        (s) => `
      <tr>
        <td style="padding: 6px; border: 1px solid #ddd; font-family: monospace;">${s.protocolo}</td>
        <td style="padding: 6px; border: 1px solid #ddd;">${new Date(s.created).toLocaleString('pt-BR')}</td>
        <td style="padding: 6px; border: 1px solid #ddd;">${s.expand?.condomino_id?.unidade || ''} - ${s.expand?.condomino_id?.razao_social || ''}</td>
        <td style="padding: 6px; border: 1px solid #ddd;">${s.expand?.visitante_id?.nome || ''} (${s.expand?.visitante_id?.documento_numero || ''})</td>
        <td style="padding: 6px; border: 1px solid #ddd; font-family: monospace;">${s.expand?.veiculo_id?.placa || 'Pedestre'}</td>
        <td style="padding: 6px; border: 1px solid #ddd; text-transform: uppercase; font-weight: bold;">${s.status}</td>
        <td style="padding: 6px; border: 1px solid #ddd;">${s.canal}</td>
      </tr>
    `,
      )
      .join('')

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Relatório de Controle de Acesso — PortariaSeg</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 20px; font-size: 11px; }
            h1 { font-size: 16px; margin-bottom: 4px; }
            p { margin: 2px 0 15px 0; color: #555; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background: #f2f2f2; padding: 8px; border: 1px solid #ddd; text-align: left; }
          </style>
        </head>
        <body>
          <h1>Relatório Consolidado de Controle de Acesso Empresarial</h1>
          <p>Emitido em: ${new Date().toLocaleString('pt-BR')} | Total de registros: ${registrosFiltrados.length}</p>
          <table>
            <thead>
              <tr>
                <th>Protocolo</th>
                <th>Data/Hora</th>
                <th>Unidade / Condômino</th>
                <th>Visitante / Documento</th>
                <th>Placa</th>
                <th>Status</th>
                <th>Canal</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
    toast.success('Janela de impressão e geração de PDF aberta!')
  }

  const limparFiltros = () => {
    setDataInicio('')
    setDataFim('')
    setCondominoId('todos')
    setVisitanteFiltro('')
    setPlacaFiltro('')
    setStatusFiltro('todos')
    setCanalFiltro('todos')
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl space-y-6">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            Relatórios Gerenciais & Auditoria de Acessos
          </h1>
          <p className="text-sm text-muted-foreground">
            Filtros combinados e exportação funcional em PDF e CSV para compliance e gestão de
            portaria.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="text-xs gap-1.5"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Exportar CSV
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleExportPDF}
            className="text-xs gap-1.5 bg-primary text-primary-foreground"
          >
            <Printer className="h-4 w-4" />
            Exportar / Imprimir PDF
          </Button>
        </div>
      </div>

      {/* Painel de Filtros Combinados (Critério 5) */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" />
              Filtros Combinados
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={limparFiltros}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              Limpar Filtros
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {/* Período Início */}
            <div className="space-y-1">
              <Label htmlFor="rel-data-inicio" className="text-xs font-medium text-foreground">
                Data Inicial
              </Label>
              <Input
                id="rel-data-inicio"
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            {/* Período Fim */}
            <div className="space-y-1">
              <Label htmlFor="rel-data-fim" className="text-xs font-medium text-foreground">
                Data Final
              </Label>
              <Input
                id="rel-data-fim"
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            {/* Condômino */}
            <div className="space-y-1">
              <Label htmlFor="rel-condomino" className="text-xs font-medium text-foreground">
                Condômino / Empresa
              </Label>
              <select
                id="rel-condomino"
                aria-label="Condômino / Empresa"
                value={condominoId}
                onChange={(e) => setCondominoId(e.target.value)}
                className="w-full h-8 text-xs rounded border bg-background px-2"
              >
                <option value="todos">Todos os Condôminos</option>
                {condominos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.unidade} — {c.razao_social}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <Label htmlFor="rel-status" className="text-xs font-medium text-foreground">
                Status da Liberação
              </Label>
              <select
                id="rel-status"
                aria-label="Status da Liberação"
                value={statusFiltro}
                onChange={(e) => setStatusFiltro(e.target.value)}
                className="w-full h-8 text-xs rounded border bg-background px-2"
              >
                <option value="todos">Todos os Status</option>
                <option value="autorizado">Autorizado</option>
                <option value="pendente">Pendente</option>
                <option value="negado">Negado</option>
                <option value="expirado">Expirado</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Visitante */}
            <div className="space-y-1">
              <Label htmlFor="rel-visitante" className="text-xs font-medium text-foreground">
                Visitante (Nome ou Doc)
              </Label>
              <Input
                id="rel-visitante"
                placeholder="Ex: Carlos ou CPF"
                value={visitanteFiltro}
                onChange={(e) => setVisitanteFiltro(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            {/* Placa */}
            <div className="space-y-1">
              <Label htmlFor="rel-placa" className="text-xs font-medium text-foreground">
                Placa do Veículo
              </Label>
              <Input
                id="rel-placa"
                placeholder="Ex: ABC1D23"
                value={placaFiltro}
                onChange={(e) => setPlacaFiltro(e.target.value)}
                className="h-8 text-xs uppercase"
              />
            </div>

            {/* Canal */}
            <div className="space-y-1">
              <Label htmlFor="rel-canal" className="text-xs font-medium text-foreground">
                Canal de Autorização
              </Label>
              <select
                id="rel-canal"
                aria-label="Canal de Autorização"
                value={canalFiltro}
                onChange={(e) => setCanalFiltro(e.target.value)}
                className="w-full h-8 text-xs rounded border bg-background px-2"
              >
                <option value="todos">Todos os Canais</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="pabx">PABX Telefônico</option>
                <option value="contingencia_manual">Contingência Manual</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resultados do Relatório */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">
              Registros Localizados ({registrosFiltrados.length})
            </CardTitle>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-4">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Filtrando dados...</div>
          ) : registrosFiltrados.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Nenhum registro encontrado com estes filtros.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo</TableHead>
                    <TableHead>Data / Hora</TableHead>
                    <TableHead>Unidade / Empresa</TableHead>
                    <TableHead>Visitante / Documento</TableHead>
                    <TableHead>Veículo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Canal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrosFiltrados.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs font-bold">{s.protocolo}</TableCell>
                      <TableCell className="text-xs">
                        {new Date(s.created).toLocaleString('pt-BR')}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-semibold block">
                          {s.expand?.condomino_id?.unidade}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {s.expand?.condomino_id?.razao_social}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium block">{s.expand?.visitante_id?.nome}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {s.expand?.visitante_id?.documento_tipo}:{' '}
                          {s.expand?.visitante_id?.documento_numero}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {s.expand?.veiculo_id?.placa ? (
                          <Badge variant="outline" className="font-mono text-xs">
                            {s.expand.veiculo_id.placa}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Pedestre</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            s.status === 'autorizado'
                              ? 'default'
                              : s.status === 'negado'
                                ? 'destructive'
                                : 'secondary'
                          }
                          className="text-[10px] uppercase"
                        >
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        {s.canal.replace('_', ' ')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
export default Relatorios
