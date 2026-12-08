const fs = require("fs")
const path = require("path")
const crypto = require("crypto")
const { app, BrowserWindow, dialog } = require("electron")
const database = require("../database/database")
const { TABELAS_SINCRONIZADAS } = require("../database/syncSchema")
const { SupabaseClient, SyncError, normalizarUrl } = require("./sync/SupabaseClient")
const { COLUNAS, linhaParaNuvem, linhaDaNuvem } = require("./sync/tableMap")
const syncConfig = require("./sync/syncConfig")

const TENTATIVAS_MAXIMAS = 10
const LINHAS_POR_RODADA = 2000
const LINHAS_POR_REQUISICAO = 200
const LIMITE_STARTUP_MS = 12000
const INTERVALO_MINIMO_SEG = 30
const INTERVALO_MAXIMO_SEG = 3600
const HEARTBEAT_MS = 6 * 60 * 60 * 1000

function dividir(lista, tamanho) {
  const blocos = []
  for (let i = 0; i < lista.length; i += tamanho) blocos.push(lista.slice(i, i + tamanho))
  return blocos
}

function comTempoLimite(promessa, ms) {
  return new Promise((resolve, reject) => {
    const cronometro = setTimeout(() => reject(new Error("tempo-esgotado")), ms)
    promessa.then(
      (valor) => {
        clearTimeout(cronometro)
        resolve(valor)
      },
      (erro) => {
        clearTimeout(cronometro)
        reject(erro)
      },
    )
  })
}

// Erro causado pelos dados de uma linha (e não pela conexão, login ou estrutura da nuvem)
function ehErroDeDados(error) {
  if (!(error instanceof SyncError) || error.tipo !== "http") return false
  if (ehErroDeEstrutura(error)) return false
  return error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status)
}

function ehErroDeEstrutura(error) {
  return (
    error instanceof SyncError &&
    error.tipo === "http" &&
    (error.status === 404 || ["PGRST204", "PGRST205", "42P01", "42703"].includes(error.codigo))
  )
}

function somar(contagens) {
  return Object.values(contagens).reduce((total, n) => total + n, 0)
}

class SyncManager {
  constructor() {
    this.config = syncConfig.carregar()
    this.client = null
    this.timer = null
    this.cadeia = Promise.resolve()
    this.reconciliado = false
    this.conflito = null
    this.conflitoPerguntado = false
    this.ultimaMetaEm = 0
    this.getMainWindow = () => null
    this.status = {
      estado: "desativado",
      mensagem: "Sincronização desativada.",
      pendentes: 0,
      comErro: 0,
      ultimaSincronizacao: null,
      ultimoErro: null,
      conflito: false,
      contagens: { local: {}, nuvem: {} },
    }
  }

  // ---------------------------------------------------------------------
  // Estado e utilidades
  // ---------------------------------------------------------------------

  setStatus(parcial) {
    this.status = { ...this.status, ...parcial }
    for (const janela of BrowserWindow.getAllWindows()) {
      if (!janela.isDestroyed()) janela.webContents.send("sync:status", this.status)
    }
  }

  configurado() {
    return Boolean(this.config.url && this.config.anonKey && this.config.email && this.config.password)
  }

  ativo() {
    return Boolean(this.config.enabled && this.configurado())
  }

  executarExclusivo(funcao) {
    const execucao = this.cadeia.then(() => funcao())
    this.cadeia = execucao.catch(() => {})
    return execucao
  }

  async lerEstado(chave) {
    const linha = await database.get("SELECT valor FROM sync_state WHERE chave = ?", [chave])
    return linha ? linha.valor : null
  }

  async gravarEstado(chave, valor) {
    if (valor === null || valor === undefined) {
      await database.run("DELETE FROM sync_state WHERE chave = ?", [chave])
      return
    }
    await database.run(
      "INSERT INTO sync_state (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor",
      [chave, String(valor)],
    )
  }

  async contarLocal() {
    const contagens = {}
    for (const tabela of TABELAS_SINCRONIZADAS) {
      const linha = await database.get(`SELECT COUNT(*) AS total FROM ${tabela}`)
      contagens[tabela] = linha.total
    }
    return contagens
  }

