const fs = require("fs")
const path = require("path")
const { app } = require("electron")

const NOME_DO_ARQUIVO = "firebase-config.json"
const TEMPO_LIMITE_MS = 15000

const CONFIG_EXEMPLO = require("./firebase.config")

const API_KEY_DE_EXEMPLO = "SUA_API_KEY_DO_FIREBASE"
const PROJECT_ID_DE_EXEMPLO = "seu-projeto-firebase"

class LembretesManager {
  // Locais onde o arquivo firebase-config.json é procurado (o primeiro que existir vale)
  caminhosDeConfig() {
    const caminhos = [path.join(app.getPath("userData"), NOME_DO_ARQUIVO)]
    if (process.resourcesPath) caminhos.push(path.join(process.resourcesPath, NOME_DO_ARQUIVO))
    caminhos.push(path.join(path.dirname(process.execPath), NOME_DO_ARQUIVO))
    caminhos.push(path.join(__dirname, "..", NOME_DO_ARQUIVO))
    return [...new Set(caminhos)]
  }

  limpar(valor) {
    return String(valor ?? "")
      .trim()
      .replace(/^["']|["']$/g, "")
  }

  carregarConfig() {
    let personalizada = {}
    let origem = "firebase.config.js"

    for (const arquivo of this.caminhosDeConfig()) {
      try {
        if (!fs.existsSync(arquivo)) continue
        personalizada = JSON.parse(fs.readFileSync(arquivo, "utf8"))
        origem = arquivo
        break
      } catch (error) {
        console.error(`❌ Não foi possível ler ${arquivo}:`, error.message)
      }
    }

    const config = { ...CONFIG_EXEMPLO, ...personalizada, origem }
    config.apiKey = this.limpar(config.apiKey)
    config.projectId = this.limpar(config.projectId)
    config.colecao = this.limpar(config.colecao) || CONFIG_EXEMPLO.colecao
    config.userId = this.limpar(config.userId)
    return config
  }

  // Descreve o que falta na configuração (ou null quando está tudo certo)
  problemaDeConfig(config) {
    const chave = String(config.apiKey || "").trim()
    const projeto = String(config.projectId || "").trim()

    if (!chave || chave === API_KEY_DE_EXEMPLO) {
      return "Firebase não configurado: cole a apiKey em electron/modules/firebase.config.js."
    }
    if (/^process\.env/i.test(chave)) {
      return "A apiKey está como texto 'process.env...'. Cole a chave real do Firebase (começa com AIza)."
    }
    if (!projeto || projeto === PROJECT_ID_DE_EXEMPLO) {
      return "Firebase não configurado: informe o projectId em electron/modules/firebase.config.js."
    }
    return null
  }

  estaConfigurado(config) {
    return this.problemaDeConfig(config) === null
  }

  obterConfig() {
    const config = this.carregarConfig()
    return {
      configurado: this.estaConfigurado(config),
      intervaloSeg: Number(config.intervaloSeg) || 300,
      origem: config.origem,
      caminhos: this.caminhosDeConfig(),
    }
  }

  // Traduz erros do Firestore para mensagens que o usuário consegue agir
  traduzirErro(status, detalhe) {
    const texto = String(detalhe || "")
    if (status === 403 || /PERMISSION_DENIED|permission/i.test(texto)) {
      return "Sem permissão no Firestore. Nas Regras do banco, libere leitura e escrita da coleção."
    }
    if (status === 400 && /API key/i.test(texto)) return "API key do Firebase inválida."
    if (status === 404) return "Projeto ou banco Firestore não encontrado. Confira o projectId."
    return texto || `Firebase respondeu com erro ${status}`
  }

  async http(config, metodo, caminho, corpo) {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId,
    )}/databases/(default)/documents${caminho}`
    const separador = url.includes("?") ? "&" : "?"

    const controle = new AbortController()
    const cronometro = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS)

    try {
      const resposta = await fetch(`${url}${separador}key=${encodeURIComponent(config.apiKey)}`, {
        method: metodo,
        headers: corpo ? { "Content-Type": "application/json" } : undefined,
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: controle.signal,
      })

      if (!resposta.ok) {
        let detalhe = ""
        try {
          detalhe = (await resposta.json())?.error?.message || ""
        } catch {
          // resposta sem corpo JSON
        }
        throw new Error(this.traduzirErro(resposta.status, detalhe))
      }

      return await resposta.json()
    } catch (error) {
      if (error.name === "AbortError") throw new Error("Tempo esgotado ao consultar o Firebase")
      if (error instanceof TypeError) throw new Error("Sem conexão com o Firebase. Verifique a internet.")
      throw error
    } finally {
      clearTimeout(cronometro)
    }
  }

  lerValor(campo) {
    if (!campo) return undefined
    if ("stringValue" in campo) return campo.stringValue
    if ("booleanValue" in campo) return campo.booleanValue
    if ("integerValue" in campo) return Number(campo.integerValue)
    if ("doubleValue" in campo) return Number(campo.doubleValue)
    if ("timestampValue" in campo) return campo.timestampValue
    return undefined
  }

  converterDocumento(documento) {
    const campos = documento.fields || {}
    return {
      id: documento.name.split("/").pop(),
      titulo: String(this.lerValor(campos.titulo) || "").trim(),
      valor: Number(this.lerValor(campos.valor)) || 0,
      tipo: this.lerValor(campos.tipo) || "",
      pago: this.lerValor(campos.pago) === true,
      userId: this.lerValor(campos.userId) || "",
      dataPagamento: this.lerValor(campos.dataPagamento) || null,
    }
  }

  // Lembretes de hoje que ainda não foram marcados como realizados
  async listarDeHoje() {
    const config = this.carregarConfig()
    if (!this.estaConfigurado(config)) {
      return {
        ok: true,
        configurado: false,
        pedidos: [],
        mensagem: this.problemaDeConfig(config),
      }
    }

    const inicio = new Date()
    inicio.setHours(0, 0, 0, 0)
    const fim = new Date(inicio)
    fim.setDate(fim.getDate() + 1)

    // Filtra só pela data no servidor (não exige índice composto); o resto é filtrado aqui
    const resposta = await this.http(config, "POST", ":runQuery", {
      structuredQuery: {
        from: [{ collectionId: config.colecao }],
        where: {
          compositeFilter: {
            op: "AND",
            filters: [
              {
                fieldFilter: {
                  field: { fieldPath: "dataPagamento" },
                  op: "GREATER_THAN_OR_EQUAL",
                  value: { timestampValue: inicio.toISOString() },
                },
              },
              {
                fieldFilter: {
                  field: { fieldPath: "dataPagamento" },
                  op: "LESS_THAN",
                  value: { timestampValue: fim.toISOString() },
                },
              },
            ],
          },
        },
        orderBy: [{ field: { fieldPath: "dataPagamento" }, direction: "ASCENDING" }],
      },
    })

    const documentosDeHoje = (Array.isArray(resposta) ? resposta : []).filter((linha) => linha.document)

    // Sem nada hoje: confirma que a coleção existe (o nome diferencia maiúsculas de minúsculas)
    if (documentosDeHoje.length === 0) {
      const amostra = await this.http(config, "POST", ":runQuery", {
        structuredQuery: { from: [{ collectionId: config.colecao }], limit: 1 },
      })
      const existe = (Array.isArray(amostra) ? amostra : []).some((linha) => linha.document)
      if (!existe) {
        return {
          ok: false,
          configurado: true,
          pedidos: [],
          mensagem: `A coleção "${config.colecao}" está vazia ou não existe. O nome diferencia maiúsculas e minúsculas (ex.: Contas).`,
        }
      }
    }

    const pedidos = documentosDeHoje
      .map((linha) => this.converterDocumento(linha.document))
      .filter((pedido) => !pedido.pago && (!config.userId || pedido.userId === config.userId))

    return { ok: true, configurado: true, pedidos }
  }

  async marcarComoRealizados(ids) {
    const config = this.carregarConfig()
    if (!this.estaConfigurado(config)) {
      throw new Error("Firebase não configurado")
    }

    const idsValidos = (Array.isArray(ids) ? ids : []).filter((id) => /^[A-Za-z0-9_-]{1,100}$/.test(String(id)))

    for (const id of idsValidos) {
      await this.http(
        config,
        "PATCH",
        `/${encodeURIComponent(config.colecao)}/${encodeURIComponent(id)}?updateMask.fieldPaths=pago`,
        { fields: { pago: { booleanValue: true } } },
      )
    }

    return { ok: true, atualizados: idsValidos.length }
  }
}

module.exports = LembretesManager
