const { Menu, dialog, BrowserWindow, ipcMain } = require("electron")

class MenuManager {
  constructor(application) {
    this.app = application
  }

  // Criar menu da aplicação
  createApplicationMenu() {
    const template = [
      this.createFileMenu(),
      this.createEditMenu(),
      this.createNavigationMenu(),
      this.createDatabaseMenu(),
      this.createViewMenu(),
      this.createHelpMenu(),
    ]

    // Ajustes específicos para macOS
    if (process.platform === "darwin") {
      template.unshift(this.createMacOSMenu())
    }

    const menu = Menu.buildFromTemplate(template)
    Menu.setApplicationMenu(menu)
  }

  // Menu Arquivo
  createFileMenu() {
    return {
      label: "Arquivo",
      submenu: [
        {
          label: "Novo Cliente",
          accelerator: "CmdOrCtrl+N",
          click: () => {
            this.app.navigateToPage("clientes")
            this.app.getMainWindow().webContents.send("menu-action", "novo-cliente")
          },
        },
        {
          label: "Novo Produto",
          accelerator: "CmdOrCtrl+Shift+N",
          click: () => {
            this.app.navigateToPage("produtos")
            this.app.getMainWindow().webContents.send("menu-action", "novo-produto")
          },
        },
        { type: "separator" },
        {
          label: "👥 Cadastrar Vendedores/Produção",
          click: async () => {
            await this.showFuncionariosDialog()
          },
        },
        { type: "separator" },
        {
          label: "Criar Backup",
          accelerator: "CmdOrCtrl+B",
          click: async () => {
            await this.handleCreateBackup()
          },
        },
        {
          label: "Restaurar Backup",
          accelerator: "CmdOrCtrl+R",
          click: async () => {
            await this.app.getBackupManager().showRestoreDialog(this.app.getMainWindow())
          },
        },
        {
          label: "Exportar Dados",
          accelerator: "CmdOrCtrl+E",
          click: async () => {
            await this.handleExportData()
          },
        },
        { type: "separator" },
        {
          label: "Sair",
          accelerator: process.platform === "darwin" ? "Cmd+Q" : "Ctrl+Q",
          role: "quit",
        },
      ],
    }
  }

  // Menu Editar
  createEditMenu() {
    return {
      label: "Editar",
      submenu: [
        { role: "undo", label: "Desfazer" },
        { role: "redo", label: "Refazer" },
        { type: "separator" },
        { role: "cut", label: "Recortar" },
        { role: "copy", label: "Copiar" },
        { role: "paste", label: "Colar" },
        { role: "selectAll", label: "Selecionar Tudo" },
      ],
    }
  }

  // Menu Navegação
  createNavigationMenu() {
    return {
      label: "Navegação",
      submenu: [
        {
          label: "📊 Dashboard",
          accelerator: "CmdOrCtrl+1",
          click: () => this.app.navigateToPage("dashboard"),
        },
        {
          label: "👥 Clientes",
          accelerator: "CmdOrCtrl+2",
          click: () => this.app.navigateToPage("clientes"),
        },
        {
          label: "📦 Produtos",
          accelerator: "CmdOrCtrl+3",
          click: () => this.app.navigateToPage("produtos"),
        },
        {
          label: "🛒 Vendas",
          accelerator: "CmdOrCtrl+4",
          click: () => this.app.navigateToPage("vendas"),
        },
      ],
    }
  }

  // Menu Banco de Dados
  createDatabaseMenu() {
    return {
      label: "Banco de Dados",
      submenu: [
        {
          label: "Estatísticas",
          click: async () => {
            await this.showDatabaseStats()
          },
        },
        {
          label: "Verificar Integridade",
          click: async () => {
            await this.checkDatabaseIntegrity()
          },
        },
        { type: "separator" },
        {
          label: "⚙️ Configurar Backup Automático",
          click: async () => {
            await this.showBackupConfig()
          },
        },
        {
          label: "Gerenciar Backups",
          click: async () => {
            await this.app.getBackupManager().showManagerDialog(this.app.getMainWindow())
          },
        },
      ],
    }
  }