  async contarNuvem() {
    const contagens = {}
    for (const tabela of TABELAS_SINCRONIZADAS) contagens[tabela] = await this.client.contar(tabela)
    return contagens
  }

  async atualizarPendentes() {
    try {
      const pendentes = await database.get("SELECT COUNT(*) AS total FROM sync_outbox")
      const comErro = await database.get("SELECT COUNT(*) AS total FROM sync_outbox WHERE tentativas >= ?", [
        TENTATIVAS_MAXIMAS,
      ])
      this.setStatus({ pendentes: pendentes.total, comErro: comErro.total })
    } catch (error) {
      console.error("❌ Could not count pending sync items:", error.message)
    }
  }

  construirCliente() {
    this.client = new SupabaseClient({
      url: this.config.url,
      anonKey: this.config.anonKey,
      email: this.config.email,
      password: this.config.password,
    })
  }

  // ---------------------------------------------------------------------
  // Ciclo de vida
  // ---------------------------------------------------------------------

  async initialize({ getMainWindow } = {}) {
    if (getMainWindow) this.getMainWindow = getMainWindow
    this.config = syncConfig.carregar()
    this.ultimaSincronizacaoSalva = await this.lerEstado("ultima_sincronizacao").catch(() => null)
    this.setStatus({ ultimaSincronizacao: this.ultimaSincronizacaoSalva })
    await this.atualizarPendentes()

    if (!this.ativo()) {
      this.setStatus({
        estado: this.configurado() ? "desativado" : "nao_configurado",
        mensagem: this.configurado()
          ? "Sincronização desativada."
          : "Configure a nuvem para proteger seus dados contra perda.",
      })
      return
    }

    try {
      this.construirCliente()
    } catch (error) {
      this.tratarErro(error)
      return
    }

    // Reconcilia antes de a janela carregar os dados, mas sem travar a abertura se estiver sem internet
    try {
      await comTempoLimite(
        this.executarExclusivo(() => this.reconciliar()),
        LIMITE_STARTUP_MS,
      )
    } catch (error) {
      if (error.message === "tempo-esgotado") {
        console.warn("⚠️ Sync reconcile still running; continuing startup")
      }
    }

    this.iniciarTemporizador()
  }

  iniciarTemporizador() {
    this.pararTemporizador()
    const segundos = Math.min(
      INTERVALO_MAXIMO_SEG,
      Math.max(INTERVALO_MINIMO_SEG, Number(this.config.intervalSec) || 60),
    )

    this.timer = setInterval(() => {
      if (!this.ativo() || !this.client || this.conflito) return

      this.executarExclusivo(() => (this.reconciliado ? this.ciclo() : this.reconciliar())).catch((error) =>
        console.error("❌ Sync tick failed:", error),
      )
    }, segundos * 1000)
  }

  pararTemporizador() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  // Chamado quando a janela principal já existe
  aoJanelaPronta() {
    if (this.conflito && !this.conflitoPerguntado) {
      this.perguntarSobreConflito().catch((error) => console.error("❌ Sync conflict dialog failed:", error))
    }
  }

  // Envio final ao fechar o sistema (com limite de tempo)
  async finalizar(limiteMs = 6000) {
    this.pararTemporizador()
    if (!this.ativo() || !this.client || this.conflito || !this.reconciliado) return

    try {
      await comTempoLimite(
        this.executarExclusivo(() => this.ciclo()),
        limiteMs,
      )
    } catch (error) {
      console.warn("⚠️ Final sync did not finish:", error.message)
    }
  }

  // Banco local foi trocado por um backup antigo: a nuvem precisa ser reavaliada
  async aposRestauracaoLocal() {
    if (!this.ativo() || !this.client) return
    await this.gravarEstado("db_uuid", null)
    this.reconciliado = false
    this.conflito = null
    this.conflitoPerguntado = false
    await this.executarExclusivo(() => this.reconciliar())
  }

