const fs = require("fs")
const path = require("path")
const { app, safeStorage } = require("electron")

const NOME_DO_ARQUIVO = "sync-config.json"

const PADRAO = {
  enabled: false,
  url: "",
  intervalSec: 60,
}

function caminhoDoArquivo() {
  return path.join(app.getPath("userData"), NOME_DO_ARQUIVO)
}

// A chave service_role é secreta: fica criptografada pelo sistema (DPAPI no Windows) quando possível
function criptografar(chave) {
  if (!chave) return {}
  if (safeStorage.isEncryptionAvailable()) {
    return { serviceKeyEnc: safeStorage.encryptString(chave).toString("base64") }
  }
  return { serviceKeyPlain: chave }
}

function descriptografar(bruto) {
  try {
    if (bruto.serviceKeyEnc) return safeStorage.decryptString(Buffer.from(bruto.serviceKeyEnc, "base64"))
    if (bruto.serviceKeyPlain) return bruto.serviceKeyPlain
  } catch (error) {
    console.error("❌ Could not decrypt sync key:", error.message)
  }
  return ""
}

// Retorna a configuração com a chave já descriptografada (uso interno do processo principal)
function carregar() {
  try {
    const arquivo = caminhoDoArquivo()
    if (!fs.existsSync(arquivo)) return { ...PADRAO, serviceKey: "" }

    const bruto = JSON.parse(fs.readFileSync(arquivo, "utf8"))
    return {
      enabled: Boolean(bruto.enabled),
      url: bruto.url || "",
      intervalSec: bruto.intervalSec || PADRAO.intervalSec,
      serviceKey: descriptografar(bruto),
    }
  } catch (error) {
    console.error("❌ Could not read sync config:", error)
    return { ...PADRAO, serviceKey: "" }
  }
}

function salvar({ enabled, url, intervalSec, serviceKey }) {
  const conteudo = { enabled, url, intervalSec, ...criptografar(serviceKey) }
  fs.writeFileSync(caminhoDoArquivo(), JSON.stringify(conteudo, null, 2), "utf8")
}

module.exports = { carregar, salvar, PADRAO }
