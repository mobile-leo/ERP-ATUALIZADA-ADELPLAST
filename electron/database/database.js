const sqlite3 = require("sqlite3").verbose()
const path = require("path")
const fs = require("fs")
const { app } = require("electron")
const { contarRegistros, encontrarBancosAntigos, perguntarERestaurar } = require("./legacyDiscovery")
const { garantirEsquemaDeSincronizacao } = require("./syncSchema")

const PASTA_COPIAS_DOCUMENTOS = "ADELPLAST-BACKUPS"
const COPIAS_EM_DOCUMENTOS_MANTIDAS = 15

class Database {
  constructor() {
    this.db = null
    this.dbPath = null
    this.backupDir = null
    this.isInitialized = false
    this.backupScheduler = null // Será inicializado depois
    this.aposRestauracao = null // Gancho chamado após restaurar um backup local
  }

  // Inicializar banco de dados
  async initialize() {
    try {
      // Definir caminhos
      const userDataPath = app.getPath("userData")
      const dbDir = path.join(userDataPath, "database")
      this.backupDir = path.join(userDataPath, "backups")
      this.dbPath = path.join(dbDir, "erp.db")

      // Criar diretórios se não existirem
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true })
      }
      if (!fs.existsSync(this.backupDir)) {
        fs.mkdirSync(this.backupDir, { recursive: true })
      }

      // Se o banco está vazio/ausente mas há dados de uma instalação anterior, oferecer restauração
      await this.recuperarDadosAntigosSeNecessario()

      // Conectar ao banco
      await this.connect()

      // Criar tabelas
      await this.createTables()

      // Executar migrações
      await this.runMigrations()

      // Fila de sincronização com a nuvem (gatilhos); falha aqui não impede o uso do sistema
      try {
        await garantirEsquemaDeSincronizacao(this)
      } catch (syncError) {
        console.error("❌ Error preparing sync schema:", syncError)
      }

      // Cópia diária do banco fora da pasta do aplicativo
      await this.garantirCopiaDiariaEmDocumentos()

      // Inicializar agendador de backup (NOVO)
      await this.initializeBackupScheduler()

      this.isInitialized = true
      console.log("✅ Database initialized successfully")
      console.log("📁 Database path:", this.dbPath)
      console.log("💾 Backup directory:", this.backupDir)

      return true
    } catch (error) {
      console.error("❌ Database initialization failed:", error)
      throw error
    }
  }

  // Detecta banco vazio com dados antigos em outra pasta (ex.: nome do app mudou) e oferece restaurar
  async recuperarDadosAntigosSeNecessario() {
    try {
      const atual = fs.existsSync(this.dbPath) ? await contarRegistros(this.dbPath) : null
      if (atual && atual.total > 0) return false

      const candidatos = await encontrarBancosAntigos(this.dbPath, app.getPath("appData"))
      if (candidatos.length === 0) return false

      return perguntarERestaurar(this.dbPath, candidatos)
    } catch (error) {
      console.error("❌ Error checking legacy databases:", error)
      return false
    }
  }

  // Pasta fora do app onde ficam cópias do banco (Documentos do usuário)
  getPastaCopiasDocumentos() {
    return path.join(app.getPath("documents"), PASTA_COPIAS_DOCUMENTOS)
  }

  // Mantém apenas as cópias mais recentes na pasta de Documentos
  async limparCopiasAntigasEmDocumentos(pasta) {
    const arquivos = (await fs.promises.readdir(pasta))
      .filter((nome) => nome.startsWith("erp-backup-") && nome.endsWith(".db"))
      .sort()
      .reverse()

    for (const nome of arquivos.slice(COPIAS_EM_DOCUMENTOS_MANTIDAS)) {
      await fs.promises.unlink(path.join(pasta, nome))
    }
  }

  // Copia um arquivo de backup para Documentos (melhor esforço; nunca interrompe o fluxo principal)
  async copiarParaDocumentos(origem, nomeArquivo) {
    try {
      const pasta = this.getPastaCopiasDocumentos()
      await fs.promises.mkdir(pasta, { recursive: true })
      await fs.promises.copyFile(origem, path.join(pasta, nomeArquivo))
      await this.limparCopiasAntigasEmDocumentos(pasta)
    } catch (error) {
      console.warn("⚠️ Could not copy backup to Documents:", error.message)
    }
  }

  // Uma cópia por dia ao abrir o sistema, apenas se o banco tiver dados
  async garantirCopiaDiariaEmDocumentos() {
    try {
      const contagem = await contarRegistros(this.dbPath)
      if (!contagem || contagem.total === 0) return

      const hoje = new Date().toISOString().slice(0, 10)
      const pasta = this.getPastaCopiasDocumentos()
      await fs.promises.mkdir(pasta, { recursive: true })

      const jaTemHoje = (await fs.promises.readdir(pasta)).some((nome) => nome.startsWith(`erp-backup-${hoje}`))
      if (jaTemHoje) return

      await this.copiarParaDocumentos(this.dbPath, `erp-backup-${hoje}-abertura.db`)
    } catch (error) {
      console.warn("⚠️ Could not create daily copy in Documents:", error.message)
    }
  }

  // Inicializar agendador de backup (NOVO)
  async initializeBackupScheduler() {
    try {
      const BackupScheduler = require("../modules/BackupScheduler")
      this.backupScheduler = new BackupScheduler()
      await this.backupScheduler.initialize()
      console.log("✅ Backup scheduler initialized")
    } catch (error) {
      console.error("❌ Error initializing backup scheduler:", error)
      // Não falhar a inicialização do banco por causa do scheduler
    }
  }

  // Obter agendador de backup
  getBackupScheduler() {
    return this.backupScheduler
  }

  // Conectar ao banco
  connect() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error("❌ Database connection failed:", err)
          reject(err)
        } else {
          console.log("🔗 Connected to SQLite database")
          // Habilitar foreign keys
          this.db.run("PRAGMA foreign_keys = ON")
          resolve()
        }
      })
    })
  }

  // Criar tabelas
  async createTables() {
    const tables = [
      // Tabela de clientes - com campos opcionais inteligentes
      `CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        telefone TEXT,
        email TEXT,
        cnpj TEXT,
        endereco TEXT,
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
        data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP,
        ativo BOOLEAN DEFAULT 1
      )`,

      // Tabela de produtos - com custom_id e unidade_medida
      `CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        custom_id TEXT,
        nome TEXT NOT NULL,
        preco REAL NOT NULL CHECK(preco >= 0),
        estoque INTEGER NOT NULL CHECK(estoque >= 0),
        unidade_medida TEXT,
        cor TEXT,
        tamanho TEXT,
        espessura TEXT,
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
        data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP,
        ativo BOOLEAN DEFAULT 1
      )`,

      // Tabela de vendas
      `CREATE TABLE IF NOT EXISTS vendas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        total REAL NOT NULL CHECK(total > 0),
        data_venda DATETIME DEFAULT CURRENT_TIMESTAMP,
        observacoes TEXT,
        status TEXT DEFAULT 'concluida',
        responsavel_venda TEXT,
        responsavel_produto TEXT,
        FOREIGN KEY (cliente_id) REFERENCES clientes (id)
      )`,

      // Tabela de itens da venda
      `CREATE TABLE IF NOT EXISTS vendas_itens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        venda_id INTEGER NOT NULL,
        produto_id INTEGER NOT NULL,
        quantidade INTEGER NOT NULL CHECK(quantidade > 0),
        preco_unitario REAL NOT NULL CHECK(preco_unitario > 0),
        subtotal REAL NOT NULL CHECK(subtotal > 0),
        FOREIGN KEY (venda_id) REFERENCES vendas (id) ON DELETE CASCADE,
        FOREIGN KEY (produto_id) REFERENCES produtos (id)
      )`,

      // Tabela de funcionários
      `CREATE TABLE IF NOT EXISTS funcionarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK(tipo IN ('vendedor', 'producao')),
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
        data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP,
        ativo BOOLEAN DEFAULT 1
      )`,

      // Tabela de configurações
      `CREATE TABLE IF NOT EXISTS configuracoes (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL,
        data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Tabela de logs de backup
      `CREATE TABLE IF NOT EXISTS backup_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo TEXT NOT NULL,
        arquivo TEXT NOT NULL,
        tamanho INTEGER,
        data_backup DATETIME DEFAULT CURRENT_TIMESTAMP,
        sucesso BOOLEAN DEFAULT 1,
        erro TEXT
      )`,

      // Tabela de migrações para controle de versão
      `CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
    ]

    // Criar índices inteligentes para performance
    const indexes = [
      // Índices únicos APENAS para valores não nulos e não vazios
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_email_unique 
       ON clientes(email) 
       WHERE ativo = 1 AND email IS NOT NULL AND email != ''`,

      `CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_cnpj_unique 
       ON clientes(cnpj) 
       WHERE ativo = 1 AND cnpj IS NOT NULL AND cnpj != ''`,

      `CREATE UNIQUE INDEX IF NOT EXISTS idx_produtos_custom_id_unique 
       ON produtos(custom_id) 
       WHERE ativo = 1 AND custom_id IS NOT NULL AND custom_id != ''`,

      // Índices de busca
      "CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome)",
      "CREATE INDEX IF NOT EXISTS idx_clientes_ativo ON clientes(ativo)",
      "CREATE INDEX IF NOT EXISTS idx_produtos_nome ON produtos(nome)",
      "CREATE INDEX IF NOT EXISTS idx_produtos_unidade ON produtos(unidade_medida)",
      "CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos(ativo)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_cliente ON vendas(cliente_id)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data_venda)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_responsavel_venda ON vendas(responsavel_venda)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_responsavel_produto ON vendas(responsavel_produto)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_itens_venda ON vendas_itens(venda_id)",
      "CREATE INDEX IF NOT EXISTS idx_vendas_itens_produto ON vendas_itens(produto_id)",
      "CREATE INDEX IF NOT EXISTS idx_funcionarios_nome ON funcionarios(nome)",
      "CREATE INDEX IF NOT EXISTS idx_funcionarios_tipo ON funcionarios(tipo)",
      "CREATE INDEX IF NOT EXISTS idx_funcionarios_ativo ON funcionarios(ativo)",
    ]

    // Triggers para atualizar data_atualizacao
    const triggers = [
      `CREATE TRIGGER IF NOT EXISTS update_clientes_timestamp 
       AFTER UPDATE ON clientes
       BEGIN
         UPDATE clientes SET data_atualizacao = CURRENT_TIMESTAMP WHERE id = NEW.id;
       END`,

      `CREATE TRIGGER IF NOT EXISTS update_produtos_timestamp 
       AFTER UPDATE ON produtos
       BEGIN
         UPDATE produtos SET data_atualizacao = CURRENT_TIMESTAMP WHERE id = NEW.id;
       END`,

      `CREATE TRIGGER IF NOT EXISTS update_funcionarios_timestamp 
       AFTER UPDATE ON funcionarios
       BEGIN
         UPDATE funcionarios SET data_atualizacao = CURRENT_TIMESTAMP WHERE id = NEW.id;
       END`,

      // Triggers para normalizar campos vazios para NULL - SINTAXE CORRETA
      `CREATE TRIGGER IF NOT EXISTS normalize_clientes_empty_fields
       BEFORE INSERT ON clientes
       FOR EACH ROW
       WHEN NEW.email = '' OR NEW.cnpj = '' OR NEW.telefone = '' OR NEW.endereco = ''
       BEGIN
         SELECT CASE 
           WHEN NEW.email = '' THEN RAISE(IGNORE)
         END;
         UPDATE clientes SET email = NULL WHERE ROWID = NEW.ROWID AND NEW.email = '';
         UPDATE clientes SET cnpj = NULL WHERE ROWID = NEW.ROWID AND NEW.cnpj = '';
         UPDATE clientes SET telefone = NULL WHERE ROWID = NEW.ROWID AND NEW.telefone = '';
         UPDATE clientes SET endereco = NULL WHERE ROWID = NEW.ROWID AND NEW.endereco = '';
       END`,

      `CREATE TRIGGER IF NOT EXISTS normalize_clientes_empty_fields_update
       BEFORE UPDATE ON clientes
       FOR EACH ROW
       WHEN NEW.email = '' OR NEW.cnpj = '' OR NEW.telefone = '' OR NEW.endereco = ''
       BEGIN
         SELECT CASE 
           WHEN NEW.email = '' THEN RAISE(IGNORE)
         END;
         UPDATE clientes SET email = NULL WHERE ROWID = NEW.ROWID AND NEW.email = '';
         UPDATE clientes SET cnpj = NULL WHERE ROWID = NEW.ROWID AND NEW.cnpj = '';
         UPDATE clientes SET telefone = NULL WHERE ROWID = NEW.ROWID AND NEW.telefone = '';
         UPDATE clientes SET endereco = NULL WHERE ROWID = NEW.ROWID AND NEW.endereco = '';
       END`,

      // Triggers para normalizar campos vazios de vendas
      `CREATE TRIGGER IF NOT EXISTS normalize_vendas_empty_fields
       BEFORE INSERT ON vendas
       FOR EACH ROW
       WHEN NEW.responsavel_venda = '' OR NEW.responsavel_produto = ''
       BEGIN
         SELECT CASE 
           WHEN NEW.responsavel_venda = '' THEN RAISE(IGNORE)
         END;
         UPDATE vendas SET responsavel_venda = NULL WHERE ROWID = NEW.ROWID AND NEW.responsavel_venda = '';
         UPDATE vendas SET responsavel_produto = NULL WHERE ROWID = NEW.ROWID AND NEW.responsavel_produto = '';
       END`,

      `CREATE TRIGGER IF NOT EXISTS normalize_vendas_empty_fields_update
       BEFORE UPDATE ON vendas
       FOR EACH ROW
       WHEN NEW.responsavel_venda = '' OR NEW.responsavel_produto = ''
       BEGIN
         SELECT CASE 
           WHEN NEW.responsavel_venda = '' THEN RAISE(IGNORE)
         END;
         UPDATE vendas SET responsavel_venda = NULL WHERE ROWID = NEW.ROWID AND NEW.responsavel_venda = '';
         UPDATE vendas SET responsavel_produto = NULL WHERE ROWID = NEW.ROWID AND NEW.responsavel_produto = '';
       END`,
    ]

    try {
      // Executar criação de tabelas
      for (const table of tables) {
        await this.run(table)
      }

      // Remover índices antigos que podem estar causando problemas
      await this.dropOldIndexes()

      // Executar criação de índices
      for (const index of indexes) {
        await this.run(index)
      }

      // Remover triggers antigos problemáticos
      await this.dropOldTriggers()

      // Executar criação de triggers
      for (const trigger of triggers) {
        try {
          await this.run(trigger)
        } catch (triggerError) {
          console.log(`ℹ️ Trigger creation skipped (may already exist): ${triggerError.message}`)
        }
      }

      console.log("✅ All tables, indexes and triggers created successfully")
    } catch (error) {
      console.error("❌ Error creating tables:", error)
      throw error
    }
  }

  // Remover índices antigos problemáticos
  async dropOldIndexes() {
    const oldIndexes = ["idx_clientes_email_ativo", "idx_clientes_cnpj_ativo", "idx_produtos_custom_id_ativo"]

    for (const indexName of oldIndexes) {
      try {
        await this.run(`DROP INDEX IF EXISTS ${indexName}`)
        console.log(`🗑️ Dropped old index: ${indexName}`)
      } catch (error) {
        // Ignorar erros ao remover índices que não existem
        console.log(`ℹ️ Index ${indexName} not found (OK)`)
      }
    }
  }

  // Remover triggers antigos problemáticos
  async dropOldTriggers() {
    const oldTriggers = [
      "normalize_clientes_empty_fields",
      "normalize_clientes_empty_fields_update",
      "normalize_produtos_empty_fields",
      "normalize_produtos_empty_fields_update",
      "normalize_vendas_empty_fields",
      "normalize_vendas_empty_fields_update",
    ]

    for (const triggerName of oldTriggers) {
      try {
        await this.run(`DROP TRIGGER IF EXISTS ${triggerName}`)
        console.log(`🗑️ Dropped old trigger: ${triggerName}`)
      } catch (error) {
        console.log(`ℹ️ Trigger ${triggerName} not found (OK)`)
      }
    }
  }

  // Executar migrações
  async runMigrations() {
    const migrations = [
      {
        version: "1.0.1",
        description: "Normalizar campos vazios para NULL",
        execute: async () => {
          // Executar queries separadamente
          await this.run("UPDATE clientes SET email = NULL WHERE email = ''")
          await this.run("UPDATE clientes SET cnpj = NULL WHERE cnpj = ''")
          await this.run("UPDATE clientes SET telefone = NULL WHERE telefone = ''")
          await this.run("UPDATE produtos SET custom_id = NULL WHERE custom_id = ''")
          await this.run("UPDATE produtos SET unidade_medida = NULL WHERE unidade_medida = ''")
        },
      },
      {
        version: "1.0.2",
        description: "Corrigir duplicatas de campos vazios",
        execute: async () => {
          await this.cleanupDuplicates()
        },
      },
      {
        version: "1.0.3",
        description: "Adicionar colunas cor, tamanho e espessura à tabela produtos",
        execute: async () => {
          try {
            // Verificar se as colunas já existem
            const tableInfo = await this.all("PRAGMA table_info(produtos)")
            const existingColumns = tableInfo.map((col) => col.name)

            // Adicionar coluna cor se não existir
            if (!existingColumns.includes("cor")) {
              await this.run("ALTER TABLE produtos ADD COLUMN cor TEXT")
              console.log("✅ Coluna 'cor' adicionada à tabela produtos")
            }

            // Adicionar coluna tamanho se não existir
            if (!existingColumns.includes("tamanho")) {
              await this.run("ALTER TABLE produtos ADD COLUMN tamanho TEXT")
              console.log("✅ Coluna 'tamanho' adicionada à tabela produtos")
            }

            // Adicionar coluna espessura se não existir
            if (!existingColumns.includes("espessura")) {
              await this.run("ALTER TABLE produtos ADD COLUMN espessura TEXT")
              console.log("✅ Coluna 'espessura' adicionada à tabela produtos")
            }
          } catch (error) {
            console.error("❌ Erro ao adicionar colunas:", error)
            throw error
          }
        },
      },
      {
        version: "1.0.4",
        description: "Adicionar coluna endereco à tabela clientes",
        execute: async () => {
          try {
            // Verificar se a coluna já existe
            const tableInfo = await this.all("PRAGMA table_info(clientes)")
            const existingColumns = tableInfo.map((col) => col.name)

            // Adicionar coluna endereco se não existir
            if (!existingColumns.includes("endereco")) {
              await this.run("ALTER TABLE clientes ADD COLUMN endereco TEXT")
              console.log("✅ Coluna 'endereco' adicionada à tabela clientes")
            }
          } catch (error) {
            console.error("❌ Erro ao adicionar coluna endereco:", error)
            throw error
          }
        },
      },
      {
        version: "1.0.5",
        description: "Adicionar colunas responsavel_venda e responsavel_produto à tabela vendas",
        execute: async () => {
          try {
            // Verificar se as colunas já existem
            const tableInfo = await this.all("PRAGMA table_info(vendas)")
            const existingColumns = tableInfo.map((col) => col.name)

            // Adicionar coluna responsavel_venda se não existir
            if (!existingColumns.includes("responsavel_venda")) {
              await this.run("ALTER TABLE vendas ADD COLUMN responsavel_venda TEXT")
              console.log("✅ Coluna 'responsavel_venda' adicionada à tabela vendas")
            }

            // Adicionar coluna responsavel_produto se não existir
            if (!existingColumns.includes("responsavel_produto")) {
              await this.run("ALTER TABLE vendas ADD COLUMN responsavel_produto TEXT")
              console.log("✅ Coluna 'responsavel_produto' adicionada à tabela vendas")
            }
          } catch (error) {
            console.error("❌ Erro ao adicionar colunas de responsáveis:", error)
            throw error
          }
        },
      },
      {
        version: "1.0.6",
        description: "Adicionar colunas frete, desconto e forma_pagamento à tabela vendas",
        execute: async () => {
          try {
            // Verificar se as colunas já existem
            const tableInfo = await this.all("PRAGMA table_info(vendas)")
            const existingColumns = tableInfo.map((col) => col.name)

            // Adicionar coluna frete se não existir
            if (!existingColumns.includes("frete")) {
              await this.run("ALTER TABLE vendas ADD COLUMN frete REAL DEFAULT 0")
              console.log("✅ Coluna 'frete' adicionada à tabela vendas")
            }

            // Adicionar coluna desconto se não existir
            if (!existingColumns.includes("desconto")) {
              await this.run("ALTER TABLE vendas ADD COLUMN desconto REAL DEFAULT 0")
              console.log("✅ Coluna 'desconto' adicionada à tabela vendas")
            }

            // Adicionar coluna forma_pagamento se não existir
            if (!existingColumns.includes("forma_pagamento")) {
              await this.run("ALTER TABLE vendas ADD COLUMN forma_pagamento TEXT")
              console.log("✅ Coluna 'forma_pagamento' adicionada à tabela vendas")
            }
          } catch (error) {
            console.error("❌ Erro ao adicionar colunas de frete, desconto e forma de pagamento:", error)
            throw error
          }
        },
      },
      {
        version: "1.0.7",
        description: "Atualizar constraint de preço para permitir valor zero",
        execute: async () => {
          try {
            // Como SQLite não permite alterar constraints diretamente,
            // vamos criar uma nova tabela e migrar os dados
            console.log("🔄 Atualizando constraint de preço...")

            // Criar tabela temporária com nova constraint
            await this.run(`
              CREATE TABLE produtos_temp (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                custom_id TEXT,
                nome TEXT NOT NULL,
                preco REAL NOT NULL CHECK(preco >= 0),
                estoque INTEGER NOT NULL CHECK(estoque >= 0),
                unidade_medida TEXT,
                cor TEXT,
                tamanho TEXT,
                espessura TEXT,
                data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
                data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP,
                ativo BOOLEAN DEFAULT 1
              )
            `)

            // Copiar dados da tabela original
            await this.run(`
              INSERT INTO produtos_temp 
              SELECT * FROM produtos
            `)

            // Remover tabela original
            await this.run("DROP TABLE produtos")

            // Renomear tabela temporária
            await this.run("ALTER TABLE produtos_temp RENAME TO produtos")

            // Recriar índices
            await this.run(`
              CREATE UNIQUE INDEX IF NOT EXISTS idx_produtos_custom_id_unique 
              ON produtos(custom_id) 
              WHERE ativo = 1 AND custom_id IS NOT NULL AND custom_id != ''
            `)

            await this.run("CREATE INDEX IF NOT EXISTS idx_produtos_nome ON produtos(nome)")
            await this.run("CREATE INDEX IF NOT EXISTS idx_produtos_unidade ON produtos(unidade_medida)")
            await this.run("CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos(ativo)")

            // Recriar trigger
            await this.run(`
              CREATE TRIGGER IF NOT EXISTS update_produtos_timestamp 
              AFTER UPDATE ON produtos
              BEGIN
                UPDATE produtos SET data_atualizacao = CURRENT_TIMESTAMP WHERE id = NEW.id;
              END
            `)

            console.log("✅ Constraint de preço atualizada com sucesso")
          } catch (error) {
            console.error("❌ Erro ao atualizar constraint de preço:", error)
            throw error
          }
        },
      },
      {
        version: "1.0.8",
        description: "Criar tabela de funcionários",
        execute: async () => {
          try {
            // Verificar se a tabela já existe
            const tableExists = await this.get(
              "SELECT name FROM sqlite_master WHERE type='table' AND name='funcionarios'",
            )

            if (!tableExists) {
              await this.run(`
                CREATE TABLE funcionarios (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  nome TEXT NOT NULL,
                  tipo TEXT NOT NULL CHECK(tipo IN ('vendedor', 'producao')),
                  data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
                  data_atualizacao DATETIME DEFAULT CURRENT_TIMESTAMP,
                  ativo BOOLEAN DEFAULT 1
                )
              `)

              // Criar índices
              await this.run("CREATE INDEX IF NOT EXISTS idx_funcionarios_nome ON funcionarios(nome)")
              await this.run("CREATE INDEX IF NOT EXISTS idx_funcionarios_tipo ON funcionarios(tipo)")
              await this.run("CREATE INDEX IF NOT EXISTS idx_funcionarios_ativo ON funcionarios(ativo)")

              // Criar trigger
              await this.run(`
                CREATE TRIGGER IF NOT EXISTS update_funcionarios_timestamp 
                AFTER UPDATE ON funcionarios
                BEGIN
                  UPDATE funcionarios SET data_atualizacao = CURRENT_TIMESTAMP WHERE id = NEW.id;
                END
              `)

              console.log("✅ Tabela 'funcionarios' criada com sucesso")
            } else {
              console.log("ℹ️ Tabela 'funcionarios' já existe")
            }
          } catch (error) {
            console.error("❌ Erro ao criar tabela funcionarios:", error)
            throw error
          }
        },
      },
    ]

    for (const migration of migrations) {
      try {
        // Verificar se migração já foi executada
        const existing = await this.get("SELECT * FROM migrations WHERE version = ?", [migration.version])

        if (!existing) {
          console.log(`🔄 Running migration ${migration.version}: ${migration.description}`)

          // Executar a migração
          await migration.execute()

          // Registrar migração como executada
          await this.run("INSERT INTO migrations (version, description) VALUES (?, ?)", [
            migration.version,
            migration.description,
          ])

          console.log(`✅ Migration ${migration.version} completed`)
        } else {
          console.log(`ℹ️ Migration ${migration.version} already executed`)
        }
      } catch (error) {
        console.error(`❌ Migration ${migration.version} failed:`, error)
        // Não parar o processo por falha de migração
      }
    }
  }

  // Limpar duplicatas de campos vazios
  async cleanupDuplicates() {
    try {
      console.log("🧹 Cleaning up duplicate empty fields...")

      // Para clientes com email/cnpj duplicados vazios, manter apenas o primeiro
      const duplicateEmails = await this.all(`
        SELECT email, COUNT(*) as count 
        FROM clientes 
        WHERE ativo = 1 AND email IS NOT NULL AND email != ''
        GROUP BY email 
        HAVING count > 1
      `)

      for (const dup of duplicateEmails) {
        const clients = await this.all("SELECT id FROM clientes WHERE email = ? AND ativo = 1 ORDER BY id", [dup.email])
        // Manter o primeiro, desativar os outros
        for (let i = 1; i < clients.length; i++) {
          await this.run("UPDATE clientes SET ativo = 0 WHERE id = ?", [clients[i].id])
          console.log(`🗑️ Deactivated duplicate client with email ${dup.email}`)
        }
      }

      // Mesmo processo para CNPJ
      const duplicateCNPJs = await this.all(`
        SELECT cnpj, COUNT(*) as count 
        FROM clientes 
        WHERE ativo = 1 AND cnpj IS NOT NULL AND cnpj != ''
        GROUP BY cnpj 
        HAVING count > 1
      `)

      for (const dup of duplicateCNPJs) {
        const clients = await this.all("SELECT id FROM clientes WHERE cnpj = ? AND ativo = 1 ORDER BY id", [dup.cnpj])
        // Manter o primeiro, desativar os outros
        for (let i = 1; i < clients.length; i++) {
          await this.run("UPDATE clientes SET ativo = 0 WHERE id = ?", [clients[i].id])
          console.log(`🗑️ Deactivated duplicate client with CNPJ ${dup.cnpj}`)
        }
      }

      console.log("✅ Cleanup completed")
    } catch (error) {
      console.error("❌ Error during cleanup:", error)
    }
  }

  // Executar query (wrapper para promisificar)
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function (err) {
        if (err) {
          console.error("❌ SQL Error:", err.message)
          console.error("📝 Query:", sql)
          console.error("📋 Params:", params)
          reject(err)
        } else {
          resolve({ id: this.lastID, changes: this.changes })
        }
      })
    })
  }

  // Buscar um registro
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          console.error("❌ SQL Error:", err.message)
          reject(err)
        } else {
          resolve(row)
        }
      })
    })
  }

  // Buscar múltiplos registros
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          console.error("❌ SQL Error:", err.message)
          reject(err)
        } else {
          resolve(rows || [])
        }
      })
    })
  }

  // Executar transação
  async transaction(callback) {
    try {
      await this.run("BEGIN TRANSACTION")
      const result = await callback()
      await this.run("COMMIT")
      return result
    } catch (error) {
      await this.run("ROLLBACK")
      throw error
    }
  }

  // Criar backup
  async createBackup(tipo = "manual") {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5)
      const backupFileName = `erp-backup-${timestamp}.db`
      const backupPath = path.join(this.backupDir, backupFileName)

      // Copiar arquivo do banco
      await fs.promises.copyFile(this.dbPath, backupPath)

      // Obter tamanho do arquivo
      const stats = await fs.promises.stat(backupPath)
      const fileSize = stats.size

      // Cópia extra fora da pasta do aplicativo
      await this.copiarParaDocumentos(backupPath, backupFileName)

      // Registrar backup no log
      await this.run("INSERT INTO backup_logs (tipo, arquivo, tamanho, sucesso) VALUES (?, ?, ?, ?)", [
        tipo,
        backupFileName,
        fileSize,
        1,
      ])

      // Limpar backups antigos (manter apenas os últimos 30)
      await this.cleanOldBackups()

      console.log(`✅ Backup created successfully: ${backupFileName}`)
      return { success: true, file: backupFileName, size: fileSize }
    } catch (error) {
      console.error("❌ Backup failed:", error)

      // Registrar erro no log
      try {
        await this.run("INSERT INTO backup_logs (tipo, arquivo, sucesso, erro) VALUES (?, ?, ?, ?)", [
          tipo,
          "FAILED",
          0,
          error.message,
        ])
      } catch (logError) {
        console.error("❌ Failed to log backup error:", logError)
      }

      return { success: false, error: error.message }
    }
  }

  // Limpar backups antigos
  async cleanOldBackups(keepCount = 30) {
    try {
      const files = await fs.promises.readdir(this.backupDir)
      const backupFiles = files
        .filter((file) => file.startsWith("erp-backup-") && file.endsWith(".db"))
        .map((file) => ({
          name: file,
          path: path.join(this.backupDir, file),
          stat: fs.statSync(path.join(this.backupDir, file)),
        }))
        .sort((a, b) => b.stat.mtime - a.stat.mtime)

      // Manter apenas os últimos N backups
      const filesToDelete = backupFiles.slice(keepCount)

      for (const file of filesToDelete) {
        await fs.promises.unlink(file.path)
        console.log(`🗑️ Deleted old backup: ${file.name}`)
      }

      if (filesToDelete.length > 0) {
        console.log(`✅ Cleaned ${filesToDelete.length} old backup(s)`)
      }
    } catch (error) {
      console.error("❌ Error cleaning old backups:", error)
    }
  }

  // Restaurar backup
  async restoreBackup(backupFileName) {
    try {
      const backupPath = path.join(this.backupDir, backupFileName)

      // Verificar se o arquivo de backup existe
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupFileName}`)
      }

      console.log(`🔄 Starting restore from backup: ${backupFileName}`)

      // Fazer backup do banco atual antes de restaurar
      const currentBackupName = `pre-restore-${Date.now()}.db`
      const currentBackupPath = path.join(this.backupDir, currentBackupName)
      await fs.promises.copyFile(this.dbPath, currentBackupPath)
      console.log(`💾 Current database backed up as: ${currentBackupName}`)

      // Fechar conexão atual
      await this.close()

      // Restaurar backup
      await fs.promises.copyFile(backupPath, this.dbPath)
      console.log(`📁 Database file restored from: ${backupFileName}`)

      // Reconectar
      await this.connect()
      console.log(`🔗 Database reconnected successfully`)

      // Backups antigos podem não ter a fila de sincronização; recria e avisa a sincronização
      try {
        await garantirEsquemaDeSincronizacao(this)
        if (this.aposRestauracao) {
          Promise.resolve(this.aposRestauracao()).catch((syncError) =>
            console.error("❌ Sync reevaluation after restore failed:", syncError),
          )
        }
      } catch (syncError) {
        console.error("❌ Error preparing sync after restore:", syncError)
      }

      // Registrar restauração no log
      try {
        await this.run("INSERT INTO backup_logs (tipo, arquivo, sucesso) VALUES (?, ?, ?)", [
          "restore",
          backupFileName,
          1,
        ])
      } catch (logError) {
        console.log("ℹ️ Could not log restore operation (database structure may have changed)")
      }

      console.log(`✅ Database restored successfully from backup: ${backupFileName}`)
      return { success: true }
    } catch (error) {
      console.error("❌ Restore failed:", error)

      // Tentar reconectar mesmo em caso de erro
      try {
        await this.connect()
      } catch (reconnectError) {
        console.error("❌ Failed to reconnect after restore error:", reconnectError)
      }

      return { success: false, error: error.message }
    }
  }

  // Listar backups disponíveis
  async listBackups() {
    try {
      const files = await fs.promises.readdir(this.backupDir)
      const backupFiles = []

      for (const file of files) {
        if (file.startsWith("erp-backup-") && file.endsWith(".db")) {
          const filePath = path.join(this.backupDir, file)
          const stats = await fs.promises.stat(filePath)

          backupFiles.push({
            name: file,
            size: stats.size,
            date: stats.mtime,
            path: filePath,
          })
        }
      }

      return backupFiles.sort((a, b) => b.date - a.date)
    } catch (error) {
      console.error("❌ Error listing backups:", error)
      return []
    }
  }

  // Obter estatísticas do banco
  async getStats() {
    try {
      const stats = {}

      // Contar registros
      stats.clientes = (await this.get("SELECT COUNT(*) as count FROM clientes WHERE ativo = 1")).count
      stats.produtos = (await this.get("SELECT COUNT(*) as count FROM produtos WHERE ativo = 1")).count
      stats.vendas = (await this.get("SELECT COUNT(*) as count FROM vendas")).count
      stats.funcionarios = (await this.get("SELECT COUNT(*) as count FROM funcionarios WHERE ativo = 1")).count

      // Tamanho do banco
      const dbStats = await fs.promises.stat(this.dbPath)
      stats.databaseSize = dbStats.size

      // Último backup
      const lastBackup = await this.get("SELECT * FROM backup_logs WHERE sucesso = 1 ORDER BY data_backup DESC LIMIT 1")
      stats.lastBackup = lastBackup

      return stats
    } catch (error) {
      console.error("❌ Error getting stats:", error)
      return {}
    }
  }

  // Fechar conexão (ATUALIZADO)
  async close() {
    return new Promise(async (resolve) => {
      // Parar agendador de backup
      if (this.backupScheduler) {
        await this.backupScheduler.cleanup()
        console.log("🧹 Backup scheduler cleaned up")
      }

      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error("❌ Error closing database:", err)
          } else {
            console.log("🔒 Database connection closed")
          }
          resolve()
        })
      } else {
        resolve()
      }
    })
  }

  // Verificar se está inicializado
  checkInitialized() {
    if (!this.isInitialized) {
      throw new Error("Database not initialized. Call initialize() first.")
    }
  }
}

// Singleton instance
const database = new Database()
module.exports = database