  // ---------------------------------------------------------------------
  // Reconciliação (decide entre enviar, restaurar ou perguntar)
  // ---------------------------------------------------------------------

  async reconciliar() {
    this.setStatus({ estado: "conectando", mensagem: "Conectando à nuvem..." })

    try {
      const [local, meta, nuvem] = await Promise.all([this.contarLocal(), this.client.obterMeta(), this.contarNuvem()])
      const uuidLocal = await this.lerEstado("db_uuid")
      const localVazio = somar(local) === 0
      const nuvemVazia = somar(nuvem) === 0

      this.setStatus({ contagens: { local, nuvem } })

      // A nuvem não tem dados: não há nada a perder, então este banco passa a ser a referência
      if (nuvemVazia) {
        const uuid = uuidLocal || crypto.randomUUID()
        await this.gravarEstado("db_uuid", uuid)
        if (!localVazio) await this.enfileirarTudo()
        await this.enviarMeta(uuid, local)
        this.reconciliado = true
        this.conflito = null
        await this.ciclo()
        return
      }

      // Mesmo banco de antes: segue o fluxo normal
      if (meta && uuidLocal && meta.db_uuid === uuidLocal) {
        this.reconciliado = true
        this.conflito = null
        await this.ciclo()
        return
      }

      // A nuvem tem dados de OUTRO banco. Se este está vazio, é a perda de dados: restaurar sozinho
      if (localVazio) {
        await this.restaurar({ automatico: true })
        return
      }

      // Os dois têm dados e não são o mesmo banco: nunca sobrescrever sem perguntar
      this.conflito = { local, nuvem }
      this.reconciliado = false
      this.setStatus({
        estado: "conflito",
        mensagem: "Os dados deste computador são diferentes dos que estão na nuvem. Escolha o que fazer.",
        conflito: true,
      })
      if (this.getMainWindow()) {
        this.perguntarSobreConflito().catch((error) => console.error("❌ Sync conflict dialog failed:", error))
      }
    } catch (error) {
      this.tratarErro(error)
    }
  }

  async perguntarSobreConflito() {
    if (!this.conflito) return
    this.conflitoPerguntado = true

    const { local, nuvem } = this.conflito
    const resumo = (c) => `${c.clientes || 0} clientes, ${c.produtos || 0} produtos, ${c.vendas || 0} vendas`
    const janela = this.getMainWindow()

    const opcoes = {
      type: "warning",
      title: "Sincronização: dados diferentes",
      message: "Os dados deste computador são diferentes dos que estão na nuvem.",
      detail:
        `Neste computador: ${resumo(local)}\n` +
        `Na nuvem: ${resumo(nuvem)}\n\n` +
        "Restaurar da nuvem: substitui os dados deste computador pelos da nuvem (uma cópia de segurança do banco atual é guardada antes).\n\n" +
        "Enviar deste computador: substitui a nuvem pelos dados deste computador.\n\n" +
        "Enquanto você não decidir, a sincronização fica pausada e nada é sobrescrito.",
      buttons: ["Restaurar da nuvem", "Enviar deste computador", "Decidir depois"],
      defaultId: 2,
      cancelId: 2,
      noLink: true,
    }

    const { response } = janela ? await dialog.showMessageBox(janela, opcoes) : await dialog.showMessageBox(opcoes)

    if (response === 0) await this.restaurarDaNuvem({ confirmar: false })
    if (response === 1) await this.substituirNuvem({ confirmar: true })
  }

  // ---------------------------------------------------------------------
  // Envio
  // ---------------------------------------------------------------------

  async ciclo() {
    if (this.conflito) return

    this.setStatus({ estado: "sincronizando", mensagem: "Sincronizando..." })

    try {
      const enviados = await this.enviarPendentes()

      const agora = Date.now()
      if (enviados > 0 || agora - this.ultimaMetaEm > HEARTBEAT_MS) {
        const uuid = await this.lerEstado("db_uuid")
        if (uuid) await this.enviarMeta(uuid, await this.contarLocal())
      }

      const quando = new Date().toISOString()
      await this.gravarEstado("ultima_sincronizacao", quando)
      await this.atualizarPendentes()

      const aindaPendentes = this.status.pendentes
      this.setStatus({
        estado: aindaPendentes > 0 ? "pendente" : "sincronizado",
        mensagem:
          aindaPendentes > 0
            ? `${aindaPendentes} alteração(ões) aguardando envio.`
            : "Tudo sincronizado com a nuvem.",
        ultimaSincronizacao: quando,
        ultimoErro: null,
      })
    } catch (error) {
      this.tratarErro(error)
    }
  }

