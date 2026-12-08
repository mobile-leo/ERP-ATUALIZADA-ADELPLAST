const sqlite3 = require("sqlite3")
const fs = require("fs")
const path = require("path")

const TABELAS_DE_DADOS = ["clientes", "produtos", "vendas", "funcionarios"]
const PREFIXOS_DE_BACKUP = ["erp-backup-", "pre-restore-", "pre-migracao-", "pre-restauracao-nuvem-"]
const LIMITE_DE_BACKUPS_ANALISADOS = 40

function abrirBanco(arquivo, somenteLeitura) {
  return new Promise((resolve) => {
    const modo = somenteLeitura ? sqlite3.OPEN_READONLY : sqlite3.OPEN_READWRITE
    const db = new sqlite3.Database(arquivo, modo, (erro) => {
      resolve(erro ? { db: null, erro } : { db, erro: null })
    })
  })
}

function fecharBanco(db) {
  return new Promise((resolve) => db.close(() => resolve()))
}

function erroIndicaCorrupcao(erro) {
  return Boolean(erro && (erro.code === "SQLITE_CORRUPT" || erro.code === "SQLITE_NOTADB"))
}

// Conta os registros de um arquivo .db.
// Use somenteLeitura=false no banco em uso: assim um journal pendente de uma queda de energia é recuperado
// normalmente, em vez de o arquivo parecer ilegível. Retorna null se não for possível ler.
async function contarRegistros(arquivo, { somenteLeitura = true } = {}) {
  const { db } = await abrirBanco(arquivo, somenteLeitura)
  if (!db) return null

  const contagem = { total: 0 }
  for (const tabela of TABELAS_DE_DADOS) {
    contagem[tabela] = await new Promise((resolver) => {
      db.get(`SELECT COUNT(*) AS total FROM ${tabela}`, (erro, linha) => {
        resolver(erro || !linha ? 0 : linha.total)
      })
    })
    contagem.total += contagem[tabela]
  }

  await fecharBanco(db)
  return contagem
}

const crypto = require("crypto")

const EXTENSAO_DO_HASH = ".sha256"

// Impressão digital (SHA-256) de um arquivo
function calcularHash(arquivo) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256")
    fs.createReadStream(arquivo)
      .on("data", (pedaco) => hash.update(pedaco))
      .on("end", () => resolve(hash.digest("hex")))
      .on("error", reject)
  })
}

// Grava, ao lado do backup, a impressão digital calculada no momento da criação
async function gravarHash(arquivo, hash) {
  await fs.promises.writeFile(arquivo + EXTENSAO_DO_HASH, hash || (await calcularHash(arquivo)), "utf8")
}

// Compara o arquivo com a impressão digital guardada na criação.
// Retorna true (confere), false (foi alterado depois de criado) ou null (não há impressão guardada).
async function hashConfere(arquivo) {
  let esperado
  try {
    esperado = (await fs.promises.readFile(arquivo + EXTENSAO_DO_HASH, "utf8")).trim()
  } catch {
    return null
  }
  return (await calcularHash(arquivo)) === esperado
}

async function removerHash(arquivo) {
  await fs.promises.rm(arquivo + EXTENSAO_DO_HASH, { force: true })
}

const CABECALHO_SQLITE = "SQLite format 3\0"

// Todo arquivo SQLite válido começa com este texto. Um arquivo sem ele (vazio, truncado ou sobrescrito)
// é exatamente o que "nem é reconhecido como banco de dados".
function temCabecalhoSqlite(arquivo) {
  try {
    const descritor = fs.openSync(arquivo, "r")
    try {
      const buffer = Buffer.alloc(CABECALHO_SQLITE.length)
      const lidos = fs.readSync(descritor, buffer, 0, buffer.length, 0)
      return lidos === buffer.length && buffer.toString("latin1") === CABECALHO_SQLITE
    } finally {
      fs.closeSync(descritor)
    }
  } catch {
    return false
  }
}

// Retorna "ok", "corrompido" ou "indeterminado" (quando não foi possível abrir por outro motivo,
// como arquivo em uso: nesse caso nada deve ser descartado).
// Com completa=true (use em BACKUPS) faz a verificação mais rígida: o arquivo precisa ter conteúdo, o
// cabeçalho do SQLite e passar em PRAGMA integrity_check (confere também índices e todas as páginas).
// Sem completa usa o quick_check, mais rápido, adequado ao banco em uso na abertura.
async function verificarIntegridade(arquivo, { somenteLeitura = true, completa = false } = {}) {
  if (completa) {
    let tamanho = 0
    try {
      tamanho = fs.statSync(arquivo).size
    } catch {
      return "indeterminado"
    }
    if (tamanho === 0 || !temCabecalhoSqlite(arquivo)) return "corrompido"
  }

  const { db, erro } = await abrirBanco(arquivo, somenteLeitura)
  if (!db) return erroIndicaCorrupcao(erro) ? "corrompido" : "indeterminado"

  const comando = completa ? "PRAGMA integrity_check" : "PRAGMA quick_check"
  const resultado = await new Promise((resolver) => {
    db.all(comando, (erroConsulta, linhas) => {
      if (erroConsulta) {
        resolver(erroIndicaCorrupcao(erroConsulta) ? "corrompido" : "indeterminado")
        return
      }
      const primeira = linhas.length > 0 ? Object.values(linhas[0])[0] : null
      resolver(linhas.length === 1 && primeira === "ok" ? "ok" : "corrompido")
    })
  })

  await fecharBanco(db)
  return resultado
}

