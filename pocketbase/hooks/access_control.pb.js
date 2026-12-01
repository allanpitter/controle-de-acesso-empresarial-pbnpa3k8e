// pocketbase/hooks/access_control.pb.js
// Hooks para PABX Webhook, Simulação PABX, Simulação WhatsApp, Contingência e LGPD

// 1. Endpoint Webhook real do PABX: POST /api/pabx/webhook
// Payload esperado do PRD:
// {
//   "request_id": "...", // ID da solicitacao ou protocolo
//   "status": "APPROVED" | "REJECTED",
//   "dtmf_digit": "1" | "2",
//   "duration_seconds": 45,
//   "recording_url": "https://..."
// }
routerAdd('POST', '/backend/v1/pabx/webhook', (e) => {
  const body = e.requestInfo().body
  if (!body) {
    return e.json(400, { error: 'Payload JSON ausente' })
  }

  const requestId = body.request_id || body.solicitacao_id
  const statusStr = (body.status || '').toUpperCase()
  const dtmf = body.dtmf_digit ? String(body.dtmf_digit) : ''
  const duration = Number(body.duration_seconds || 0)
  const recordingUrl = body.recording_url || ''

  if (!requestId) {
    return e.json(400, { error: 'request_id é obrigatório' })
  }

  try {
    let solicitacao = null
    try {
      solicitacao = $app.findRecordById('solicitacoes', requestId)
    } catch (_) {
      solicitacao = $app.findFirstRecordByData('solicitacoes', 'protocolo', requestId)
    }

    if (!solicitacao) {
      return e.json(404, { error: 'Solicitação não encontrada' })
    }

    const novoStatus = statusStr === 'APPROVED' ? 'autorizado' : 'negado'
    solicitacao.set('status', novoStatus)
    solicitacao.set('duracao_chamada_segundos', duration)
    solicitacao.set('dtmf_digit', dtmf)
    solicitacao.set('recording_url', recordingUrl)
    $app.save(solicitacao)

    // Registra no log de auditoria
    try {
      const auditCol = $app.findCollectionByNameOrId('auditoria')
      const audit = new Record(auditCol)
      audit.set('timestamp', new Date().toISOString())
      audit.set('usuario_nome', 'Webhook PABX/URA')
      audit.set('perfil', 'sistema')
      audit.set('acao', novoStatus === 'autorizado' ? 'PABX_APROVADO' : 'PABX_RECUSADO')
      audit.set('categoria', 'autorizacoes')
      audit.set('protocolo', solicitacao.getString('protocolo'))
      audit.set('evidencia', {
        request_id: requestId,
        status: statusStr,
        dtmf_digit: dtmf,
        duration_seconds: duration,
        recording_url: recordingUrl,
      })
      audit.set('audio_url', recordingUrl)
      $app.save(audit)
    } catch (auditErr) {
      console.log('Erro ao salvar auditoria PABX: ' + auditErr)
    }

    return e.json(200, {
      success: true,
      message: 'Retorno do PABX processado com sucesso',
      protocolo: solicitacao.getString('protocolo'),
      status: novoStatus,
      recording_url: recordingUrl,
    })
  } catch (err) {
    return e.json(500, { error: 'Falha ao processar webhook: ' + String(err) })
  }
})

// 2. Endpoint de Simulação de disparo PABX: POST /api/pabx/dispatch-simulation
routerAdd('POST', '/backend/v1/pabx/dispatch-simulation', (e) => {
  const body = e.requestInfo().body
  const requestId = body ? body.request_id || body.solicitacao_id : ''

  if (!requestId) {
    return e.json(400, { error: 'request_id é obrigatório' })
  }

  try {
    const solicitacao = $app.findRecordById('solicitacoes', requestId)
    solicitacao.set('canal', 'pabx')
    $app.save(solicitacao)

    // Auditoria
    try {
      const auditCol = $app.findCollectionByNameOrId('auditoria')
      const audit = new Record(auditCol)
      audit.set('timestamp', new Date().toISOString())
      audit.set('usuario_nome', body.operador_nome || 'Operador Portaria')
      audit.set('perfil', 'portaria')
      audit.set('acao', 'DISPARO_CHAMADA_PABX')
      audit.set('categoria', 'autorizacoes')
      audit.set('protocolo', solicitacao.getString('protocolo'))
      audit.set('evidencia', {
        solicitacao_id: requestId,
        payload_enviado: {
          request_id: requestId,
          destination_number: body.destination_number,
          authorizer_name: body.authorizer_name,
          visitor_name: body.visitor_name,
          visitor_document: body.visitor_document,
          vehicle_plate: body.vehicle_plate,
          company_name: body.company_name,
          pin_required: Boolean(body.pin_required),
        },
      })
      $app.save(audit)
    } catch (_) {}

    return e.json(200, {
      success: true,
      message: 'Chamada PABX disparada (simulação / integração)',
      protocolo: solicitacao.getString('protocolo'),
    })
  } catch (err) {
    return e.json(500, { error: String(err) })
  }
})