  async enviarMeta(uuid, contagensLocais) {
    await this.client.gravarMeta({
      db_uuid: uuid,
      versao_app: app.getVersion(),
      resumo: contagensLocais,
      ultima_sincronizacao: new Date().toISOString(),
    })
    this.ultimaMetaEm = Date.now()
  }

  async enviarPendentes() {
    let totalEnviado = 0

    for (let rodada = 0; rodada < 100; rodada++) {
      const fila = await database.all(
        "SELECT id, tabela, registro_id, operacao, rev FROM sync_outbox WHERE tentativas < ? ORDER BY id LIMIT ?",
        [TENTATIVAS_MAXIMAS, LINHAS_POR_RODADA],
      )
      if (fila.length === 0) break

      const enviadosNaRodada = await this.processarFila(fila)
      totalEnviado += enviadosNaRodada

      if (enviadosNaRodada === 0 || fila.length < LINHAS_POR_RODADA) break
    }

    return totalEnviado
  }

  async processarFila(fila) {
    const userId = await this.client.obterUserId()
    let enviados = 0

    for (const tabela of TABELAS_SINCRONIZADAS) {
      const itens = fila.filter((item) => item.tabela === tabela)
      if (itens.length === 0) continue

      // O que vale é a existência da linha agora: se sumiu, é exclusão; se existe, é envio
      const paraEnviar = []
      const paraExcluir = []

      for (const bloco of dividir(itens, LINHAS_POR_REQUISICAO)) {
        const ids = bloco.map((item) => item.registro_id)
        const existentes = await database.all(
          `SELECT * FROM ${tabela} WHERE id IN (${ids.map(() => "?").join(",")})`,
          ids,
        )
        const porId = new Map(existentes.map((linha) => [linha.id, linha]))

        for (const item of bloco) {
          const linha = porId.get(item.registro_id)
          if (linha) paraEnviar.push({ item, linha })
          else paraExcluir.push(item)
        }
      }

      for (const bloco of dividir(paraEnviar, LINHAS_POR_REQUISICAO)) {
        enviados += await this.enviarBloco(tabela, bloco, userId)
      }

      for (const bloco of dividir(paraExcluir, LINHAS_POR_REQUISICAO)) {
        await this.client.excluirPorIds(
          tabela,
          bloco.map((item) => item.registro_id),
        )
        await this.concluir(bloco)
        enviados += bloco.length
      }
    }

    return enviados
  }

  async enviarBloco(tabela, bloco, userId) {
    const payload = bloco.map(({ linha }) => linhaParaNuvem(tabela, linha, userId))

    try {
      await this.client.upsert(tabela, payload)
      await this.concluir(bloco.map(({ item }) => item))
      return bloco.length
    } catch (error) {
      if (!ehErroDeDados(error)) throw error

      // Isola a linha problemática para não travar as demais
      let enviados = 0
      for (const { item, linha } of bloco) {
        try {
          await this.client.upsert(tabela, [linhaParaNuvem(tabela, linha, userId)])
          await this.concluir([item])
          enviados++
        } catch (erroDaLinha) {
          if (!ehErroDeDados(erroDaLinha)) throw erroDaLinha
          await this.registrarFalha(item, erroDaLinha)
        }
      }
      return enviados
    }
  }

  async concluir(itens) {
    for (const item of itens) {
      // Só remove da fila se a linha não mudou durante o envio (mesmo rev)
      await database.run("DELETE FROM sync_outbox WHERE id = ? AND rev = ?", [item.id, item.rev])
    }
  }

