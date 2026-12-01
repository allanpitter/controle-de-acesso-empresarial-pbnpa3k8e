migrate(
  (app) => {
    // 1. Atualizar users com role e company_id (se condômino)
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    users.fields.add(
      new SelectField({
        name: 'role',
        required: true,
        values: ['admin', 'portaria', 'autorizador'],
        maxSelect: 1,
      }),
    )
    users.fields.add(
      new TextField({
        name: 'unit_company',
        required: false,
      }),
    )
    app.save(users)

    // 2. Condôminos
    const condominos = new Collection({
      name: 'condominos',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'razao_social', type: 'text', required: true },
        { name: 'nome_fantasia', type: 'text', required: false },
        { name: 'cnpj', type: 'text', required: true },
        { name: 'unidade', type: 'text', required: true },
        {
          name: 'status',
          type: 'select',
          values: ['ativo', 'inativo', 'bloqueado'],
          maxSelect: 1,
          required: true,
        },
        { name: 'vagas_patio', type: 'number', min: 0, onlyInt: true, required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_condominos_unidade ON condominos (unidade)',
        'CREATE INDEX idx_condominos_status ON condominos (status)',
      ],
    })
    app.save(condominos)
    const condominosId = condominos.id

    // 3. Autorizadores vinculados a Condôminos
    const autorizadores = new Collection({
      name: 'autorizadores',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: 'condomino_id',
          type: 'relation',
          collectionId: condominosId,
          required: true,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'nome', type: 'text', required: true },
        { name: 'cargo', type: 'text', required: false },
        { name: 'email', type: 'email', required: true },
        { name: 'telefone', type: 'text', required: true },
        { name: 'prioridade', type: 'number', min: 1, max: 10, onlyInt: true, required: true },
        { name: 'pin_code', type: 'text', min: 4, max: 4, required: false },
        { name: 'ativo', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_autorizadores_condomino ON autorizadores (condomino_id, prioridade)',
      ],
    })
    app.save(autorizadores)

    // 4. Visitantes
    const visitantes = new Collection({
      name: 'visitantes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'nome', type: 'text', required: true },
        {
          name: 'documento_tipo',
          type: 'select',
          values: ['CPF', 'RG', 'CNH'],
          maxSelect: 1,
          required: true,
        },
        { name: 'documento_numero', type: 'text', required: true },
        { name: 'empresa_origem', type: 'text', required: false },
        { name: 'telefone', type: 'text', required: false },
        {
          name: 'foto',
          type: 'file',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        { name: 'anonimizado', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_visitantes_doc ON visitantes (documento_numero)',
        'CREATE INDEX idx_visitantes_nome ON visitantes (nome)',
      ],
    })
    app.save(visitantes)
    const visitantesId = visitantes.id

    // 5. Veículos
    const veiculos = new Collection({
      name: 'veiculos',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'placa', type: 'text', required: true },
        {
          name: 'tipo',
          type: 'select',
          values: ['carro', 'utilitario_pequeno', 'moto', 'caminhao', 'van'],
          maxSelect: 1,
          required: true,
        },
        { name: 'modelo', type: 'text', required: false },
        { name: 'cor', type: 'text', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_veiculos_placa ON veiculos (placa)'],
    })
    app.save(veiculos)
    const veiculosId = veiculos.id

    // 6. Solicitações de Acesso (Autorizações)
    const solicitacoes = new Collection({
      name: 'solicitacoes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'protocolo', type: 'text', required: true },
        {
          name: 'condomino_id',
          type: 'relation',
          collectionId: condominosId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'visitante_id',
          type: 'relation',
          collectionId: visitantesId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'veiculo_id',
          type: 'relation',
          collectionId: veiculosId,
          required: false,
          maxSelect: 1,
        },
        {
          name: 'modalidade',
          type: 'select',
          values: ['acesso_unico', 'acesso_recorrente', 'pre_autorizacao'],
          maxSelect: 1,
          required: true,
        },
        {
          name: 'status',
          type: 'select',
          values: ['pendente', 'autorizado', 'negado', 'expirado', 'cancelado'],
          maxSelect: 1,
          required: true,
        },
        {
          name: 'canal',
          type: 'select',
          values: ['whatsapp', 'pabx', 'contingencia_manual'],
          maxSelect: 1,
          required: true,
        },
        { name: 'data_inicio', type: 'date', required: false },
        { name: 'data_fim', type: 'date', required: false },
        { name: 'dias_semana', type: 'json', required: false },
        { name: 'horario_inicio', type: 'text', required: false },
        { name: 'horario_fim', type: 'text', required: false },
        { name: 'nfe', type: 'text', required: false },
        { name: 'transportadora', type: 'text', required: false },
        { name: 'doca', type: 'text', required: false },
        { name: 'ocupantes', type: 'json', required: false }, // array de { nome, documento_tipo, documento_numero }
        { name: 'motivo_contingencia', type: 'text', required: false },
        { name: 'autorizador_nome', type: 'text', required: false },
        {
          name: 'operador_id',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          required: false,
          maxSelect: 1,
        },
        { name: 'duracao_chamada_segundos', type: 'number', min: 0, required: false },
        { name: 'dtmf_digit', type: 'text', required: false },
        { name: 'recording_url', type: 'text', required: false },
        {
          name: 'recording_audio',
          type: 'file',
          maxSelect: 1,
          maxSize: 20971520,
          mimeTypes: ['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/ogg'],
          required: false,
        },
        { name: 'whatsapp_eventos', type: 'json', required: false }, // [{ event, timestamp, payload }]
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_solicitacoes_protocolo ON solicitacoes (protocolo)',
        'CREATE INDEX idx_solicitacoes_status ON solicitacoes (status)',
        'CREATE INDEX idx_solicitacoes_condomino ON solicitacoes (condomino_id)',
      ],
    })
    app.save(solicitacoes)
    const solicitacoesId = solicitacoes.id

    // 7. Entradas e Saídas (No Local Agora / Check-in e Check-out)
    const entradasSaidas = new Collection({
      name: 'entradas_saidas',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: 'solicitacao_id',
          type: 'relation',
          collectionId: solicitacoesId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'condomino_id',
          type: 'relation',
          collectionId: condominosId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'visitante_id',
          type: 'relation',
          collectionId: visitantesId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'veiculo_id',
          type: 'relation',
          collectionId: veiculosId,
          required: false,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          values: ['no_local', 'concluido'],
          maxSelect: 1,
          required: true,
        },
        { name: 'data_entrada', type: 'date', required: true },
        { name: 'data_saida', type: 'date', required: false },
        { name: 'tempo_limite_horas', type: 'number', min: 1, required: false },
        {
          name: 'operador_entrada_id',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          required: false,
          maxSelect: 1,
        },
        {
          name: 'operador_saida_id',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          required: false,
          maxSelect: 1,
        },
        { name: 'doca', type: 'text', required: false },
        { name: 'observacoes', type: 'text', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_entradas_status ON entradas_saidas (status)',
        'CREATE INDEX idx_entradas_condomino ON entradas_saidas (condomino_id)',
      ],
    })
    app.save(entradasSaidas)

    // 8. Blacklist
    const blacklist = new Collection({
      name: 'blacklist',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'tipo', type: 'select', values: ['cpf', 'placa'], maxSelect: 1, required: true },
        { name: 'valor', type: 'text', required: true },
        { name: 'nome_referencia', type: 'text', required: false },
        { name: 'motivo', type: 'text', required: true },
        { name: 'ativo', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_blacklist_valor ON blacklist (valor)'],
    })
    app.save(blacklist)

    // 9. Configurações do Sistema
    const configuracoes = new Collection({
      name: 'configuracoes',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'chave', type: 'text', required: true },
        { name: 'valor', type: 'json', required: true },
        { name: 'descricao', type: 'text', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_config_chave ON configuracoes (chave)'],
    })
    app.save(configuracoes)

    // 10. Log de Auditoria Imutável
    const auditoria = new Collection({
      name: 'auditoria',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null, // imutável: ninguém edita
      deleteRule: null, // imutável: ninguém apaga
      fields: [
        { name: 'timestamp', type: 'date', required: true },
        {
          name: 'usuario_id',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          required: false,
          maxSelect: 1,
        },
        { name: 'usuario_nome', type: 'text', required: true },
        { name: 'perfil', type: 'text', required: true },
        { name: 'ip_origem', type: 'text', required: false },
        { name: 'acao', type: 'text', required: true },
        { name: 'categoria', type: 'text', required: true },
        { name: 'protocolo', type: 'text', required: false },
        { name: 'evidencia', type: 'json', required: false },
        { name: 'audio_url', type: 'text', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_auditoria_timestamp ON auditoria (timestamp DESC)',
        'CREATE INDEX idx_auditoria_acao ON auditoria (acao)',
      ],
    })
    app.save(auditoria)
  },
  (app) => {
    const toDelete = [
      'auditoria',
      'configuracoes',
      'blacklist',
      'entradas_saidas',
      'solicitacoes',
      'veiculos',
      'visitantes',
      'autorizadores',
      'condominos',
    ]
    for (const name of toDelete) {
      try {
        const col = app.findCollectionByNameOrId(name)
        app.delete(col)
      } catch (_) {}
    }
  },
)
