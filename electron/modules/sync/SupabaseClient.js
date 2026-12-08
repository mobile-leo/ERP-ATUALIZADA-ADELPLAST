const TEMPO_LIMITE_MS = 20000
const TAMANHO_PAGINA = 1000

class SyncError extends Error {
  // tipo: "network" | "auth" | "http" | "config"
  constructor(tipo, mensagem, detalhes = {}) {
    super(mensagem)
    this.name = "SyncError"
    this.tipo = tipo
    this.status = detalhes.status
    this.codigo = detalhes.codigo
  }
}

function normalizarUrl(url) {
  let analisada
  try {
    analisada = new URL(String(url || "").trim())
  } catch {
    throw new SyncError("config", "URL do projeto inválida. Exemplo: https://abcdxyz.supabase.co")
  }

  const local = ["localhost", "127.0.0.1"].includes(analisada.hostname)
  if (analisada.protocol !== "https:" && !(local && analisada.protocol === "http:")) {
    throw new SyncError("config", "A URL do projeto precisa começar com https://")
  }

  return `${analisada.protocol}//${analisada.host}`
}

// Cliente mínimo para o PostgREST do Supabase usando a chave service_role (que ignora o RLS).
class SupabaseClient {
  constructor({ url, serviceKey }) {
    this.url = normalizarUrl(url)
    this.chave = String(serviceKey || "").trim()

    if (!this.chave) throw new SyncError("config", "Informe a chave service_role do projeto.")
  }

  cabecalhos() {
    const cabecalhos = { apikey: this.chave }
    // Chaves antigas são JWT e vão também no Authorization; as novas (sb_secret_...) só no apikey
    if (this.chave.startsWith("eyJ")) cabecalhos.Authorization = `Bearer ${this.chave}`
    return cabecalhos
  }

  async http(metodo, caminho, { body, headers = {} } = {}) {
    const cabecalhos = { ...this.cabecalhos(), ...headers }
    if (body !== undefined) cabecalhos["Content-Type"] = "application/json"

    const controle = new AbortController()
    const cronometro = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS)

    let resposta
    try {
      resposta = await fetch(`${this.url}${caminho}`, {
        method: metodo,
        headers: cabecalhos,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controle.signal,
      })
    } catch (error) {
      const mensagem =
        error && error.name === "AbortError" ? "Tempo esgotado ao falar com o Supabase." : "Sem conexão com o Supabase."
      throw new SyncError("network", mensagem)
    } finally {
      clearTimeout(cronometro)
    }

    const texto = await resposta.text()
    let dados = null
    if (texto) {
      try {
        dados = JSON.parse(texto)
      } catch {
        dados = texto
      }
    }

    if (resposta.status === 401 || resposta.status === 403) {
      throw new SyncError(
        "auth",
        "A chave foi recusada pelo Supabase. Confira se copiou a chave service_role (secret) do projeto correto.",
        { status: resposta.status },
      )
    }

    if (!resposta.ok) {
      const mensagem =
        (dados && typeof dados === "object" && (dados.message || dados.msg || dados.error_description || dados.error)) ||
        `Erro ${resposta.status} do Supabase`
      throw new SyncError("http", String(mensagem), {
        status: resposta.status,
        codigo: dados && typeof dados === "object" ? dados.code || dados.error_code : undefined,
      })
    }

    return { status: resposta.status, dados, cabecalhos: resposta.headers }
  }

  // Total de linhas de uma tabela
  async contar(tabela) {
    const r = await this.http("GET", `/rest/v1/${tabela}?select=id&limit=1`, {
      headers: { Prefer: "count=exact" },
    })
    const intervalo = r.cabecalhos.get("content-range") || ""
    const total = parseInt(intervalo.split("/")[1], 10)
    return Number.isNaN(total) ? 0 : total
  }

  async buscarTudo(tabela) {
    const linhas = []

    for (let deslocamento = 0; ; deslocamento += TAMANHO_PAGINA) {
      const r = await this.http(
        "GET",
        `/rest/v1/${tabela}?select=*&order=id.asc&limit=${TAMANHO_PAGINA}&offset=${deslocamento}`,
      )
      const pagina = Array.isArray(r.dados) ? r.dados : []
      linhas.push(...pagina)
      if (pagina.length < TAMANHO_PAGINA) break
    }

    return linhas
  }

  async upsert(tabela, linhas) {
    if (linhas.length === 0) return
    await this.http("POST", `/rest/v1/${tabela}?on_conflict=id`, {
      body: linhas,
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    })
  }

  async excluirPorIds(tabela, ids) {
    if (ids.length === 0) return
    await this.http("DELETE", `/rest/v1/${tabela}?id=in.(${ids.join(",")})`, {
      headers: { Prefer: "return=minimal" },
    })
  }

  async excluirTudo(tabela) {
    await this.http("DELETE", `/rest/v1/${tabela}?id=not.is.null`, { headers: { Prefer: "return=minimal" } })
  }

  async obterMeta() {
    const r = await this.http("GET", "/rest/v1/sync_meta?select=*&id=eq.1")
    return Array.isArray(r.dados) && r.dados.length > 0 ? r.dados[0] : null
  }

  async gravarMeta(meta) {
    await this.http("POST", "/rest/v1/sync_meta?on_conflict=id", {
      body: [{ ...meta, id: 1 }],
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    })
  }
}

module.exports = { SupabaseClient, SyncError, normalizarUrl }