  async registrarFalha(item, error) {
    await database.run("UPDATE sync_outbox SET tentativas = tentativas + 1, ultimo_erro = ? WHERE id = ?", [
      String(error.message).slice(0, 500),
      item.id,
    ])
  }

  async enfileirarTudo() {
    for (const tabela of TABELAS_SINCRONIZADAS) {
      await database.run(
        `INSERT INTO sync_outbox (tabela, registro_id, operacao)
         SELECT '${tabela}', id, 'upsert' FROM ${tabela} WHERE true
         ON CONFLICT(tabela, registro_id) DO UPDATE SET
           operacao = 'upsert', rev = rev + 1, tentativas = 0, ultimo_erro = NULL, atualizado_em = CURRENT_TIMESTAMP`,
      )
    }
  }

  // ---------------------------------------------------------------------
  // Restauração e substituição
  // ---------------------------------------------------------------------

  // Baixa tudo da nuvem e troca os dados locais (com cópia de segurança antes)
  async restaurar({ automatico = false } = {}) {
    this.setStatus({ estado: "sincronizando", mensagem: "Restaurando dados da nuvem..." })

    try {
      const meta = await this.client.obterMeta()
      const dados = {}
      for (const tabela of TABELAS_SINCRONIZADAS) dados[tabela] = await this.client.buscarTudo(tabela)

      if (somar(Object.fromEntries(Object.entries(dados).map(([t, l]) => [t, l.length]))) === 0) {
        throw new Error("A nuvem está vazia; nada para restaurar.")
      }

      await this.guardarCopiaAntesDeRestaurar()
      await this.substituirDadosLocais(dados)

      const uuid = (meta && meta.db_uuid) || crypto.randomUUID()
      await this.gravarEstado("db_uuid", uuid)
      if (!meta) await this.enviarMeta(uuid, await this.contarLocal())

      this.conflito = null
      this.conflitoPerguntado = false
      this.reconciliado = true

      const quando = new Date().toISOString()
      await this.gravarEstado("ultima_sincronizacao", quando)
      const local = await this.contarLocal()
      await this.atualizarPendentes()
      this.setStatus({
        estado: "sincronizado",
        mensagem: automatico
          ? "Os dados estavam vazios neste computador e foram restaurados da nuvem."
          : "Dados restaurados da nuvem.",
        conflito: false,
        ultimaSincronizacao: quando,
        ultimoErro: null,
        contagens: { local, nuvem: Object.fromEntries(TABELAS_SINCRONIZADAS.map((t) => [t, dados[t].length])) },
      })

      this.recarregarJanela()
      return { ok: true }
    } catch (error) {
      this.tratarErro(error)
      return { ok: false, mensagem: error.message }
    }
  }

  async guardarCopiaAntesDeRestaurar() {
    if (!database.dbPath || !fs.existsSync(database.dbPath)) return
    const destino = path.join(database.backupDir, `pre-restauracao-nuvem-${Date.now()}.db`)
    await fs.promises.copyFile(database.dbPath, destino)
    console.log(`💾 Local database saved before cloud restore: ${destino}`)
  }

  async colunasLocais(tabela) {
    const info = await database.all(`PRAGMA table_info(${tabela})`)
    return new Set(info.map((coluna) => coluna.name))
  }

  async substituirDadosLocais(dados) {
    const colunasPorTabela = {}
    for (const tabela of TABELAS_SINCRONIZADAS) colunasPorTabela[tabela] = await this.colunasLocais(tabela)

    await database.run("PRAGMA foreign_keys = OFF")
    try {
      await database.run("BEGIN TRANSACTION")

      for (const tabela of [...TABELAS_SINCRONIZADAS].reverse()) {
        await database.run(`DELETE FROM ${tabela}`)
      }

      for (const tabela of TABELAS_SINCRONIZADAS) {
        const colunas = Object.keys(COLUNAS[tabela]).filter((coluna) => colunasPorTabela[tabela].has(coluna))
        const sql = `INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")})`

        for (const linhaNuvem of dados[tabela]) {
          const linha = linhaDaNuvem(tabela, linhaNuvem)
          await database.run(
            sql,
            colunas.map((coluna) => linha[coluna]),
          )
        }

        const gravadas = await database.get(`SELECT COUNT(*) AS total FROM ${tabela}`)
        if (gravadas.total !== dados[tabela].length) {
          throw new Error(
            `Restauração incompleta em ${tabela}: ${gravadas.total} de ${dados[tabela].length} registros foram gravados.`,
          )
        }
      }

      await database.run("DELETE FROM sync_outbox")
      await database.run("COMMIT")
    } catch (error) {
      await database.run("ROLLBACK").catch(() => {})
      throw error
    } finally {
      await database.run("PRAGMA foreign_keys = ON").catch(() => {})
    }
  }

