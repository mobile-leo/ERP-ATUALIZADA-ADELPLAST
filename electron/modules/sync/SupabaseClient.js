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

function lerSubDoJwt(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"))
    return payload.sub || null
  } catch {
    return null
  }
}

// Cliente mínimo para Auth (e-mail/senha) e PostgREST do Supabase, usando apenas fetch.
class SupabaseClient {
  constructor({ url, anonKey, email, password }) {
    this.url = normalizarUrl(url)
    this.anonKey = String(anonKey || "").trim()
    this.email = String(email || "").trim()
    this.password = password || ""
    this.sessao = null
    this.promessaSessao = null

    if (!this.anonKey) throw new SyncError("config", "Informe a chave anon (pública) do projeto.")
    if (!this.email || !this.password) throw new SyncError("config", "Informe o e-mail e a senha do usuário da nuvem.")
  }

  async http(metodo, caminho, { body, headers = {}, auth = true, jaRenovou = false } = {}) {
    const cabecalhos = { apikey: this.anonKey, ...headers }

    if (auth) {
      await this.garantirSessao()
      cabecalhos.Authorization = `Bearer ${this.sessao.accessToken}`
    }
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

    if (resposta.status === 401 && auth && !jaRenovou) {
      this.sessao = null
      return this.http(metodo, caminho, { body, headers, auth, jaRenovou: true })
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

  async obterSessao(tipoDeConcessao, corpo) {
    let resposta
    try {
      resposta = await this.http("POST", `/auth/v1/token?grant_type=${tipoDeConcessao}`, { body: corpo, auth: false })
    } catch (error) {
      if (error.tipo === "http" && [400, 401, 422].includes(error.status)) {
        throw new SyncError(
          "auth",
          tipoDeConcessao === "password"
            ? "E-mail ou senha incorretos (ou chave anon inválida)."
            : "Sessão expirada.",
          { status: error.status },
        )
      }
      throw error
    }

    const d = resposta.dados
    this.sessao = {
      accessToken: d.access_token,
      refreshToken: d.refresh_token,
      expiraEm: Date.now() + (d.expires_in || 3600) * 1000,
      userId: (d.user && d.user.id) || lerSubDoJwt(d.access_token),
    }
  }

  async renovarOuEntrar() {
    if (this.sessao && this.sessao.refreshToken) {
      try {
        await this.obterSessao("refresh_token", { refresh_token: this.sessao.refreshToken })
        return
      } catch (error) {
        if (error.tipo === "network") throw error
      }
    }
    await this.obterSessao("password", { email: this.email, password: this.password })
  }

  async garantirSessao() {
    if (this.sessao && this.sessao.expiraEm - 60000 > Date.now()) return

    if (!this.promessaSessao) {
      this.promessaSessao = this.renovarOuEntrar().finally(() => {
        this.promessaSessao = null
      })
    }
    await this.promessaSessao
  }

  async obterUserId() {
    await this.garantirSessao()
    if (!this.sessao.userId) throw new SyncError("auth", "Não foi possível identificar o usuário logado.")
    return this.sessao.userId
  }

  // Lê o total de linhas do usuário em uma tabela
  async contar(tabela) {
    const userId = await this.obterUserId()
    const r = await this.http("GET", `/rest/v1/${tabela}?select=id&user_id=eq.${userId}&limit=1`, {
      headers: { Prefer: "count=exact" },
    })
    const intervalo = r.cabecalhos.get("content-range") || ""
    const total = parseInt(intervalo.split("/")[1], 10)
    return Number.isNaN(total) ? 0 : total
  }

  async buscarTudo(tabela) {
    const userId = await this.obterUserId()
    const linhas = []

    for (let deslocamento = 0; ; deslocamento += TAMANHO_PAGINA) {
      const r = await this.http(
        "GET",
        `/rest/v1/${tabela}?select=*&user_id=eq.${userId}&order=id.asc&limit=${TAMANHO_PAGINA}&offset=${deslocamento}`,
      )
      const pagina = Array.isArray(r.dados) ? r.dados : []
      linhas.push(...pagina)
      if (pagina.length < TAMANHO_PAGINA) break
    }

    return linhas
  }

  async upsert(tabela, linhas) {
    if (linhas.length === 0) return
    await this.http("POST", `/rest/v1/${tabela}?on_conflict=user_id,id`, {
      body: linhas,
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    })
  }

  async excluirPorIds(tabela, ids) {
    if (ids.length === 0) return
    const userId = await this.obterUserId()
    await this.http("DELETE", `/rest/v1/${tabela}?user_id=eq.${userId}&id=in.(${ids.join(",")})`, {
      headers: { Prefer: "return=minimal" },
    })
  }

  async excluirTudo(tabela) {
    const userId = await this.obterUserId()
    await this.http("DELETE", `/rest/v1/${tabela}?user_id=eq.${userId}`, { headers: { Prefer: "return=minimal" } })
  }

  async obterMeta() {
    const userId = await this.obterUserId()
    const r = await this.http("GET", `/rest/v1/sync_meta?select=*&user_id=eq.${userId}`)
    return Array.isArray(r.dados) && r.dados.length > 0 ? r.dados[0] : null
  }

  async gravarMeta(meta) {
    const userId = await this.obterUserId()
    await this.http("POST", "/rest/v1/sync_meta?on_conflict=user_id", {
      body: [{ ...meta, user_id: userId }],
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    })
  }
}

module.exports = { SupabaseClient, SyncError, normalizarUrl }
