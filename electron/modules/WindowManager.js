const { BrowserWindow, dialog } = require("electron")
const path = require("path")

class WindowManager {
  constructor() {
    this.mainWindow = null
  }

  // Criar janela principal
  async createMainWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1200,
      minHeight: 700,
      icon: path.join(__dirname, "../icone.ico"),
      backgroundColor: "#6677a9",
      titleBarStyle: "default",
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        webSecurity: true,
        preload: path.join(__dirname, "../preload.js"),
      },
      show: false, // Não mostrar até estar pronto
    })

    // Maximizar a janela
    this.mainWindow.maximize()

    // Carregar a aplicação
    await this.loadApplication()

    // Configurar eventos da janela
    this.setupWindowEvents()

    // Mostrar janela quando estiver pronta
    this.mainWindow.once("ready-to-show", () => {
      this.mainWindow.show()
      console.log("✅ Main window ready and visible")

      // Foco na janela (macOS)
      if (process.platform === "darwin") {
        const { app } = require("electron")
        app.dock.show()
      }
    })

    return this.mainWindow
  }

  // Carregar aplicação
  async loadApplication() {
    const isDev = process.env.NODE_ENV === "development" || !require("electron").app.isPackaged

    if (isDev) {
      console.log("🔧 Development mode - loading from local server")
      await this.mainWindow.loadURL("http://localhost:5173")
    } else {
      console.log("🚀 Production mode - loading local files")
      await this.loadProductionFiles()
    }
  }

  // Carregar arquivos de produção
  async loadProductionFiles() {
    const fs = require("fs")
    const { app } = require("electron")

    const indexPath = path.join(__dirname, "../../renderer/dist/index.html")
    console.log("📁 Index.html path:", indexPath)

    if (fs.existsSync(indexPath)) {
      console.log("✅ Index.html found")
      await this.mainWindow.loadFile(indexPath)
      return
    }

    // Tentar caminhos alternativos
    const altPaths = [
      path.join(__dirname, "../renderer/dist/index.html"),
      path.join(__dirname, "../../dist/index.html"),
      path.join(process.resourcesPath, "renderer/dist/index.html"),
    ]

    for (const altPath of altPaths) {
      console.log("🔍 Trying alternative path:", altPath)
      if (fs.existsSync(altPath)) {
        console.log("✅ File found at:", altPath)
        await this.mainWindow.loadFile(altPath)
        return
      }
    }

    // Se nenhum arquivo foi encontrado
    console.error("❌ No index.html file found")
    dialog.showErrorBox(
      "Erro de Carregamento",
      "Não foi possível encontrar os arquivos da aplicação. Verifique se o build foi executado corretamente.",
    )
  }

  // Configurar eventos da janela
  setupWindowEvents() {
    // Log de erros detalhado
    this.mainWindow.webContents.on("did-fail-load", (event, errorCode, errorDescription, validatedURL) => {
      console.error("❌ Failed to load:", {
        errorCode,
        errorDescription,
        validatedURL,
      })

      dialog.showErrorBox(
        "Erro de Carregamento",
        `Falha ao carregar a aplicação:\n\nCódigo: ${errorCode}\nDescrição: ${errorDescription}\nURL: ${validatedURL}`,
      )
    })

    // Crash do renderer
    this.mainWindow.webContents.on("crashed", () => {
      console.error("❌ Renderer process crashed")
      dialog.showErrorBox("Erro Crítico", "O processo de renderização falhou. A aplicação será reiniciada.")

      // Tentar recriar a janela
      setTimeout(() => {
        if (this.mainWindow) {
          this.mainWindow.destroy()
        }
        this.createMainWindow()
      }, 1000)
    })

    // Log de console do renderer
    this.mainWindow.webContents.on("console-message", (event, level, message, line, sourceId) => {
      console.log(`[Renderer ${level}]:`, message)
    })

    // Evento de fechar janela
    this.mainWindow.on("closed", () => {
      this.mainWindow = null
    })

    // Evento de foco na janela
    this.mainWindow.on("focus", () => {
      // Re-registrar atalhos quando a janela ganha foco
      const application = require("../main")
      if (application.shortcutManager) {
        application.shortcutManager.registerGlobalShortcuts()
      }
    })
  }

  // Navegar para uma página específica
  navigateToPage(page) {
    if (!this.mainWindow) return

    this.mainWindow.webContents.send("navigate-to-page", page)

    // Atualizar título da janela
    const titles = {
      dashboard: "SISTEMA ADELPLAST - Dashboard",
      clientes: "SISTEMA ADELPLAST - Clientes",
      produtos: "SISTEMA ADELPLAST - Produtos",
      vendas: "SISTEMA ADELPLAST - Vendas",
    }

    this.mainWindow.setTitle(titles[page] || "SISTEMA ADELPLAST")
  }

  // Obter janela principal
  getMainWindow() {
    return this.mainWindow
  }

  // Recarregar janela
  reload() {
    if (this.mainWindow) {
      this.mainWindow.reload()
    }
  }

  // Mostrar DevTools
  toggleDevTools() {
    if (this.mainWindow) {
      this.mainWindow.webContents.toggleDevTools()
    }
  }

  // Verificar se a janela existe
  isWindowOpen() {
    return this.mainWindow && !this.mainWindow.isDestroyed()
  }
}

module.exports = WindowManager