  // Apaga a nuvem e envia tudo deste computador
  async substituir() {
    this.setStatus({ estado: "sincronizando", mensagem: "Substituindo os dados da nuvem..." })

    try {
      const local = await this.contarLocal()
      if (somar(local) === 0) throw new Error("O banco deste computador está vazio; não é seguro substituir a nuvem.")

      for (const tabela of [...TABELAS_SINCRONIZADAS].reverse()) await this.client.excluirTudo(tabela)

      const uuid = crypto.randomUUID()
      await this.gravarEstado("db_uuid", uuid)
      await this.enfileirarTudo()
      await this.enviarMeta(uuid, local)

      this.conflito = null
      this.conflitoPerguntado = false
      this.reconciliado = true
      this.setStatus({ conflito: false })
      await this.ciclo()
      return { ok: true }
    } catch (error) {
      this.tratarErro(error)
      return { ok: false, mensagem: error.message }
    }
  }

  recarregarJanela() {
    const janela = this.getMainWindow()
    if (janela && !janela.isDestroyed()) janela.webContents.reload()
  }

  async confirmar({ titulo, mensagem, detalhe, botao }) {
    const janela = this.getMainWindow()
    const opcoes = {
      type: "warning",
      title: titulo,
      message: mensagem,
      detail: detalhe,
      buttons: [botao, "Cancelar"],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    }
    const { response } = janela ? await dialog.showMessageBox(janela, opcoes) : await dialog.showMessageBox(opcoes)
    return response === 0
  }

  // ---------------------------------------------------------------------
  // Erros
  // ---------------------------------------------------------------------

  tratarErro(error) {
    console.error("❌ Sync error:", error && error.message ? error.message : error)

    let estado = "erro"
    let mensagem = error && error.message ? error.message : "Erro desconhecido na sincronização."

    if (error instanceof SyncError) {
      if (error.tipo === "network") {
        estado = "offline"
        mensagem = "Sem conexão com a nuvem. As alterações ficam guardadas e serão enviadas quando voltar."
      } else if (error.tipo === "http" && error.status >= 500) {
        estado = "offline"
        mensagem = "A nuvem está indisponível no momento (o projeto gratuito pode estar pausado). Tentaremos novamente."
      } else if (ehErroDeEstrutura(error)) {
        mensagem =
          "As tabelas da nuvem não foram encontradas ou estão desatualizadas. Execute o arquivo SUPABASESQLS/00_INSTALAR_TUDO.sql no Supabase."
      }
    }

    this.setStatus({ estado, mensagem, ultimoErro: mensagem })
    this.atualizarPendentes()
  }

  // ---------------------------------------------------------------------
  // API usada pela interface (IPC)
  // ---------------------------------------------------------------------

  async obterStatus() {
    await this.atualizarPendentes()
    return this.status
  }

  obterConfig() {
    return {
      enabled: this.config.enabled,
      url: this.config.url,
      anonKey: this.config.anonKey,
      email: this.config.email,
      intervalSec: this.config.intervalSec,
      hasPassword: Boolean(this.config.password),
    }
  }