// 3. Endpoint de Simulação de disparo WhatsApp: POST /api/whatsapp/dispatch-simulation
routerAdd('POST', '/backend/v1/whatsapp/dispatch-simulation', (e) => {
  const body = e.requestInfo().body
  const requestId = body ? body.request_id || body.solicitacao_id : ''

  if (!requestId) {
    return e.json(400, { error: 'request_id é obrigatório' })
  }

  try {
    const solicitacao = $app.findRecordById('solicitacoes', requestId)
    const eventos = [
      {
        event: 'sent',
        timestamp: new Date().toISOString(),
        payload: { phone: body.phone, template: 'visitor_v1' },
      },
      {
        event: 'delivered',
        timestamp: new Date().toISOString(),
        payload: { message_id: 'wamid.' + Date.now() },
      },
    ]
    solicitacao.set('canal', 'whatsapp')
    solicitacao.set('whatsapp_eventos', eventos)
    $app.save(solicitacao)

    // Auditoria
    try {
      const auditCol = $app.findCollectionByNameOrId('auditoria')
      const audit = new Record(auditCol)
      audit.set('timestamp', new Date().toISOString())
      audit.set('usuario_nome', body.operador_nome || 'Operador Portaria')
      audit.set('perfil', 'portaria')
      audit.set('acao', 'DISPARO_WHATSAPP')
      audit.set('categoria', 'autorizacoes')
      audit.set('protocolo', solicitacao.getString('protocolo'))
      audit.set('evidencia', {
        eventos,
        destinatario: body.phone,
        autorizador: body.authorizer_name,
      })
      $app.save(audit)
    } catch (_) {}

    return e.json(200, {
      success: true,
      message: 'Notificação interativa do WhatsApp disparada com sucesso',
      protocolo: solicitacao.getString('protocolo'),
      eventos,
    })
  } catch (err) {
    return e.json(500, { error: String(err) })
  }
})

// 4. Endpoint de Rotina LGPD de Anonimização manual ou agendada: POST /api/lgpd/run-anonymization
routerAdd('POST', '/backend/v1/lgpd/run-anonymization', (e) => {
  const body = e.requestInfo().body || {}
  const retentionDays = Number(body.retention_days || 90)
  const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString()

  let countVisitantes = 0
  let countAudios = 0

  try {
    // Anonimizar visitantes inativos sem acessos recentes
    const visitantes = $app.findRecordsByFilter(
      'visitantes',
      "anonimizado != true && updated < '" + cutoffDate + "'",
      '',
      100,
      0,
    )
    for (const v of visitantes) {
      v.set('documento_numero', '000.***.***-00')
      v.set('telefone', '(00) 00000-0000')
      v.set('anonimizado', true)
      $app.save(v)
      countVisitantes++
    }

    // Anonimizar URLs de áudio antigas em solicitações
    const solicitacoes = $app.findRecordsByFilter(
      'solicitacoes',
      "recording_url != '' && created < '" + cutoffDate + "'",
      '',
      100,
      0,
    )
    for (const s of solicitacoes) {
      s.set('recording_url', '[LGPD_ANONIMIZADO]')
      $app.save(s)
      countAudios++
    }

    // Registrar no log
    try {
      const auditCol = $app.findCollectionByNameOrId('auditoria')
      const audit = new Record(auditCol)
      audit.set('timestamp', new Date().toISOString())
      audit.set('usuario_nome', body.usuario_nome || 'Rotina LGPD')
      audit.set('perfil', 'admin')
      audit.set('acao', 'EXECUCAO_ROTINA_LGPD')
      audit.set('categoria', 'lgpd')
      audit.set('evidencia', {
        retention_days: retentionDays,
        cutoff_date: cutoffDate,
        visitantes_anonimizados: countVisitantes,
        audios_anonimizados: countAudios,
      })
      $app.save(audit)
    } catch (_) {}

    return e.json(200, {
      success: true,
      message: 'Rotina LGPD concluída com sucesso',
      visitantes_anonimizados: countVisitantes,
      audios_anonimizados: countAudios,
      cutoff_date: cutoffDate,
    })
  } catch (err) {
    return e.json(500, { error: 'Falha na rotina LGPD: ' + String(err) })
  }
})
