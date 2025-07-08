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

class Application {
  constructor() {
    this.windowManager = null
    this.menuManager = null
    this.shortcutManager = null
    this.ipcManager = null
    this.backupManager = null
    this.currentPage = "dashboard"
  }

  // Inicializar aplicação
  async initialize() {
    try {
      console.log("🚀 Starting application initialization...")

      // Inicializar banco de dados
      await database.initialize()
      console.log("✅ Database initialized")

      // Inicializar gerenciadores
      this.windowManager = new WindowManager()
      this.menuManager = new MenuManager(this)
      this.shortcutManager = new ShortcutManager(this)
      this.ipcManager = new IPCManager(this)
      this.backupManager = new BackupManager()

      // Criar janela principal
      await this.windowManager.createMainWindow()
      console.log("✅ Main window created")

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
    app.on("window-all-closed", async () => {
      await this.cleanup()
      if (process.platform !== "darwin") {
        app.quit()
      }
    })

    // Evento antes de sair
    app.on("before-quit", async () => {
      await this.cleanup()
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

  // Obter janela principal
  getMainWindow() {
    return this.windowManager.getMainWindow()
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

// Inicializar quando o Electron estiver pronto
app.whenReady().then(() => {
  application.initialize()
})

// Exportar para uso em outros módulos se necessário
module.exports = application
