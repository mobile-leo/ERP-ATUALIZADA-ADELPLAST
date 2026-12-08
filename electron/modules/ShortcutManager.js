const { globalShortcut } = require("electron")

class ShortcutManager {
  constructor(application) {
    this.app = application
    this.registeredShortcuts = new Set()
  }

  // Registrar atalhos globais
  registerGlobalShortcuts() {
    // Limpar atalhos existentes
    this.unregisterAll()

    const shortcuts = [
      // Atalhos de navegação
      {
        accelerator: "CommandOrControl+1",
        action: () => this.app.navigateToPage("dashboard"),
        description: "Navegar para Dashboard",
      },
      {
        accelerator: "CommandOrControl+2",
        action: () => this.app.navigateToPage("clientes"),
        description: "Navegar para Clientes",
      },
      {
        accelerator: "CommandOrControl+3",
        action: () => this.app.navigateToPage("produtos"),
        description: "Navegar para Produtos",
      },
      {
        accelerator: "CommandOrControl+4",
        action: () => this.app.navigateToPage("vendas"),
        description: "Navegar para Vendas",
      },

      // Atalhos de ação
      {
        accelerator: "CommandOrControl+B",
        action: async () => {
          const database = require("../database/database")
          await database.createBackup("manual")
        },
        description: "Criar Backup",
      },
      {
        accelerator: "CommandOrControl+Shift+R",
        action: async () => {
          await this.app.getBackupManager().showRestoreDialog(this.app.getMainWindow())
        },
        description: "Restaurar Backup",
      },

      // Atalhos de desenvolvimento (apenas em dev)
      ...(this.isDevelopment() ? this.getDevelopmentShortcuts() : []),
    ]

    // Registrar cada atalho
    shortcuts.forEach((shortcut) => {
      try {
        const success = globalShortcut.register(shortcut.accelerator, shortcut.action)
        if (success) {
          this.registeredShortcuts.add(shortcut.accelerator)
          console.log(`✅ Shortcut registered: ${shortcut.accelerator} - ${shortcut.description}`)
        } else {
          console.warn(`⚠️ Failed to register shortcut: ${shortcut.accelerator}`)
        }
      } catch (error) {
        console.error(`❌ Error registering shortcut ${shortcut.accelerator}:`, error)
      }
    })

    console.log(`🎯 Registered ${this.registeredShortcuts.size} global shortcuts`)
  }

  // Atalhos específicos para desenvolvimento
  getDevelopmentShortcuts() {
    return [
      {
        accelerator: "CommandOrControl+Shift+I",
        action: () => {
          const mainWindow = this.app.getMainWindow()
          if (mainWindow) {
            mainWindow.webContents.toggleDevTools()
          }
        },
        description: "Toggle DevTools",
      },
      {
        accelerator: "CommandOrControl+Shift+R",
        action: () => {
          const mainWindow = this.app.getMainWindow()
          if (mainWindow) {
            mainWindow.reload()
          }
        },
        description: "Force Reload",
      },
    ]
  }

  // Desregistrar todos os atalhos
  unregisterAll() {
    try {
      globalShortcut.unregisterAll()
      this.registeredShortcuts.clear()
      console.log("🧹 All global shortcuts unregistered")
    } catch (error) {
      console.error("❌ Error unregistering shortcuts:", error)
    }
  }

  // Desregistrar atalho específico
  unregister(accelerator) {
    try {
      globalShortcut.unregister(accelerator)
      this.registeredShortcuts.delete(accelerator)
      console.log(`🗑️ Shortcut unregistered: ${accelerator}`)
    } catch (error) {
      console.error(`❌ Error unregistering shortcut ${accelerator}:`, error)
    }
  }

  // Verificar se está em modo desenvolvimento
  isDevelopment() {
    return process.env.NODE_ENV === "development" || !require("electron").app.isPackaged
  }

  // Obter lista de atalhos registrados
  getRegisteredShortcuts() {
    return Array.from(this.registeredShortcuts)
  }

  // Verificar se um atalho está registrado
  isRegistered(accelerator) {
    return globalShortcut.isRegistered(accelerator)
  }

  // Re-registrar atalhos (útil quando a janela ganha foco)
  reregister() {
    console.log("🔄 Re-registering global shortcuts...")
    this.registerGlobalShortcuts()
  }
}

module.exports = ShortcutManager
