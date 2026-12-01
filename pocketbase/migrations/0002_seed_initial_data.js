migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. Seed Usuários: Admin, Portaria, Autorizador
    const seedUsers = [
      { email: 'allanpitter@gmail.com', name: 'Allan Pitter (Admin)', role: 'admin', unit: '' },
      { email: 'admin@condominio.com.br', name: 'Administrador Geral', role: 'admin', unit: '' },
      {
        email: 'portaria@condominio.com.br',
        name: 'Operador Portaria 01',
        role: 'portaria',
        unit: '',
      },
      {
        email: 'autorizador.galpao1@empresa.com.br',
        name: 'Carlos Gerente (LogTech)',
        role: 'autorizador',
        unit: 'Galpão 01',
      },
      {
        email: 'autorizador.sala204@consultoria.com.br',
        name: 'Mariana Diretora (Alfa Corp)',
        role: 'autorizador',
        unit: 'Sala 204',
      },
    ]

    for (const u of seedUsers) {
      try {
        const existing = app.findAuthRecordByEmail('_pb_users_auth_', u.email)
        existing.set('role', u.role)
        existing.set('unit_company', u.unit)
        existing.set('name', u.name)
        app.save(existing)
      } catch (_) {
        const rec = new Record(users)
        rec.setEmail(u.email)
        rec.setPassword('Skip@Pass')
        rec.setVerified(true)
        rec.set('name', u.name)
        rec.set('role', u.role)
        rec.set('unit_company', u.unit)
        app.save(rec)
      }
    }

    // 2. Seed Condôminos
    const condCol = app.findCollectionByNameOrId('condominos')
    let logtechId = ''
    let alfaId = ''

    try {
      const r1 = new Record(condCol)
      r1.set('razao_social', 'LogTech Logística Integrada S.A.')
      r1.set('nome_fantasia', 'LogTech Galpão 01')
      r1.set('cnpj', '12.345.678/0001-90')
      r1.set('unidade', 'Galpão 01')
      r1.set('status', 'ativo')
      r1.set('vagas_patio', 4)
      app.save(r1)
      logtechId = r1.id
    } catch (_) {}

    try {
      const r2 = new Record(condCol)
      r2.set('razao_social', 'Alfa Consultoria e Auditoria Ltda')
      r2.set('nome_fantasia', 'Alfa Corp')
      r2.set('cnpj', '98.765.432/0001-10')
      r2.set('unidade', 'Sala 204')
      r2.set('status', 'ativo')
      r2.set('vagas_patio', 2)
      app.save(r2)
      alfaId = r2.id
    } catch (_) {}

    // 3. Seed Autorizadores com Prioridade e PIN
    const autCol = app.findCollectionByNameOrId('autorizadores')
    if (logtechId) {
      try {
        const a1 = new Record(autCol)
        a1.set('condomino_id', logtechId)
        a1.set('nome', 'Carlos Gerente de Operações')
        a1.set('cargo', 'Gerente de Logística')
        a1.set('email', 'autorizador.galpao1@empresa.com.br')
        a1.set('telefone', '(11) 98765-4321')
        a1.set('prioridade', 1)
        a1.set('pin_code', '1234')
        a1.set('ativo', true)
        app.save(a1)

        const a2 = new Record(autCol)
        a2.set('condomino_id', logtechId)
        a2.set('nome', 'Roberto Supervisor Noturno')
        a2.set('cargo', 'Supervisor de Pátio')
        a2.set('email', 'roberto.patio@logtech.com.br')
        a2.set('telefone', '(11) 97654-3210')
        a2.set('prioridade', 2)
        a2.set('pin_code', '5678')
        a2.set('ativo', true)
        app.save(a2)
      } catch (_) {}
    }

    // 4. Seed Blacklist (CPF e Placa com alerta crítico)
    const blCol = app.findCollectionByNameOrId('blacklist')
    try {
      const b1 = new Record(blCol)
      b1.set('tipo', 'cpf')
      b1.set('valor', '111.444.777-35')
      b1.set('nome_referencia', 'Marcos da Silva (Ex-prestador)')
      b1.set(
        'motivo',
        'Tentativa de furto em 12/2024. Acesso permanentemente bloqueado pela administração.',
      )
      b1.set('ativo', true)
      app.save(b1)

      const b2 = new Record(blCol)
      b2.set('tipo', 'placa')
      b2.set('valor', 'ABC1D23')
      b2.set('nome_referencia', 'Caminhão Baú Vermelho')
      b2.set(
        'motivo',
        'Veículo com histórico de evasão sem autorização fiscal e danos à cancela principal.',
      )
      b2.set('ativo', true)
      app.save(b2)
    } catch (_) {}

    // 5. Seed Configurações do Sistema
    const cfgCol = app.findCollectionByNameOrId('configuracoes')
    const configs = [
      {
        chave: 'pabx_endpoint',
        valor: { url: 'https://pabx.dominio.com.br/api/v1/trigger-call', enabled: true },
        descricao: 'Endpoint de disparo de chamada telefônica automatizada com URA e gravação',
      },
      {
        chave: 'whatsapp_config',
        valor: {
          mode: 'simulation',
          sender_phone: '+5511999998888',
          template_name: 'visitor_approval_v1',
        },
        descricao: 'Configuração do canal WhatsApp oficial / simulação interativa',
      },
      {
        chave: 'fallback_timeout_minutes',
        valor: { minutes: 3 },
        descricao:
          'Tempo máximo para resposta no WhatsApp antes do fallback automático para chamada telefônica PABX',
      },
      {
        chave: 'lgpd_retention',
        valor: { retention_days: 90, auto_anonymize: true, cron_schedule: '0 3 * * *' },
        descricao: 'Rotina de retenção e anonimização de dados pessoais (CPF, foto, áudio de voz)',
      },
    ]

    for (const c of configs) {
      try {
        const rec = new Record(cfgCol)
        rec.set('chave', c.chave)
        rec.set('valor', c.valor)
        rec.set('descricao', c.descricao)
        app.save(rec)
      } catch (_) {}
    }
  },
  (app) => {
    // rollback
  },
)
