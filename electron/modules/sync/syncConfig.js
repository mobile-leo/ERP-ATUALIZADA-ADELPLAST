const fs = require("fs")
const path = require("path")
const { app, safeStorage } = require("electron")

const NOME_DO_ARQUIVO = "sync-config.json"

const PADRAO = {
  enabled: false,
  url: "",
  anonKey: "",
  email: "",
  intervalSec: 60,
}

function caminhoDoArquivo() {
  return path.join(app.getPath("userData"), NOME_DO_ARQUIVO)
}

function criptografar(senha) {
  if (!senha) return {}
  if (safeStorage.isEncryptionAvailable()) {
    return { passwordEnc: safeStorage.encryptString(senha).toString("base64") }
  }
  return { passwordPlain: senha }
}

function descriptografar(bruto) {
  try {
    if (bruto.passwordEnc) return safeStorage.decryptString(Buffer.from(bruto.passwordEnc, "base64"))
    if (bruto.passwordPlain) return bruto.passwordPlain
  } catch (error) {
    console.error("❌ Could not decrypt sync password:", error.message)
  }
  return ""
}

// Retorna a configuração com a senha já descriptografada (uso interno do processo principal)
function carregar() {
  try {
    const arquivo = caminhoDoArquivo()
    if (!fs.existsSync(arquivo)) return { ...PADRAO, password: "" }

    const bruto = JSON.parse(fs.readFileSync(arquivo, "utf8"))
    return { ...PADRAO, ...bruto, password: descriptografar(bruto) }
  } catch (error) {
    console.error("❌ Could not read sync config:", error)
    return { ...PADRAO, password: "" }
  }
}

function salvar(config) {
  const { password, passwordEnc, passwordPlain, ...resto } = config
  const conteudo = { ...PADRAO, ...resto, ...criptografar(password) }
  fs.writeFileSync(caminhoDoArquivo(), JSON.stringify(conteudo, null, 2), "utf8")
}

module.exports = { carregar, salvar, PADRAO }