  // Menu Exibir
  createViewMenu() {
    return {
      label: "Exibir",
      submenu: [
        {
          role: "reload",
          label: "Recarregar",
          accelerator: "CmdOrCtrl+R",
        },
        {
          role: "forceReload",
          label: "Recarregar (Forçado)",
          accelerator: "CmdOrCtrl+Shift+R",
        },
        {
          role: "toggleDevTools",
          label: "Ferramentas do Desenvolvedor",
          accelerator: "F12",
        },
        { type: "separator" },
        {
          role: "resetZoom",
          label: "Zoom Normal",
          accelerator: "CmdOrCtrl+0",
        },
        {
          role: "zoomIn",
          label: "Aumentar Zoom",
          accelerator: "CmdOrCtrl+Plus",
        },
        {
          role: "zoomOut",
          label: "Diminuir Zoom",
          accelerator: "CmdOrCtrl+-",
        },
        { type: "separator" },
        {
          role: "togglefullscreen",
          label: "Tela Cheia",
          accelerator: "F11",
        },
      ],
    }
  }

  // Menu Ajuda
  createHelpMenu() {
    return {
      label: "Ajuda",
      submenu: [
        {
          label: "Atalhos de Teclado",
          accelerator: "CmdOrCtrl+?",
          click: () => {
            this.showKeyboardShortcuts()
          },
        },
        {
          label: "Sobre o SISTEMA ADELPLAST",
          click: () => {
            this.showAboutDialog()
          },
        },
        {
          label: "Ajuda e Suporte",
          click: () => {
            this.showSupportDialog()
          },
        },
      ],
    }
  }

  // Menu macOS
  createMacOSMenu() {
    const { app } = require("electron")
    return {
      label: app.getName(),
      submenu: [
        { role: "about", label: "Sobre o " + app.getName() },
        { type: "separator" },
        { role: "services", label: "Serviços" },
        { type: "separator" },
        { role: "hide", label: "Ocultar " + app.getName() },
        { role: "hideOthers", label: "Ocultar Outros" },
        { role: "unhide", label: "Mostrar Todos" },
        { type: "separator" },
        { role: "quit", label: "Sair do " + app.getName() },
      ],
    }
  }

  // Handlers dos menus

  async handleCreateBackup() {
    const database = require("../database/database")
    const result = await database.createBackup("manual")

    if (result.success) {
      dialog.showMessageBox(this.app.getMainWindow(), {
        type: "info",
        title: "Backup Criado",
        message: "Backup criado com sucesso!",
        detail: `Arquivo: ${result.file}\nTamanho: ${(result.size / 1024).toFixed(2)} KB`,
      })
    } else {
      dialog.showErrorBox("Erro no Backup", result.error)
    }
  }

  async handleExportData() {
    const result = await dialog.showSaveDialog(this.app.getMainWindow(), {
      title: "Exportar Dados",
      defaultPath: "dados-erp.json",
      filters: [
        { name: "JSON Files", extensions: ["json"] },
        { name: "All Files", extensions: ["*"] },
      ],
    })

    if (!result.canceled) {
      this.app.getMainWindow().webContents.send("menu-action", "exportar-dados", result.filePath)
    }
  }

  async showDatabaseStats() {
    const database = require("../database/database")
    const stats = await database.getStats()

    dialog.showMessageBox(this.app.getMainWindow(), {
      type: "info",
      title: "Estatísticas do Banco",
      message: "Informações do Sistema",
      detail: `Clientes: ${stats.clientes || 0}
Produtos: ${stats.produtos || 0}
Vendas: ${stats.vendas || 0}
Funcionários: ${stats.funcionarios || 0}
Tamanho do Banco: ${((stats.databaseSize || 0) / 1024).toFixed(2)} KB
Último Backup: ${stats.lastBackup ? new Date(stats.lastBackup.data_backup).toLocaleString("pt-BR") : "Nunca"}`,
    })
  }

  async checkDatabaseIntegrity() {
    try {
      const database = require("../database/database")
      await database.run("PRAGMA integrity_check")

      dialog.showMessageBox(this.app.getMainWindow(), {
        type: "info",
        title: "Integridade do Banco",
        message: "Banco de dados íntegro!",
        detail: "Nenhum problema encontrado na estrutura do banco de dados.",
      })
    } catch (error) {
      dialog.showErrorBox("Erro de Integridade", `Problema encontrado: ${error.message}`)
    }
  }

