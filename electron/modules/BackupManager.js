const { dialog, shell, BrowserWindow, ipcMain } = require("electron")
const database = require("../database/database")

class BackupManager {
  constructor() {
    // Configurar handlers específicos do backup
    this.setupBackupIPC()
  }

  // Configurar IPC específico para backup
  setupBackupIPC() {
    ipcMain.once("input-result", (event, result) => {
      this.inputResult = result
    })
  }

  // Mostrar diálogo de restaurar backup
  async showRestoreDialog(mainWindow) {
    try {
      const backups = await database.listBackups()

      if (backups.length === 0) {
        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Nenhum Backup Disponível",
          message: "Não há backups disponíveis para restaurar.",
          detail: "Crie um backup primeiro usando a opção 'Criar Backup' no menu Arquivo.",
          buttons: ["OK"],
        })
        return
      }

      // Criar lista de opções para o usuário
      const backupOptions = backups.map((backup, index) => {
        const date = new Date(backup.date).toLocaleString("pt-BR")
        const size = (backup.size / 1024).toFixed(2)
        return `${index + 1}. ${backup.name}\n   📅 ${date} | 💾 ${size} KB`
      })

      const backupList = backupOptions.join("\n\n")

      const result = await dialog.showMessageBox(mainWindow, {
        type: "question",
        title: "Restaurar Backup",
        message: "Selecione um backup para restaurar:",
        detail: `⚠️ ATENÇÃO: Esta ação irá substituir todos os dados atuais!\n\nBackups disponíveis:\n\n${backupList}\n\nDigite o número do backup que deseja restaurar:`,
        buttons: ["Cancelar", "Continuar"],
        defaultId: 1,
        cancelId: 0,
      })

      if (result.response === 0) {
        return // Usuário cancelou
      }

      // Solicitar número do backup
      const selectedIndex = await this.getBackupSelection(mainWindow, backups.length)
      if (selectedIndex === null) return

      // Validar índice
      if (selectedIndex < 0 || selectedIndex >= backups.length) {
        dialog.showErrorBox("Número Inválido", "Por favor, selecione um número válido da lista.")
        return
      }

      const selectedBackup = backups[selectedIndex]

