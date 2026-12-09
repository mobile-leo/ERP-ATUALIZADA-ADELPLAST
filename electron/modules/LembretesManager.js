const fs = require("fs")
const path = require("path")
const { app } = require("electron")

const NOME_DO_ARQUIVO = "firebase-config.json"
const TEMPO_LIMITE_MS = 15000

// Configuração de EXEMPLO. Troque pelos dados do seu projeto Firebase (Configurações do projeto > Geral)
// ou crie o arquivo "firebase-config.json" na pasta de dados do aplicativo com os mesmos campos.
const CONFIG_EXEMPLO = {
  apiKey: "SUA_API_KEY_DO_FIREBASE",
  projectId: "seu-projeto-firebase",
  // Coleção onde ficam os lembretes (documentos com titulo, valor, dataPagamento, pago...)
  colecao: "Contas",
  // Opcional: mostrar só os lembretes de um usuário (campo userId). Deixe vazio para mostrar todos.
  userId: "",
  // Tempo entre atualizações automáticas do card, em segundos
  intervaloSeg: 300,
}

class LembretesManager {
  caminhoDoArquivo() {
    return path.join(app.getPath("userData"), NOME_DO_ARQUIVO)
  }

  carregarConfig() {
    let personalizada = {}
    try {
      const arquivo = this.caminhoDoArquivo()
      if (fs.existsSync(arquivo)) {
        personalizada = JSON.parse(fs.readFileSync(arquivo, "utf8"))
      }
    } catch (error) {
      console.error("❌ Não foi possível ler firebase-config.json:", error.message)
    }
    return { ...CONFIG_EXEMPLO, ...personalizada }
  }

  estaConfigurado(config) {
    const chave = String(config.apiKey || "").trim()
    const projeto = String(config.projectId || "").trim()
    return Boolean(chave && projeto) && chave !== CONFIG_EXEMPLO.apiKey && projeto !== CONFIG_EXEMPLO.projectId
  }

  obterConfig() {
    const config = this.carregarConfig()
    return { configurado: this.estaConfigurado(config), intervaloSeg: Number(config.intervaloSeg) || 300 }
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
        throw new Error(detalhe || `Firebase respondeu com erro ${resposta.status}`)
      }

      return await resposta.json()
    } catch (error) {
      if (error.name === "AbortError") throw new Error("Tempo esgotado ao consultar o Firebase")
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
      return { ok: true, configurado: false, pedidos: [] }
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

    const pedidos = (Array.isArray(resposta) ? resposta : [])
      .filter((linha) => linha.document)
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