  showKeyboardShortcuts() {
    const shortcuts = `
ATALHOS DE NAVEGAÇÃO:
Ctrl+1 - Dashboard
Ctrl+2 - Clientes  
Ctrl+3 - Produtos
Ctrl+4 - Vendas

ATALHOS DE ARQUIVO:
Ctrl+N - Novo Cliente
Ctrl+Shift+N - Novo Produto
Ctrl+E - Exportar Dados
Ctrl+B - Criar Backup
Ctrl+R - Restaurar Backup

ATALHOS DE EXIBIÇÃO:
Ctrl+R - Recarregar
F11 - Tela Cheia
Ctrl+0 - Zoom Normal
F12 - DevTools
    `

    dialog.showMessageBox(this.app.getMainWindow(), {
      type: "info",
      title: "Atalhos de Teclado",
      message: "Atalhos Disponíveis",
      detail: shortcuts.trim(),
      buttons: ["OK"],
    })
  }

  showAboutDialog() {
    dialog.showMessageBox(this.app.getMainWindow(), {
      type: "info",
      title: "Sobre o SISTEMA ADELPLAST",
      message: "SISTEMA ADELPLAST v1.0.0",
      detail:
        "Sistema de gestão empresarial simples e eficiente.\nDesenvolvido especialmente para a ADELPLAST.\nBanco de dados local com backup automático diário.\n© 2025 - Todos os direitos reservados.",
      buttons: ["OK"],
    })
  }

  showSupportDialog() {
    dialog.showMessageBox(this.app.getMainWindow(), {
      type: "info",
      title: "Ajuda e Suporte",
      message: "Suporte Técnico - SISTEMA ADELPLAST",
      detail:
        "Desenvolvido por Leonardo.\n\n" +
        "📱 WhatsApp: (62) 99286-6099\n" +
        "📧 E-mail: leosnts20@gmail.com\n" +
        "📸 Instagram: @leonardo5an\n\n" +
        "Em caso de dúvidas, sugestões ou suporte técnico, entre em contato pelos canais acima.",
      buttons: ["OK"],
    })
  }

  async showBackupConfig() {
    try {
      const database = require("../database/database")
      const backupScheduler = database.getBackupScheduler()

      if (!backupScheduler) {
        dialog.showErrorBox("Erro", "Agendador de backup não está disponível.")
        return
      }

      const BackupConfigManager = require("./BackupConfigManager")
      const configManager = new BackupConfigManager(backupScheduler)

      await configManager.showConfigDialog(this.app.getMainWindow())
    } catch (error) {
      console.error("❌ Error showing backup config:", error)
      dialog.showErrorBox("Erro", `Erro ao abrir configurações: ${error.message}`)
    }
  }