function ordenarCandidatos(candidatos) {
  return [...candidatos].sort((a, b) => b.contagem.total - a.contagem.total || b.modificadoEm - a.modificadoEm)
}

// Procura, nas outras pastas de dados de aplicativos do usuário, bancos erp.db
// de instalações anteriores (por exemplo, quando o nome do app mudou) que tenham dados.
async function encontrarBancosAntigos(caminhoBancoAtual, pastaAppData) {
  const atual = path.resolve(caminhoBancoAtual)
  const candidatos = []

  let entradas = []
  try {
    entradas = fs.readdirSync(pastaAppData, { withFileTypes: true })
  } catch (error) {
    console.warn("⚠️ Não foi possível listar a pasta de dados dos aplicativos:", error.message)
    return candidatos
  }

  for (const entrada of entradas) {
    if (!entrada.isDirectory()) continue

    const arquivo = path.join(pastaAppData, entrada.name, "database", "erp.db")
    if (path.resolve(arquivo) === atual) continue

    let stat
    try {
      stat = fs.statSync(arquivo)
    } catch {
      continue
    }
    if (!stat.isFile() || stat.size === 0) continue

    const contagem = await contarRegistros(arquivo)
    if (contagem && contagem.total > 0) {
      candidatos.push({
        arquivo,
        pasta: path.join(pastaAppData, entrada.name),
        contagem,
        modificadoEm: stat.mtime,
        origem: "pasta-antiga",
      })
    }
  }

  return candidatos
}

// Procura arquivos de backup (nas pastas informadas) que tenham dados.
async function encontrarBackups(pastas) {
  const arquivos = []

  for (const pasta of pastas) {
    let nomes = []
    try {
      nomes = fs.readdirSync(pasta)
    } catch {
      continue
    }

    for (const nome of nomes) {
      if (!nome.endsWith(".db") || !PREFIXOS_DE_BACKUP.some((prefixo) => nome.startsWith(prefixo))) continue

      const arquivo = path.join(pasta, nome)
      try {
        const stat = fs.statSync(arquivo)
        if (stat.isFile() && stat.size > 0) arquivos.push({ arquivo, pasta, modificadoEm: stat.mtime })
      } catch {
        // arquivo sumiu entre a listagem e a leitura
      }
    }
  }

  arquivos.sort((a, b) => b.modificadoEm - a.modificadoEm)

  const candidatos = []
  for (const item of arquivos.slice(0, LIMITE_DE_BACKUPS_ANALISADOS)) {
    const contagem = await contarRegistros(item.arquivo)
    if (contagem && contagem.total > 0) candidatos.push({ ...item, contagem, origem: "backup" })
  }

  return candidatos
}

function formatarDataHora(data) {
  return data.toLocaleString("pt-BR")
}

// Escolhe o melhor candidato que passa na verificação de integridade.
async function escolherCandidatoSaudavel(candidatos) {
  for (const candidato of ordenarCandidatos(candidatos)) {
    if ((await hashConfere(candidato.arquivo)) === false) continue
    if ((await verificarIntegridade(candidato.arquivo, { completa: true })) === "ok") return candidato
  }
  return null
}

// Pergunta ao usuário se quer restaurar os dados encontrados e, se aceitar, copia para o caminho atual.
// O arquivo atual (vazio/danificado) nunca é apagado: fica ao lado com sufixo.
// Retorna true quando o banco foi restaurado.
async function perguntarERestaurar(caminhoBancoAtual, candidatos, { corrompido = false, arquivoDanificado = null } = {}) {
  const { dialog } = require("electron")
  const melhor = await escolherCandidatoSaudavel(candidatos)
  if (!melhor) return false

  const c = melhor.contagem
  const origem =
    melhor.origem === "backup"
      ? `Backup: ${melhor.arquivo}`
      : `Pasta de instalação anterior: ${melhor.pasta}`
  const outros =
    candidatos.length > 1 ? `\n\nHá mais ${candidatos.length - 1} opção(ões); foi escolhida a mais completa.` : ""
  const danificado = arquivoDanificado ? `\n\nO arquivo danificado foi guardado em:\n${arquivoDanificado}` : ""

  const resposta = dialog.showMessageBoxSync({
    type: corrompido ? "error" : "warning",
    title: corrompido ? "Banco de dados danificado" : "Dados encontrados",
    message: corrompido
      ? "O banco de dados do sistema está danificado, mas existe uma cópia com dados."
      : "O sistema abriu sem dados, mas existem dados guardados neste computador.",
    detail:
      `${origem}\n` +
      `Clientes: ${c.clientes}   Produtos: ${c.produtos}   Vendas: ${c.vendas}   Funcionários: ${c.funcionarios}\n` +
      `Última modificação: ${formatarDataHora(melhor.modificadoEm)}${outros}${danificado}\n\n` +
      "Deseja restaurar esses dados agora?",
    buttons: ["Restaurar estes dados", "Começar sem dados"],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })

  if (resposta !== 0) return false

  if (fs.existsSync(caminhoBancoAtual)) {
    fs.renameSync(caminhoBancoAtual, `${caminhoBancoAtual}.vazio-${Date.now()}`)
  }
  fs.copyFileSync(melhor.arquivo, caminhoBancoAtual)
  console.log(`✅ Dados restaurados de: ${melhor.arquivo}`)
  return true
}

module.exports = {
  contarRegistros,
  verificarIntegridade,
  temCabecalhoSqlite,
  calcularHash,
  gravarHash,
  hashConfere,
  removerHash,
  encontrarBancosAntigos,
  encontrarBackups,
  perguntarERestaurar,
}
