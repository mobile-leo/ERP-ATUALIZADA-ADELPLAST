const sqlite3 = require("sqlite3").verbose()
const path = require("path")
const fs = require("fs")
const { AsyncLocalStorage } = require("async_hooks")
const { app } = require("electron")
const {
  contarRegistros,
  verificarIntegridade,
  calcularHash,
  gravarHash,
  hashConfere,
  removerHash,
  encontrarBancosAntigos,
  encontrarBackups,
  perguntarERestaurar,
} = require("./legacyDiscovery")
const { garantirEsquemaDeSincronizacao } = require("./syncSchema")

const PASTA_COPIAS_DOCUMENTOS = "ADELPLAST-BACKUPS"
const COPIAS_EM_DOCUMENTOS_MANTIDAS = 15
const TABELAS_COM_DADOS = ["clientes", "produtos", "vendas", "funcionarios"]
const ESPERA_MAXIMA_NO_FECHAMENTO_MS = 8000
const BACKUPS_AUDITADOS_POR_PASTA = 3
const TAMANHO_MAXIMO_VERIFICACAO_COMPLETA = 300 * 1024 * 1024

const aguardar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

class Database {
  constructor() {
    this.db = null
    this.dbPath = null
    this.backupDir = null
    this.isInitialized = false
    this.backupScheduler = null // Será inicializado depois
    this.aposRestauracao = null // Gancho chamado após restaurar um backup local

    // Isolamento de transações: enquanto uma transação está aberta, comandos de outros fluxos esperam,
    // para nunca entrarem (nem serem desfeitos) dentro de uma transação alheia.
    this.armazenamentoDeTransacao = new AsyncLocalStorage()
    this.transacaoAtiva = null
    this.comandosEmAndamento = 0
    this.proximoIdDeTransacao = 1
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

      // Revisa os backups existentes: separa os danificados e garante que haja pelo menos um saudável
      await this.auditarBackups()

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

  // Protege contra perda de dados na abertura:
  //  - banco danificado: guarda o arquivo ruim ao lado e oferece restaurar a melhor cópia saudável;
  //  - banco vazio/ausente: procura dados em instalações antigas e em backups (inclusive em Documentos).
  // Um banco com dados e saudável nunca é tocado.
  async recuperarDadosAntigosSeNecessario() {
    try {
      let arquivoDanificado = null

      if (fs.existsSync(this.dbPath)) {
        // Abre em modo normal para que um journal pendente (queda de energia) seja recuperado
        const integridade = await verificarIntegridade(this.dbPath, { somenteLeitura: false })

        if (integridade === "corrompido") {
          arquivoDanificado = `${this.dbPath}.corrompido-${Date.now()}`
          fs.renameSync(this.dbPath, arquivoDanificado)
          for (const sufixo of ["-journal", "-wal", "-shm"]) {
            if (fs.existsSync(this.dbPath + sufixo)) fs.renameSync(this.dbPath + sufixo, arquivoDanificado + sufixo)
          }
          console.error(`❌ Banco danificado preservado em: ${arquivoDanificado}`)
        } else {
          const atual = await contarRegistros(this.dbPath, { somenteLeitura: false })
          // Não conseguiu ler (null) ou tem dados: não é seguro substituir nada
          if (!atual || atual.total > 0) return false
        }
      }

      const [antigos, backups] = await Promise.all([
        encontrarBancosAntigos(this.dbPath, app.getPath("appData")),
        encontrarBackups([this.backupDir, this.getPastaCopiasDocumentos()]),
      ])
      const candidatos = [...backups, ...antigos]

      if (candidatos.length === 0) {
        if (arquivoDanificado) {
          const { dialog } = require("electron")
          dialog.showErrorBox(
            "Banco de dados danificado",
            `O banco de dados está danificado e não foi encontrada nenhuma cópia com dados.\n\n` +
              `O arquivo danificado foi guardado em:\n${arquivoDanificado}\n\n` +
              "Se a sincronização com a nuvem estiver configurada, os dados serão restaurados de lá.",
          )
        }
        return false
      }

      return await perguntarERestaurar(this.dbPath, candidatos, {
        corrompido: Boolean(arquivoDanificado),
        arquivoDanificado,
      })
    } catch (error) {
      console.error("❌ Error checking existing data:", error)
      return false
    }
  }

  // Pasta fora do app onde ficam cópias do banco (Documentos do usuário)
  getPastaCopiasDocumentos() {
    return path.join(app.getPath("documents"), PASTA_COPIAS_DOCUMENTOS)
  }

  // Remove as cópias mais antigas, mas nunca a maior de todas (a mais completa costuma ser a mais valiosa)
  async limparArquivosAntigos(pasta, manter) {
    const arquivos = (await fs.promises.readdir(pasta))
      .filter((nome) => nome.startsWith("erp-backup-") && nome.endsWith(".db"))
      .map((nome) => ({ nome, tamanho: fs.statSync(path.join(pasta, nome)).size }))
      .sort((a, b) => (a.nome < b.nome ? 1 : -1))

    if (arquivos.length <= manter) return

    const maior = arquivos.reduce((acc, item) => (item.tamanho > acc.tamanho ? item : acc), arquivos[0])
    for (const item of arquivos.slice(manter)) {
      if (item.nome === maior.nome) continue
      await fs.promises.unlink(path.join(pasta, item.nome))
      await removerHash(path.join(pasta, item.nome))
    }
  }

  // Copia um arquivo de backup para Documentos (melhor esforço; nunca interrompe o fluxo principal)
  async copiarParaDocumentos(origem, nomeArquivo) {
    try {
      const pasta = this.getPastaCopiasDocumentos()
      await fs.promises.mkdir(pasta, { recursive: true })

      // A cópia só vale se for idêntica (hash) à origem; tenta de novo uma vez e, se não bater, descarta
      const destino = path.join(pasta, nomeArquivo)
      const esperado = await this.hashDoArquivo(origem)
      for (let tentativa = 1; tentativa <= 2; tentativa++) {
        await fs.promises.copyFile(origem, destino)
        if ((await this.hashDoArquivo(destino)) === esperado) {
          await gravarHash(destino, esperado)
          await this.limparArquivosAntigos(pasta, COPIAS_EM_DOCUMENTOS_MANTIDAS)
          return true
        }
      }

      await fs.promises.rm(destino, { force: true })
      await removerHash(destino)
      this.avisarProblemaDeBackup("A cópia do backup em Documentos não ficou idêntica ao original e foi descartada.")
      return false
    } catch (error) {
      console.warn("⚠️ Could not copy backup to Documents:", error.message)
      return false
    }
  }

  // Uma cópia por dia ao abrir o sistema, apenas se o banco tiver dados
  async garantirCopiaDiariaEmDocumentos() {
    try {
      if (!(await this.temDados())) return

      const hoje = new Date().toISOString().slice(0, 10)
      const pasta = this.getPastaCopiasDocumentos()
      await fs.promises.mkdir(pasta, { recursive: true })

      // Só conta como "já existe" um arquivo .db válido de hoje (os separados como .corrompido não contam)
      const jaTemHoje = (await fs.promises.readdir(pasta)).some(
        (nome) => nome.startsWith(`erp-backup-${hoje}`) && nome.endsWith(".db"),
      )
      if (jaTemHoje) return

      await this.criarCopiaConsistente(path.join(pasta, `erp-backup-${hoje}-abertura.db`), { exigirDados: true })
      await this.limparArquivosAntigos(pasta, COPIAS_EM_DOCUMENTOS_MANTIDAS)
    } catch (error) {
      console.warn("⚠️ Could not create daily copy in Documents:", error.message)
    }
  }

  // Indica se o banco tem algum registro (inclusive inativo). Em caso de dúvida, assume que tem.
  async temDados() {
    try {
      for (const tabela of TABELAS_COM_DADOS) {
        const linha = await this.get(`SELECT COUNT(*) AS total FROM ${tabela}`)
        if (linha && linha.total > 0) return true
      }
      return false
    } catch (error) {
      console.warn("⚠️ Could not check whether the database has data:", error.message)
      return true
    }
  }

  // Cria uma cópia CONSISTENTE do banco em uso (VACUUM INTO espera transações terminarem).
  // Se não for possível, copia o arquivo; em ambos os casos a cópia é verificada.
  // A cópia só é aceita se: tiver o cabeçalho de um banco SQLite, passar no integrity_check completo e,
  // quando exigirDados=true, contiver registros. Caso contrário é descartada e a operação falha,
  // para que um backup ruim nunca seja confundido com um bom (nem empurre backups bons para fora).
  async criarCopiaConsistente(destino, { exigirDados = false } = {}) {
    await fs.promises.rm(destino, { force: true })

    try {
      await this.run("VACUUM INTO ?", [destino])
    } catch (error) {
      console.warn("⚠️ VACUUM INTO failed, copying file instead:", error.message)
      await fs.promises.copyFile(this.dbPath, destino)
    }

    const descartar = async (motivo) => {
      await fs.promises.rm(destino, { force: true })
      throw new Error(motivo)
    }

    if ((await verificarIntegridade(destino, { completa: true })) !== "ok") {
      await descartar("A cópia do banco de dados não passou na verificação completa de integridade e foi descartada.")
    }

    if (exigirDados) {
      const contagem = await contarRegistros(destino)
      if (!contagem || contagem.total === 0) {
        await descartar("A cópia do banco de dados saiu sem registros e foi descartada.")
      }
    }

    // Impressão digital guardada ao lado: qualquer alteração posterior no arquivo será detectada
    await gravarHash(destino)
  }

  // Impressão digital do arquivo, para conferir que uma cópia é idêntica à origem
  hashDoArquivo(arquivo) {
    return calcularHash(arquivo)
  }

  // Avisa o usuário (e o log) sobre um problema nos backups
  avisarProblemaDeBackup(mensagem) {
    console.error(`❌ ${mensagem}`)
    try {
      const { Notification } = require("electron")
      new Notification({ title: "Atenção: backup com problema", body: mensagem, silent: false }).show()
    } catch {
      // notificação indisponível: o aviso já foi para o log
    }
  }

  // Revisa os backups mais recentes (local e Documentos). Um arquivo que não passa no integrity_check
  // é separado (renomeado, nunca apagado) para não ser confundido com um backup bom. Se não restar
  // nenhum backup local saudável e houver dados, cria um novo na hora.
  async auditarBackups() {
    try {
      const pastas = [this.backupDir, this.getPastaCopiasDocumentos()]
      const saudaveisPorPasta = new Map()
      let separados = 0

      for (const pasta of pastas) {
        let nomes = []
        try {
          nomes = await fs.promises.readdir(pasta)
        } catch {
          saudaveisPorPasta.set(pasta, 0)
          continue
        }

        const recentes = nomes
          .filter((nome) => nome.startsWith("erp-backup-") && nome.endsWith(".db"))
          .map((nome) => ({ nome, caminho: path.join(pasta, nome), stat: fs.statSync(path.join(pasta, nome)) }))
          .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)
          .slice(0, BACKUPS_AUDITADOS_POR_PASTA)

        let saudaveis = 0
        for (const arquivo of recentes) {
          const completa = arquivo.stat.size <= TAMANHO_MAXIMO_VERIFICACAO_COMPLETA

          // Alterado depois de criado (impressão digital não confere) ou estruturalmente danificado
          const alterado = (await hashConfere(arquivo.caminho)) === false
          const resultado = alterado ? "corrompido" : await verificarIntegridade(arquivo.caminho, { completa })

          if (resultado === "ok") {
            saudaveis++
          } else if (resultado === "corrompido") {
            await fs.promises.rename(arquivo.caminho, `${arquivo.caminho}.corrompido-${Date.now()}`)
            await removerHash(arquivo.caminho)
            separados++
          }
        }
        saudaveisPorPasta.set(pasta, saudaveis)
      }

      if (separados > 0) {
        this.avisarProblemaDeBackup(
          `${separados} backup(s) recente(s) estavam danificados e foram separados (renomeados com ".corrompido"). ` +
            "Eles não serão usados em restaurações.",
        )
      }

      if ((await this.temDados()) && saudaveisPorPasta.get(this.backupDir) === 0) {
        console.warn("⚠️ Nenhum backup local saudável encontrado; criando um novo agora")
        const resultado = await this.createBackup("recuperacao")
        if (!resultado.success) {
          this.avisarProblemaDeBackup(`Não foi possível criar um backup saudável agora: ${resultado.error}`)
        }
      }
    } catch (error) {
      console.error("❌ Error auditing backups:", error)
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
      this.db = new sqlite3.Database(this.dbPath, async (err) => {
        if (err) {
          console.error("❌ Database connection failed:", err)
          reject(err)
          return
        }

        try {
          console.log("🔗 Connected to SQLite database")
          await this.executarPragma("PRAGMA foreign_keys = ON")
          // Se outro processo estiver gravando, espera até 5 s em vez de falhar na hora
          await this.executarPragma("PRAGMA busy_timeout = 5000")
          // Cada gravação só é confirmada depois de ir fisicamente ao disco
          await this.executarPragma("PRAGMA synchronous = FULL")
          resolve()
        } catch (pragmaError) {
          console.error("❌ Could not configure database connection:", pragmaError)
          reject(pragmaError)
        }
      })
    })
  }

  // Executa um PRAGMA direto na conexão (sem passar pelo isolamento de transações)
  executarPragma(sql) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, (err) => (err ? reject(err) : resolve()))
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

            // Restos de uma tentativa anterior interrompida (os dados continuam em "produtos")
            await this.run("DROP TABLE IF EXISTS produtos_temp")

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

            // Copiar dados da tabela original pelo NOME das colunas (a ordem das colunas pode diferir
            // em bancos antigos, onde cor/tamanho/espessura foram adicionadas no final)
            const colunasOrigem = (await this.all("PRAGMA table_info(produtos)")).map((col) => col.name)
            const colunasDestino = (await this.all("PRAGMA table_info(produtos_temp)")).map((col) => col.name)
            const colunasComuns = colunasDestino.filter((nome) => colunasOrigem.includes(nome)).join(", ")

            await this.run(`INSERT INTO produtos_temp (${colunasComuns}) SELECT ${colunasComuns} FROM produtos`)

            // Só remove a tabela original se TODOS os registros foram copiados
            const totalOrigem = (await this.get("SELECT COUNT(*) AS total FROM produtos")).total
            const totalCopiado = (await this.get("SELECT COUNT(*) AS total FROM produtos_temp")).total
            if (totalOrigem !== totalCopiado) {
              throw new Error(`Cópia incompleta de produtos (${totalCopiado} de ${totalOrigem})`)
            }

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

    const executadas = new Set((await this.all("SELECT version FROM migrations")).map((linha) => linha.version))
    const pendentes = migrations.filter((migration) => !executadas.has(migration.version))

    if (pendentes.length === 0) {
      console.log("ℹ️ No pending migrations")
      return
    }

    // Antes de alterar a estrutura de um banco com dados, guarda uma cópia completa
    try {
      if (await this.temDados()) {
        const copia = path.join(this.backupDir, `pre-migracao-${Date.now()}.db`)
        await this.criarCopiaConsistente(copia)
        console.log(`💾 Safety copy before migrations: ${copia}`)
      }
    } catch (error) {
      console.error("❌ Could not create safety copy before migrations; skipping migrations:", error)
      return
    }

    // Migrações que recriam tabelas exigem foreign keys desligadas (não pode mudar dentro de transação)
    await this.run("PRAGMA foreign_keys = OFF")
    try {
      for (const migration of pendentes) {
        try {
          console.log(`🔄 Running migration ${migration.version}: ${migration.description}`)

          // Cada migração é tudo ou nada: se falhar no meio, nada fica pela metade
          await this.transaction(async () => {
            await migration.execute()
            await this.run("INSERT INTO migrations (version, description) VALUES (?, ?)", [
              migration.version,
              migration.description,
            ])
          })

          console.log(`✅ Migration ${migration.version} completed`)
        } catch (error) {
          console.error(`❌ Migration ${migration.version} failed (changes were rolled back):`, error)
          // Não parar o processo por falha de migração
        }
      }

      const violacoes = await this.all("PRAGMA foreign_key_check")
      if (violacoes.length > 0) {
        console.warn(`⚠️ ${violacoes.length} foreign key violation(s) found after migrations`)
      }
    } finally {
      await this.run("PRAGMA foreign_keys = ON")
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

  // Espera uma transação de OUTRO fluxo terminar. Comandos da própria transação passam direto.
  async aguardarTransacaoAlheia() {
    while (this.transacaoAtiva && this.armazenamentoDeTransacao.getStore() !== this.transacaoAtiva.id) {
      await this.transacaoAtiva.fim
    }
  }

  // Executa um comando contando-o como "em andamento" (a transação só começa quando não há nenhum)
  async executarComando(iniciar) {
    await this.aguardarTransacaoAlheia()
    this.comandosEmAndamento++
    try {
      return await new Promise(iniciar)
    } finally {
      this.comandosEmAndamento--
    }
  }

  // Executar query (wrapper para promisificar)
  run(sql, params = []) {
    return this.executarComando((resolve, reject) => {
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
    return this.executarComando((resolve, reject) => {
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
    return this.executarComando((resolve, reject) => {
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

  // Executar transação isolada: tudo ou nada, sem misturar com gravações de outros fluxos.
  // Chamadas aninhadas (dentro da mesma transação) reaproveitam a transação aberta.
  async transaction(callback) {
    if (this.transacaoAtiva && this.armazenamentoDeTransacao.getStore() === this.transacaoAtiva.id) {
      return callback()
    }

    // Uma transação por vez
    while (this.transacaoAtiva) {
      await this.transacaoAtiva.fim
    }

    const id = this.proximoIdDeTransacao++
    let liberar
    const fim = new Promise((resolve) => {
      liberar = resolve
    })
    this.transacaoAtiva = { id, fim }

    try {
      // Novos comandos de outros fluxos já esperam; deixa terminar os que estavam em andamento
      while (this.comandosEmAndamento > 0) {
        await aguardar(1)
      }

      return await this.armazenamentoDeTransacao.run(id, async () => {
        await this.run("BEGIN IMMEDIATE TRANSACTION")
        try {
          const resultado = await callback()
          await this.run("COMMIT")
          return resultado
        } catch (error) {
          try {
            await this.run("ROLLBACK")
          } catch (rollbackError) {
            console.error("❌ ROLLBACK failed:", rollbackError.message)
          }
          throw error
        }
      })
    } finally {
      this.transacaoAtiva = null
      liberar()
    }
  }

  // Criar backup
  async createBackup(tipo = "manual") {
    try {
      // Backup de banco vazio não protege nada e, com a rotação, empurraria para fora backups bons
      if (!(await this.temDados())) {
        console.warn("⚠️ Backup skipped: database has no data")
        return {
          success: false,
          skipped: true,
          error: "O banco de dados está sem registros; o backup não foi criado para não substituir backups com dados.",
        }
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5)
      const backupFileName = `erp-backup-${timestamp}.db`
      const backupPath = path.join(this.backupDir, backupFileName)

      // Cópia consistente do banco (e verificada), mesmo com o sistema em uso
      await this.criarCopiaConsistente(backupPath, { exigirDados: true })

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

      // Manter apenas os últimos N backups, e nunca apagar o maior de todos (o mais completo)
      const maior = backupFiles.reduce((acc, file) => (!acc || file.stat.size > acc.stat.size ? file : acc), null)
      const filesToDelete = backupFiles.slice(keepCount).filter((file) => file !== maior)

      for (const file of filesToDelete) {
        await fs.promises.unlink(file.path)
        await removerHash(file.path)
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
    let conexaoFechada = false

    try {
      const backupPath = path.join(this.backupDir, backupFileName)

      // Verificar se o arquivo de backup existe
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupFileName}`)
      }

      console.log(`🔄 Starting restore from backup: ${backupFileName}`)

      // Nunca substitui o banco por um arquivo danificado
      if ((await hashConfere(backupPath)) === false) {
        throw new Error("O arquivo de backup foi alterado depois de criado e não pode ser restaurado. Nada foi alterado.")
      }
      if ((await verificarIntegridade(backupPath, { completa: true })) !== "ok") {
        throw new Error("O arquivo de backup está danificado e não pode ser restaurado. Nada foi alterado.")
      }

      // Fazer backup do banco atual antes de restaurar (ele fica guardado, nunca é apagado)
      const currentBackupName = `pre-restore-${Date.now()}.db`
      const currentBackupPath = path.join(this.backupDir, currentBackupName)
      await this.criarCopiaConsistente(currentBackupPath)
      console.log(`💾 Current database backed up as: ${currentBackupName}`)

      // Fechar conexão atual
      await this.close()
      conexaoFechada = true

      // Restaurar backup
      await fs.promises.copyFile(backupPath, this.dbPath)
      console.log(`📁 Database file restored from: ${backupFileName}`)

      // Reconectar
      await this.connect()
      console.log(`🔗 Database reconnected successfully`)

      // Backups antigos podem ter estrutura antiga: atualiza tabelas e migrações (com cópia de segurança)
      await this.createTables()
      await this.runMigrations()

      // close() parou o agendador de backups automáticos: precisa voltar a funcionar
      await this.initializeBackupScheduler()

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

      // Se a conexão chegou a ser fechada, reconecta (e religa os backups automáticos)
      if (conexaoFechada) {
        try {
          await this.connect()
          await this.initializeBackupScheduler()
        } catch (reconnectError) {
          console.error("❌ Failed to reconnect after restore error:", reconnectError)
        }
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
    // Deixa terminar uma transação em andamento (com limite de tempo) antes de fechar
    if (this.transacaoAtiva) {
      await Promise.race([this.transacaoAtiva.fim, aguardar(ESPERA_MAXIMA_NO_FECHAMENTO_MS)])
    }

    // Parar agendador de backup
    if (this.backupScheduler) {
      try {
        await this.backupScheduler.cleanup()
        console.log("🧹 Backup scheduler cleaned up")
      } catch (error) {
        console.error("❌ Error stopping backup scheduler:", error)
      }
    }

    if (!this.db) return

    await new Promise((resolve) => {
      this.db.close((err) => {
        if (err) {
          console.error("❌ Error closing database:", err)
        } else {
          console.log("🔒 Database connection closed")
        }
        resolve()
      })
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
