const sqlite3 = require("sqlite3")
const fs = require("fs")
const path = require("path")

const TABELAS_DE_DADOS = ["clientes", "produtos", "vendas", "funcionarios"]

// Conta os registros de um arquivo .db sem alterá-lo (somente leitura).
// Retorna null se o arquivo não puder ser aberto.
function contarRegistros(arquivo) {
  return new Promise((resolve) => {
    const db = new sqlite3.Database(arquivo, sqlite3.OPEN_READONLY, async (openError) => {
      if (openError) {
        resolve(null)
        return
      }

      const contagem = { total: 0 }
      for (const tabela of TABELAS_DE_DADOS) {
        contagem[tabela] = await new Promise((resolveTabela) => {
          db.get(`SELECT COUNT(*) AS total FROM ${tabela}`, (error, row) => {
            resolveTabela(error || !row ? 0 : row.total)
          })
        })
        contagem.total += contagem[tabela]
      }

      db.close(() => resolve(contagem))
    })
  })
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
      candidatos.push({ arquivo, pasta: path.join(pastaAppData, entrada.name), contagem, modificadoEm: stat.mtime })
    }
  }

  return candidatos.sort((a, b) => b.contagem.total - a.contagem.total || b.modificadoEm - a.modificadoEm)
}

function formatarDataHora(data) {
  return data.toLocaleString("pt-BR")
}

// Pergunta ao usuário se quer restaurar o banco antigo encontrado e, se aceitar, copia para o caminho atual.
// Retorna true quando o banco foi restaurado.
function perguntarERestaurar(caminhoBancoAtual, candidatos) {
  const { dialog } = require("electron")
  const melhor = candidatos[0]
  const c = melhor.contagem

  const outros = candidatos.length > 1 ? `\n\nHá mais ${candidatos.length - 1} pasta(s) com dados antigos; foi escolhida a mais completa.` : ""

  const resposta = dialog.showMessageBoxSync({
    type: "warning",
    title: "Dados antigos encontrados",
    message: "O sistema abriu sem dados, mas existem dados de uma instalação anterior neste computador.",
    detail:
      `Pasta: ${melhor.pasta}\n` +
      `Clientes: ${c.clientes}   Produtos: ${c.produtos}   Vendas: ${c.vendas}   Funcionários: ${c.funcionarios}\n` +
      `Última modificação: ${formatarDataHora(melhor.modificadoEm)}${outros}\n\n` +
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
  console.log(`✅ Banco antigo restaurado de: ${melhor.arquivo}`)
  return true
}

module.exports = { contarRegistros, encontrarBancosAntigos, perguntarERestaurar }
