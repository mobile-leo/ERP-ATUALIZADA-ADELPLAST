const { app, BrowserWindow, Menu, globalShortcut, ipcMain, dialog, shell } = require("electron")
const path = require("path")
const database = require("./database/database")
const { Cliente, Produto } = require("./database/models")

// Importar módulos organizados
const WindowManager = require("./modules/WindowManager")
const MenuManager = require("./modules/MenuManager")
const ShortcutManager = require("./modules/ShortcutManager")
const IPCManager = require("./modules/IPCManager")
const BackupManager = require("./modules/BackupManager")
const SyncManager = require("./modules/SyncManager")

const TEMPO_MAXIMO_DE_FECHAMENTO_MS = 15000

class Application {
  constructor() {
    this.windowManager = null
    this.menuManager = null
    this.shortcutManager = null
    this.ipcManager = null
    this.backupManager = null
    this.syncManager = new SyncManager()
    this.currentPage = "dashboard"
    this.isQuitting = false
  }

  // Inicializar aplicação
  async initialize() {
    try {
      console.log("🚀 Starting application initialization...")

      // Inicializar banco de dados
      await database.initialize()
      console.log("✅ Database initialized")

      // Sincronização com a nuvem: reconcilia ANTES de a janela carregar os dados
      // (se o banco estiver vazio e houver dados na nuvem, eles são restaurados aqui)
      database.aposRestauracao = () => this.syncManager.aposRestauracaoLocal()
      await this.syncManager.initialize({ getMainWindow: () => this.getMainWindow() })
      console.log("✅ Cloud sync initialized")

      // Inicializar gerenciadores
      this.windowManager = new WindowManager()
      this.menuManager = new MenuManager(this)
      this.shortcutManager = new ShortcutManager(this)
      this.ipcManager = new IPCManager(this)
      this.backupManager = new BackupManager()

      // Criar janela principal
      await this.windowManager.createMainWindow()
      console.log("✅ Main window created")
      this.syncManager.aoJanelaPronta()

      // Configurar menu
      this.menuManager.createApplicationMenu()
      console.log("✅ Application menu configured")

      // Registrar atalhos
      this.shortcutManager.registerGlobalShortcuts()
      console.log("✅ Global shortcuts registered")

      // Configurar IPC
      this.ipcManager.setupIPC()
      console.log("✅ IPC communication configured")

      // Configurar eventos da aplicação
      this.setupAppEvents()
      console.log("✅ Application events configured")

      console.log("🎉 Application initialized successfully!")
    } catch (error) {
      console.error("❌ Application initialization failed:", error)
      this.handleInitializationError(error)
    }
  }

  // Configurar eventos da aplicação
  setupAppEvents() {
    // Evento de ativação (macOS)
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.initialize()
      }
    })

    // Evento de fechar todas as janelas
    app.on("window-all-closed", () => {
      if (process.platform !== "darwin") {
        app.quit()
      }
    })

    // Evento antes de sair: envia o que falta para a nuvem e fecha o banco, depois sai de verdade
    app.on("before-quit", (event) => {
      if (this.isQuitting) return

      event.preventDefault()
      this.isQuitting = true

      // O fechamento nunca pode travar o sistema: após o prazo, sai de qualquer forma
      const prazo = new Promise((resolve) => setTimeout(resolve, TEMPO_MAXIMO_DE_FECHAMENTO_MS))
      Promise.race([this.cleanup(), prazo]).finally(() => app.quit())
    })

    // Configurações de segurança
    app.on("certificate-error", (event, webContents, url, error, certificate, callback) => {
      if (url.startsWith("http://localhost:")) {
        // Permitir certificados locais em desenvolvimento
        event.preventDefault()
        callback(true)
      } else {
        callback(false)
      }
    })
  }

  // Navegar para uma página específica
  navigateToPage(page) {
    this.currentPage = page
    this.windowManager.navigateToPage(page)
  }

  // Obter página atual
  getCurrentPage() {
    return this.currentPage
  }

  // Definir página atual
  setCurrentPage(page) {
    this.currentPage = page
  }

  // Obter janela principal (pode ser nula durante a inicialização)
  getMainWindow() {
    return this.windowManager ? this.windowManager.getMainWindow() : null
  }

  // Obter gerenciador de sincronização
  getSyncManager() {
    return this.syncManager
  }

  // Obter gerenciador de backup
  getBackupManager() {
    return this.backupManager
  }

  // Lidar com erro de inicialização
  handleInitializationError(error) {
    const { dialog } = require("electron")

    dialog.showErrorBox(
      "Erro de Inicialização",
      `Falha ao inicializar o aplicativo:\n\n${error.message}\n\nO aplicativo será fechado.`,
    )

    app.quit()
  }

  // Limpeza antes de sair
  async cleanup() {
    console.log("🧹 Starting application cleanup...")

    try {
      // Último envio para a nuvem (com limite de tempo para não travar o fechamento)
      await this.syncManager.finalizar()
      console.log("✅ Cloud sync finalized")

      // Desregistrar atalhos
      if (this.shortcutManager) {
        this.shortcutManager.unregisterAll()
        console.log("✅ Shortcuts unregistered")
      }

      // Fechar banco de dados
      await database.close()
      console.log("✅ Database closed")

      console.log("🎯 Application cleanup completed")
    } catch (error) {
      console.error("❌ Error during cleanup:", error)
    }
  }
}

// Instância global da aplicação
const application = new Application()

// Só pode haver UMA janela do sistema por computador: duas instâncias gravando no mesmo arquivo
// de banco de dados podem causar erros de gravação e perda de dados.
const instanciaUnica = app.requestSingleInstanceLock()

if (!instanciaUnica) {
  app.quit()
} else {
  app.on("second-instance", () => {
    const janela = application.getMainWindow()
    if (janela && !janela.isDestroyed()) {
      if (janela.isMinimized()) janela.restore()
      janela.focus()
    }
  })

  // Inicializar quando o Electron estiver pronto
  app.whenReady().then(() => {
    application.initialize()
  })
}

// Exportar para uso em outros módulos se necessário
module.exports = application