      // Confirmação final
      const confirmResult = await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "Confirmar Restauração",
        message: "⚠️ CONFIRMAÇÃO FINAL",
        detail: `Você está prestes a restaurar o backup:\n\n📁 ${selectedBackup.name}\n📅 ${new Date(
          selectedBackup.date,
        ).toLocaleString("pt-BR")}\n💾 ${(selectedBackup.size / 1024).toFixed(
          2,
        )} KB\n\n🚨 TODOS OS DADOS ATUAIS SERÃO PERDIDOS!\n\nEsta ação não pode ser desfeita. Tem certeza?`,
        buttons: ["❌ Cancelar", "✅ Sim, Restaurar"],
        defaultId: 0,
        cancelId: 0,
      })

      if (confirmResult.response === 0) {
        return // Usuário cancelou
      }

      // Executar restauração
      console.log(`🔄 Iniciando restauração do backup: ${selectedBackup.name}`)

      const restoreResult = await database.restoreBackup(selectedBackup.name)

      if (restoreResult.success) {
        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "✅ Backup Restaurado",
          message: "Backup restaurado com sucesso!",
          detail: `O banco de dados foi restaurado a partir do backup:\n\n📁 ${
            selectedBackup.name
          }\n📅 ${new Date(selectedBackup.date).toLocaleString("pt-BR")}\n\nA aplicação será recarregada.`,
          buttons: ["OK"],
        })

        // Recarregar a aplicação
        setTimeout(() => {
          mainWindow.reload()
        }, 1000)
      } else {
        dialog.showErrorBox("❌ Erro na Restauração", `Falha ao restaurar backup:\n\n${restoreResult.error}`)
      }
    } catch (error) {
      console.error("❌ Erro no diálogo de restauração:", error)
      dialog.showErrorBox("Erro", `Erro ao listar backups: ${error.message}`)
    }
  }

  // Obter seleção do backup
  async getBackupSelection(mainWindow, maxNumber) {
    const { response: inputResponse } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Número do Backup",
      message: "Digite o número do backup:",
      detail: "Digite apenas o número (1, 2, 3, etc.)",
      buttons: ["Cancelar", "1", "2", "3", "4", "5", "Outro"],
      defaultId: 1,
      cancelId: 0,
    })

    if (inputResponse === 0) {
      return null // Usuário cancelou
    }

    if (inputResponse === 6) {
      // "Outro" - mostrar input personalizado
      const customInput = await this.showCustomNumberInput(mainWindow, maxNumber)
      if (customInput === null) return null
      return customInput - 1
    } else {
      return inputResponse - 1
    }
  }

  // Mostrar input customizado para número
  async showCustomNumberInput(parentWindow, maxNumber) {
    return new Promise((resolve) => {
      const inputWindow = new BrowserWindow({
        width: 400,
        height: 200,
        parent: parentWindow,
        modal: true,
        show: false,
        resizable: false,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
        },
      })

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              padding: 20px; 
              background: #f5f5f5;
              margin: 0;
            }
            .container {
              background: white;
              padding: 20px;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            h3 { margin-top: 0; color: #333; }
            input { 
              width: 100%; 
              padding: 10px; 
              font-size: 16px; 
              border: 2px solid #ddd;
              border-radius: 4px;
              margin: 10px 0;
            }
            .buttons { 
              text-align: right; 
              margin-top: 20px;
            }
            button { 
              padding: 8px 16px; 
              margin-left: 10px; 
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-size: 14px;
            }
            .cancel { background: #ccc; }
            .ok { background: #007acc; color: white; }
          </style>
        </head>
        <body>
          <div class="container">
            <h3>Digite o número do backup</h3>
            <p>Número (1 a ${maxNumber}):</p>
            <input type="number" id="numberInput" min="1" max="${maxNumber}" placeholder="Ex: 1" autofocus>
            <div class="buttons">
              <button class="cancel" onclick="cancel()">Cancelar</button>
              <button class="ok" onclick="confirm()">OK</button>
            </div>
          </div>
          
          <script>
            const { ipcRenderer } = require('electron');
            
            function cancel() {
              ipcRenderer.send('input-result', null);
            }
            
            function confirm() {
              const value = parseInt(document.getElementById('numberInput').value);
              if (value >= 1 && value <= ${maxNumber}) {
                ipcRenderer.send('input-result', value);
              } else {
                alert('Por favor, digite um número entre 1 e ${maxNumber}');
              }
            }
            
            document.getElementById('numberInput').addEventListener('keypress', function(e) {
              if (e.key === 'Enter') {
                confirm();
              }
            });
          </script>
        </body>
        </html>
      `

      inputWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html))

      inputWindow.once("ready-to-show", () => {
        inputWindow.show()
      })

      // Aguardar resultado
      const resultHandler = (event, result) => {
        inputWindow.close()
        resolve(result)
      }

      ipcMain.once("input-result", resultHandler)

      inputWindow.on("closed", () => {
        ipcMain.removeListener("input-result", resultHandler)
        resolve(null)
      })
    })
  }

  // Mostrar gerenciador de backups
  async showManagerDialog(mainWindow) {
    try {
      const backups = await database.listBackups()

      if (backups.length === 0) {
        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Nenhum Backup",
          message: "Não há backups disponíveis.",
          detail: "Crie um backup primeiro usando a opção 'Criar Backup' no menu Arquivo.",
          buttons: ["OK"],
        })
        return
      }

      const backupList = backups
        .map((backup, index) => {
          const date = new Date(backup.date).toLocaleString("pt-BR")
          const size = (backup.size / 1024).toFixed(2)
          return `${index + 1}. ${backup.name}\n   📅 ${date} | 💾 ${size} KB`
        })
        .join("\n\n")

      const result = await dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Gerenciador de Backups",
        message: `📦 Backups Disponíveis (${backups.length})`,
        detail: `${backupList}\n\nO que deseja fazer?`,
        buttons: ["Fechar", "🔄 Restaurar Backup", "📁 Abrir Pasta de Backups", "🗑️ Limpar Backups Antigos"],
        defaultId: 0,
      })

      switch (result.response) {
        case 1: // Restaurar
          await this.showRestoreDialog(mainWindow)
          break
        case 2: // Abrir pasta
          shell.openPath(database.backupDir)
          break
        case 3: // Limpar antigos
          await this.cleanOldBackupsDialog(mainWindow)
          break
      }
    } catch (error) {
      console.error("❌ Erro no gerenciador de backups:", error)
      dialog.showErrorBox("Erro", `Erro ao listar backups: ${error.message}`)
    }
  }

  // Limpar backups antigos
  async cleanOldBackupsDialog(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Limpar Backups Antigos",
      message: "Deseja remover backups antigos?",
      detail:
        "Esta ação irá manter apenas os 10 backups mais recentes e remover os demais.\n\nEsta ação não pode ser desfeita.",
      buttons: ["Cancelar", "Sim, Limpar"],
      defaultId: 0,
      cancelId: 0,
    })

    if (result.response === 1) {
      try {
        await database.cleanOldBackups(10) // Manter apenas 10
        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Limpeza Concluída",
          message: "Backups antigos removidos com sucesso!",
          detail: "Os 10 backups mais recentes foram mantidos.",
          buttons: ["OK"],
        })
      } catch (error) {
        dialog.showErrorBox("Erro na Limpeza", `Erro ao limpar backups: ${error.message}`)
      }
    }
  }
}

module.exports = BackupManager