  // Mostrar diálogo de funcionários
  async showFuncionariosDialog() {
    try {
      const { Funcionario } = require("../database/models")

      // Criar janela modal
      const funcionariosWindow = new BrowserWindow({
        width: 600,
        height: 500,
        parent: this.app.getMainWindow(),
        modal: true,
        show: false,
        resizable: false,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
        },
      })

      // HTML da janela de funcionários
      const funcionariosHTML = await this.generateFuncionariosHTML()

      funcionariosWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(funcionariosHTML)}`)

      funcionariosWindow.once("ready-to-show", () => {
        funcionariosWindow.show()
      })

      // Handler para adicionar funcionário
      const addFuncionarioHandler = async (event, funcionarioData) => {
        try {
          const newFuncionario = await Funcionario.create(funcionarioData)
          const funcionarios = await Funcionario.findAll()

          // Enviar atualização para a janela
          funcionariosWindow.webContents.send(
            "funcionarios-updated",
            funcionarios,
            "Funcionário adicionado com sucesso!",
          )

          return { success: true, funcionario: newFuncionario }
        } catch (error) {
          funcionariosWindow.webContents.send("funcionarios-error", error.message)
          throw error
        }
      }

      const deleteFuncionarioHandler = async (event, id) => {
        try {
          await Funcionario.delete(id)
          const funcionarios = await Funcionario.findAll()

          // Enviar atualização para a janela
          funcionariosWindow.webContents.send("funcionarios-updated", funcionarios, "Funcionário removido com sucesso!")

          return { success: true }
        } catch (error) {
          funcionariosWindow.webContents.send("funcionarios-error", error.message)
          throw error
        }
      }

      const loadFuncionariosHandler = async (event) => {
        try {
          const funcionarios = await Funcionario.findAll()
          funcionariosWindow.webContents.send("funcionarios-loaded", funcionarios)
          return funcionarios
        } catch (error) {
          funcionariosWindow.webContents.send("funcionarios-error", error.message)
          throw error
        }
      }

      // Registrar handlers temporários
      ipcMain.handle("funcionarios-add", addFuncionarioHandler)
      ipcMain.handle("funcionarios-delete", deleteFuncionarioHandler)
      ipcMain.handle("funcionarios-load", loadFuncionariosHandler)

      // Limpar handlers quando a janela fechar
      funcionariosWindow.on("closed", () => {
        ipcMain.removeHandler("funcionarios-add")
        ipcMain.removeHandler("funcionarios-delete")
        ipcMain.removeHandler("funcionarios-load")
      })

      // Carregar funcionários quando a janela estiver pronta
      funcionariosWindow.webContents.on("dom-ready", async () => {
        try {
          const funcionarios = await Funcionario.findAll()
          funcionariosWindow.webContents.executeJavaScript(`
            window.loadFuncionarios(${JSON.stringify(funcionarios)});
          `)
        } catch (error) {
          console.error("❌ Error loading funcionarios:", error)
        }
      })
    } catch (error) {
      console.error("❌ Error showing funcionarios dialog:", error)
      dialog.showErrorBox("Erro", `Erro ao abrir cadastro de funcionários: ${error.message}`)
    }
  }

  // Gerar HTML para a janela de funcionários
  async generateFuncionariosHTML() {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Cadastro de Funcionários</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 0;
            padding: 20px;
            background: #f5f5f5;
        }
        .header {
            background: linear-gradient(135deg, #2c5aa0 0%, #1e3d6f 100%);
            color: white;
            padding: 15px;
            margin: -20px -20px 20px -20px;
            text-align: center;
        }
        .form-container {
            background: white;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .form-row {
            display: flex;
            gap: 15px;
            margin-bottom: 15px;
            align-items: center;
        }
        .form-group {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }
        .form-group label {
            font-weight: 600;
            color: #333;
        }
        .form-group input, .form-group select {
            padding: 8px;
            border: 2px solid #ddd;
            border-radius: 4px;
            font-size: 14px;
        }
        .form-group input:focus, .form-group select:focus {
            border-color: #2c5aa0;
            outline: none;
        }
        .btn {
            padding: 8px 16px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-weight: 600;
            transition: background-color 0.2s;
        }
        .btn-primary {
            background: #2c5aa0;
            color: white;
        }
        .btn-primary:hover {
            background: #1e3d6f;
        }
        .btn-danger {
            background: #dc3545;
            color: white;
            font-size: 12px;
            padding: 4px 8px;
        }
        .btn-danger:hover {
            background: #c82333;
        }
        .funcionarios-list {
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .list-header {
            background: #e9ecef;
            padding: 12px;
            font-weight: 600;
            display: grid;
            grid-template-columns: 60px 1fr 120px 80px;
            gap: 10px;
        }
        .list-item {
            padding: 12px;
            border-bottom: 1px solid #dee2e6;
            display: grid;
            grid-template-columns: 60px 1fr 120px 80px;
            gap: 10px;
            align-items: center;
        }
        .list-item:hover {
            background: #f8f9fa;
        }
        .tipo-badge {
            padding: 4px 8px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: 600;
            text-align: center;
        }
        .tipo-vendedor {
            background: #d4edda;
            color: #155724;
        }
        .tipo-producao {
            background: #d1ecf1;
            color: #0c5460;
        }
        .message {
            padding: 10px;
            border-radius: 4px;
            margin-bottom: 15px;
            font-weight: 600;
        }
        .message.success {
            background: #d4edda;
            color: #155724;
            border: 1px solid #c3e6cb;
        }
        .message.error {
            background: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
        }
        .empty-state {
            text-align: center;
            padding: 40px;
            color: #6c757d;
            font-style: italic;
        }
    </style>
</head>
<body>
    <div class="header">
        <h2>👥 Cadastro de Funcionários</h2>
    </div>

    <div id="message-container"></div>

    <div class="form-container">
        <h3>Adicionar Funcionário</h3>
        <form id="funcionario-form">
            <div class="form-row">
                <div class="form-group" style="flex: 1;">
                    <label for="nome">Nome:</label>
                    <input type="text" id="nome" name="nome" required maxlength="100">
                </div>
                <div class="form-group">
                    <label for="tipo">Tipo:</label>
                    <select id="tipo" name="tipo" required>
                        <option value="">Selecione...</option>
                        <option value="vendedor">Vendedor</option>
                        <option value="producao">Produção</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>&nbsp;</label>
                    <button type="submit" class="btn btn-primary">Adicionar</button>
                </div>
            </div>
        </form>
    </div>

    <div class="funcionarios-list">
        <div class="list-header">
            <div>ID</div>
            <div>Nome</div>
            <div>Tipo</div>
            <div>Ações</div>
        </div>
        <div id="funcionarios-container">
            <div class="empty-state">
                Carregando funcionários...
            </div>
        </div>
    </div>

    <script>
        const { ipcRenderer } = require('electron');

        // Carregar funcionários
        window.loadFuncionarios = function(funcionarios) {
            const container = document.getElementById('funcionarios-container');
            
            if (funcionarios.length === 0) {
                container.innerHTML = '<div class="empty-state">Nenhum funcionário cadastrado</div>';
                return;
            }

            container.innerHTML = funcionarios.map(func => \`
                <div class="list-item">
                    <div>\${func.id}</div>
                    <div>\${func.nome}</div>
                    <div>
                        <span class="tipo-badge tipo-\${func.tipo}">
                            \${func.tipo === 'vendedor' ? 'Vendedor' : 'Produção'}
                        </span>
                    </div>
                    <div>
                        <button class="btn btn-danger" onclick="deleteFuncionario(\${func.id})">
                            Remover
                        </button>
                    </div>
                </div>
            \`).join('');
        };

        // Mostrar mensagem
        window.showMessage = function(message, type) {
            const container = document.getElementById('message-container');
            container.innerHTML = \`<div class="message \${type}">\${message}</div>\`;
            
            setTimeout(() => {
                container.innerHTML = '';
            }, 3000);
        };

        // Adicionar funcionário
        document.getElementById('funcionario-form').addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const formData = new FormData(e.target);
            const funcionarioData = {
                nome: formData.get('nome').trim(),
                tipo: formData.get('tipo')
            };

            if (!funcionarioData.nome || !funcionarioData.tipo) {
                window.showMessage('Preencha todos os campos!', 'error');
                return;
            }

            try {
                const result = await ipcRenderer.invoke('funcionarios-add', funcionarioData);
                if (result.success) {
                    e.target.reset();
                }
            } catch (error) {
                window.showMessage('Erro: ' + error.message, 'error');
            }
        });

        // Deletar funcionário
        window.deleteFuncionario = async function(id) {
            if (confirm('Tem certeza que deseja remover este funcionário?')) {
                try {
                    const result = await ipcRenderer.invoke('funcionarios-delete', id);
                } catch (error) {
                    window.showMessage('Erro: ' + error.message, 'error');
                }
            }
        };

        // Listeners para respostas
        ipcRenderer.on('funcionarios-updated', (event, funcionarios, message) => {
            window.loadFuncionarios(funcionarios);
            if (message) {
                window.showMessage(message, 'success');
            }
        });

        ipcRenderer.on('funcionarios-error', (event, error) => {
            window.showMessage('Erro: ' + error, 'error');
        });

        ipcRenderer.on('funcionarios-loaded', (event, funcionarios) => {
            window.loadFuncionarios(funcionarios);
        });
    </script>
</body>
</html>
    `
  }
}

module.exports = MenuManager