  validarConfig(nova) {
    const url = normalizarUrl(nova.url)
    const anonKey = String(nova.anonKey || "").trim()
    const email = String(nova.email || "").trim()
    const senha = nova.password ? String(nova.password) : this.config.password
    const intervalo = Math.min(INTERVALO_MAXIMO_SEG, Math.max(INTERVALO_MINIMO_SEG, Number(nova.intervalSec) || 60))

    if (!anonKey) throw new SyncError("config", "Informe a chave anon (pública) do projeto.")
    if (!email) throw new SyncError("config", "Informe o e-mail do usuário da nuvem.")
    if (!senha) throw new SyncError("config", "Informe a senha do usuário da nuvem.")

    return { enabled: Boolean(nova.enabled), url, anonKey, email, password: senha, intervalSec: intervalo }
  }

  async testarConexao(nova) {
    try {
      const config = this.validarConfig(nova)
      const cliente = new SupabaseClient(config)
      await cliente.obterUserId()
      await cliente.obterMeta()
      return { ok: true, mensagem: "Conexão estabelecida e tabelas encontradas." }
    } catch (error) {
      if (ehErroDeEstrutura(error)) {
        return {
          ok: false,
          mensagem: "Login OK, mas as tabelas não existem. Execute SUPABASESQLS/00_INSTALAR_TUDO.sql no Supabase.",
        }
      }
      return { ok: false, mensagem: error.message }
    }
  }

  async salvarConfig(nova) {
    try {
      const config = this.validarConfig(nova)

      this.pararTemporizador()
      syncConfig.salvar(config)
      this.config = config
      this.client = null
      this.reconciliado = false
      this.conflito = null
      this.conflitoPerguntado = false
      this.setStatus({ conflito: false })

      await this.initialize()
      return { ok: true }
    } catch (error) {
      return { ok: false, mensagem: error.message }
    }
  }

  async sincronizarAgora() {
    if (!this.ativo() || !this.client) {
      return { ok: false, mensagem: "A sincronização não está ativada." }
    }
    if (this.conflito) {
      return { ok: false, mensagem: "Resolva a diferença entre este computador e a nuvem primeiro." }
    }

    await this.executarExclusivo(() => (this.reconciliado ? this.ciclo() : this.reconciliar()))
    return { ok: this.status.estado === "sincronizado" || this.status.estado === "pendente", mensagem: this.status.mensagem }
  }

  async reenviarTudo() {
    if (!this.ativo() || !this.client) return { ok: false, mensagem: "A sincronização não está ativada." }
    if (this.conflito) return { ok: false, mensagem: "Resolva a diferença entre este computador e a nuvem primeiro." }

    await this.executarExclusivo(async () => {
      await this.enfileirarTudo()
      await this.ciclo()
    })
    return { ok: this.status.estado === "sincronizado", mensagem: this.status.mensagem }
  }

  async restaurarDaNuvem({ confirmar = true } = {}) {
    if (!this.ativo() || !this.client) return { ok: false, mensagem: "A sincronização não está ativada." }

    if (confirmar) {
      const aceitou = await this.confirmar({
        titulo: "Restaurar da nuvem",
        mensagem: "Substituir os dados deste computador pelos da nuvem?",
        detalhe:
          "Todos os dados atuais deste computador serão trocados pela cópia da nuvem. " +
          "Uma cópia de segurança do banco atual será guardada antes.",
        botao: "Restaurar da nuvem",
      })
      if (!aceitou) return { ok: false, mensagem: "Operação cancelada." }
    }

    return this.executarExclusivo(() => this.restaurar())
  }

  async substituirNuvem({ confirmar = true } = {}) {
    if (!this.ativo() || !this.client) return { ok: false, mensagem: "A sincronização não está ativada." }

    if (confirmar) {
      const aceitou = await this.confirmar({
        titulo: "Substituir a nuvem",
        mensagem: "Apagar os dados da nuvem e enviar os deste computador?",
        detalhe:
          "A cópia atual da nuvem será APAGADA e trocada pelos dados deste computador. " +
          "Faça isso apenas se tiver certeza de que os dados deste computador estão corretos e completos.",
        botao: "Substituir a nuvem",
      })
      if (!aceitou) return { ok: false, mensagem: "Operação cancelada." }
    }

    return this.executarExclusivo(() => this.substituir())
  }
}

module.exports = SyncManager
