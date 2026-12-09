const { ipcMain } = require("electron")
const { Cliente, Produto, Venda, Funcionario } = require("../database/models")
const database = require("../database/database")

class IPCManager {
  constructor(application) {
    this.app = application
  }

  // Configurar comunicação IPC
  setupIPC() {
    // Eventos de navegação
    this.setupNavigationHandlers()

    // Handlers de clientes
    this.setupClienteHandlers()

    // Handlers de produtos
    this.setupProdutoHandlers()

    // Handlers de vendas
    this.setupVendaHandlers()

    // Handlers de funcionários
    this.setupFuncionarioHandlers()

    // Handlers de banco de dados
    this.setupDatabaseHandlers()

    // Handlers de backup
    this.setupBackupHandlers()

    // Handlers de OS (Ordem de Serviço)
    this.setupOSHandlers()

    // Handlers de relatórios
    this.setupRelatorioHandlers()

    // Handlers de sincronização com a nuvem
    this.setupSyncHandlers()
    this.setupLembretesHandlers()

    console.log("✅ IPC handlers configured")
  }

  // Lembretes de pedidos (Firebase Firestore)
  setupLembretesHandlers() {
    const LembretesManager = require("./LembretesManager")
    const lembretes = new LembretesManager()

    ipcMain.handle("lembretes:getConfig", () => lembretes.obterConfig())

    ipcMain.handle("lembretes:listarHoje", async () => {
      try {
        return await lembretes.listarDeHoje()
      } catch (error) {
        console.error("❌ Lembretes IPC error:", error.message)
        return { ok: false, configurado: true, pedidos: [], mensagem: error.message }
      }
    })

    ipcMain.handle("lembretes:marcarRealizados", async (event, ids) => {
      try {
        return await lembretes.marcarComoRealizados(ids)
      } catch (error) {
        console.error("❌ Lembretes IPC error:", error.message)
        return { ok: false, mensagem: error.message }
      }
    })
  }

  // Handlers de sincronização com a nuvem (Supabase)
  setupSyncHandlers() {
    const sync = () => this.app.getSyncManager()
    const comoResposta = async (acao) => {
      try {
        return await acao()
      } catch (error) {
        console.error("❌ Sync IPC error:", error)
        return { ok: false, mensagem: error.message }
      }
    }

    ipcMain.handle("sync:getStatus", () => sync().obterStatus())
    ipcMain.handle("sync:getConfig", () => sync().obterConfig())
    ipcMain.handle("sync:saveConfig", (event, config) => comoResposta(() => sync().salvarConfig(config)))
    ipcMain.handle("sync:testConnection", (event, config) => comoResposta(() => sync().testarConexao(config)))
    ipcMain.handle("sync:syncNow", () => comoResposta(() => sync().sincronizarAgora()))
    ipcMain.handle("sync:pushAll", () => comoResposta(() => sync().reenviarTudo()))
    ipcMain.handle("sync:restoreFromCloud", () => comoResposta(() => sync().restaurarDaNuvem()))
    ipcMain.handle("sync:overwriteCloud", () => comoResposta(() => sync().substituirNuvem()))
  }

  // Handlers de navegação
  setupNavigationHandlers() {
    // Receber mudança de página do renderer
    ipcMain.on("page-changed", (event, page) => {
      this.app.setCurrentPage(page)

      const titles = {
        dashboard: "SISTEMA ADELPLAST - Dashboard",
        clientes: "SISTEMA ADELPLAST - Clientes",
        produtos: "SISTEMA ADELPLAST - Produtos",
        vendas: "SISTEMA ADELPLAST - Vendas",
        relatorios: "SISTEMA ADELPLAST - Relatórios",
        sync: "SISTEMA ADELPLAST - Nuvem",
      }

      const mainWindow = this.app.getMainWindow()
      if (mainWindow) {
        mainWindow.setTitle(titles[page] || "SISTEMA ADELPLAST")
      }
    })
  }

  // Handlers de clientes
  setupClienteHandlers() {
    ipcMain.handle("clientes:getAll", async () => {
      try {
        return await Cliente.findAll()
      } catch (error) {
        console.error("❌ Error getting clientes:", error)
        throw error
      }
    })

    // Novo handler para paginação
    ipcMain.handle("clientes:getPaginated", async (event, page = 1, limit = 50, search = "") => {
      try {
        return await Cliente.findWithPagination(page, limit, search)
      } catch (error) {
        console.error("❌ Error getting paginated clientes:", error)
        throw error
      }
    })

    ipcMain.handle("clientes:create", async (event, clienteData) => {
      try {
        const validation = Cliente.validate(clienteData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          console.error("❌ Validation error:", errorMessage)
          throw new Error(errorMessage)
        }

        const newCliente = await Cliente.create(clienteData)
        console.log("✅ Cliente criado com sucesso:", newCliente.nome)
        return newCliente
      } catch (error) {
        console.error("❌ Error creating cliente:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("clientes:update", async (event, id, clienteData) => {
      try {
        const validation = Cliente.validate(clienteData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          console.error("❌ Validation error:", errorMessage)
          throw new Error(errorMessage)
        }

        const updatedCliente = await Cliente.update(id, clienteData)
        console.log("✅ Cliente atualizado com sucesso:", updatedCliente.nome)
        return updatedCliente
      } catch (error) {
        console.error("❌ Error updating cliente:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("clientes:delete", async (event, id) => {
      try {
        const cliente = await Cliente.findById(id)
        const success = await Cliente.delete(id)

        if (success && cliente) {
          console.log("✅ Cliente removido com sucesso:", cliente.nome)
        }

        return success
      } catch (error) {
        console.error("❌ Error deleting cliente:", error)
        throw error
      }
    })
  }

  // Handlers de produtos
  setupProdutoHandlers() {
    ipcMain.handle("produtos:getAll", async () => {
      try {
        return await Produto.findAll()
      } catch (error) {
        console.error("❌ Error getting produtos:", error)
        throw error
      }
    })

    // Novo handler para paginação
    ipcMain.handle("produtos:getPaginated", async (event, page = 1, limit = 50, search = "") => {
      try {
        return await Produto.findWithPagination(page, limit, search)
      } catch (error) {
        console.error("❌ Error getting paginated produtos:", error)
        throw error
      }
    })

    ipcMain.handle("produtos:create", async (event, produtoData) => {
      try {
        const validation = Produto.validate(produtoData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          throw new Error(errorMessage)
        }

        const newProduto = await Produto.create(produtoData)
        console.log("✅ Produto criado com sucesso:", newProduto.nome)
        return newProduto
      } catch (error) {
        console.error("❌ Error creating produto:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("produtos:update", async (event, id, produtoData) => {
      try {
        const validation = Produto.validate(produtoData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          throw new Error(errorMessage)
        }

        const updatedProduto = await Produto.update(id, produtoData)
        console.log("✅ Produto atualizado com sucesso:", updatedProduto.nome)
        return updatedProduto
      } catch (error) {
        console.error("❌ Error updating produto:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("produtos:delete", async (event, id) => {
      try {
        const produto = await Produto.findById(id)
        const success = await Produto.delete(id)

        if (success && produto) {
          console.log("✅ Produto removido com sucesso:", produto.nome)
        }

        return success
      } catch (error) {
        console.error("❌ Error deleting produto:", error)
        throw error
      }
    })
  }

  // Handlers de vendas
  setupVendaHandlers() {
    ipcMain.handle("vendas:getAll", async () => {
      try {
        return await Venda.findAll()
      } catch (error) {
        console.error("❌ Error getting vendas:", error)
        throw error
      }
    })

    // Novo handler para paginação de vendas
    ipcMain.handle("vendas:getPaginated", async (event, page = 1, limit = 25, search = "") => {
      try {
        return await Venda.findWithPagination(page, limit, search)
      } catch (error) {
        console.error("❌ Error getting paginated vendas:", error)
        throw error
      }
    })

    ipcMain.handle("vendas:create", async (event, vendaData) => {
      try {
        const novaVenda = await Venda.create(vendaData)
        console.log("✅ Venda criada com sucesso:", novaVenda.id)
        return { id: novaVenda.id, success: true }
      } catch (error) {
        console.error("❌ Error creating venda:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("vendas:update", async (event, id, vendaData) => {
      try {
        const vendaAtualizada = await Venda.update(id, vendaData)
        console.log("✅ Venda atualizada com sucesso:", id)
        return { id: vendaAtualizada.id, success: true }
      } catch (error) {
        console.error("❌ Error updating venda:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("vendas:delete", async (event, id) => {
      try {
        const success = await Venda.delete(id)
        console.log("✅ Venda removida com sucesso:", id)
        return success
      } catch (error) {
        console.error("❌ Error deleting venda:", error)
        throw error
      }
    })

    ipcMain.handle("vendas:getById", async (event, id) => {
      try {
        return await Venda.findById(id)
      } catch (error) {
        console.error("❌ Error getting venda by ID:", error)
        throw error
      }
    })

    ipcMain.handle("vendas:getByCliente", async (event, clienteId) => {
      try {
        return await Venda.findByCliente(clienteId)
      } catch (error) {
        console.error("❌ Error getting vendas by cliente:", error)
        throw error
      }
    })

    ipcMain.handle("vendas:getByPeriod", async (event, dataInicio, dataFim) => {
      try {
        return await Venda.findByPeriod(dataInicio, dataFim)
      } catch (error) {
        console.error("❌ Error getting vendas by period:", error)
        throw error
      }
    })

    ipcMain.handle("vendas:getStats", async () => {
      try {
        return await Venda.getStats()
      } catch (error) {
        console.error("❌ Error getting vendas stats:", error)
        throw error
      }
    })
  }

  // Handlers de funcionários
  setupFuncionarioHandlers() {
    ipcMain.handle("funcionarios:getAll", async () => {
      try {
        const funcionarios = await Funcionario.findAll()
        console.log("✅ Funcionários carregados:", funcionarios.length)
        return funcionarios
      } catch (error) {
        console.error("❌ Error getting funcionarios:", error)
        throw error
      }
    })

    ipcMain.handle("funcionarios:getByTipo", async (event, tipo) => {
      try {
        return await Funcionario.findByTipo(tipo)
      } catch (error) {
        console.error("❌ Error getting funcionarios by tipo:", error)
        throw error
      }
    })

    ipcMain.handle("funcionarios:create", async (event, funcionarioData) => {
      try {
        const validation = Funcionario.validate(funcionarioData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          throw new Error(errorMessage)
        }

        const newFuncionario = await Funcionario.create(funcionarioData)
        console.log("✅ Funcionário criado com sucesso:", newFuncionario.nome)
        return newFuncionario
      } catch (error) {
        console.error("❌ Error creating funcionario:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("funcionarios:update", async (event, id, funcionarioData) => {
      try {
        const validation = Funcionario.validate(funcionarioData)
        if (!validation.isValid) {
          const errorMessage = validation.errors.join(", ")
          throw new Error(errorMessage)
        }

        const updatedFuncionario = await Funcionario.update(id, funcionarioData)
        console.log("✅ Funcionário atualizado com sucesso:", updatedFuncionario.nome)
        return updatedFuncionario
      } catch (error) {
        console.error("❌ Error updating funcionario:", error.message)
        throw new Error(this.cleanErrorMessage(error.message))
      }
    })

    ipcMain.handle("funcionarios:delete", async (event, id) => {
      try {
        const funcionario = await Funcionario.findById(id)
        const success = await Funcionario.delete(id)

        if (success && funcionario) {
          console.log("✅ Funcionário removido com sucesso:", funcionario.nome)
        }

        return success
      } catch (error) {
        console.error("❌ Error deleting funcionario:", error)
        throw error
      }
    })

    ipcMain.handle("funcionarios:getStats", async () => {
      try {
        return await Funcionario.getStats()
      } catch (error) {
        console.error("❌ Error getting funcionario stats:", error)
        throw error
      }
    })
  }

  // Handlers de banco de dados
  setupDatabaseHandlers() {
    ipcMain.handle("database:getStats", async () => {
      try {
        return await database.getStats()
      } catch (error) {
        console.error("❌ Error getting database stats:", error)
        throw error
      }
    })
  }

  // Handlers de backup
  setupBackupHandlers() {
    ipcMain.handle("backup:create", async (event, tipo = "manual") => {
      try {
        return await database.createBackup(tipo)
      } catch (error) {
        console.error("❌ Error creating backup:", error)
        throw error
      }
    })

    ipcMain.handle("backup:list", async () => {
      try {
        return await database.listBackups()
      } catch (error) {
        console.error("❌ Error listing backups:", error)
        throw error
      }
    })

    ipcMain.handle("backup:restore", async (event, backupFileName) => {
      try {
        return await database.restoreBackup(backupFileName)
      } catch (error) {
        console.error("❌ Error restoring backup:", error)
        throw error
      }
    })

    // Handlers do agendador de backup
    ipcMain.handle("backup:getSchedule", async () => {
      try {
        const scheduler = database.getBackupScheduler()
        if (scheduler) {
          return await scheduler.getSchedule()
        }
        return null
      } catch (error) {
        console.error("❌ Error getting backup schedule:", error)
        throw error
      }
    })

    ipcMain.handle("backup:setSchedule", async (event, scheduleData) => {
      try {
        const scheduler = database.getBackupScheduler()
        if (scheduler) {
          return await scheduler.setSchedule(scheduleData)
        }
        return false
      } catch (error) {
        console.error("❌ Error setting backup schedule:", error)
        throw error
      }
    })

    ipcMain.handle("backup:disableSchedule", async () => {
      try {
        const scheduler = database.getBackupScheduler()
        if (scheduler) {
          return await scheduler.disableSchedule()
        }
        return false
      } catch (error) {
        console.error("❌ Error disabling backup schedule:", error)
        throw error
      }
    })
  }

  // Handlers de OS (Ordem de Serviço)
  setupOSHandlers() {
    ipcMain.handle("os:print", async (event, vendaData) => {
      try {
        const OSManager = require("./OSManager")
        const osManager = new OSManager()
        const mainWindow = this.app.getMainWindow()

        if (mainWindow) {
          return await osManager.printOS(mainWindow, vendaData)
        }
        return { success: false, error: "Janela principal não disponível" }
      } catch (error) {
        console.error("❌ Error printing OS:", error)
        return { success: false, error: error.message }
      }
    })

    ipcMain.handle("os:generatePDF", async (event, vendaData) => {
      try {
        console.log("📄 Gerando PDF da OS...")
        const OSManager = require("./OSManager")
        const osManager = new OSManager()
        const mainWindow = this.app.getMainWindow()

        if (mainWindow) {
          const result = await osManager.generatePDF(mainWindow, vendaData)
          console.log("✅ PDF da OS gerado:", result.success)
          return result
        }
        return { success: false, error: "Janela principal não disponível" }
      } catch (error) {
        console.error("❌ Error generating OS PDF:", error)
        return { success: false, error: error.message }
      }
    })
  }

  // Handlers de relatórios
  setupRelatorioHandlers() {
    ipcMain.handle("relatorios:generatePDF", async (event, dadosRelatorio) => {
      try {
        console.log("📊 Gerando relatório PDF...")
        const RelatorioManager = require("./RelatorioManager")
        const relatorioManager = new RelatorioManager()

        const result = await relatorioManager.generateRelatorioPDF(this.app.getMainWindow(), dadosRelatorio)
        console.log("✅ Resultado da geração do relatório:", result)
        return result
      } catch (error) {
        console.error("❌ Erro ao gerar relatório PDF:", error)
        return { success: false, error: error.message }
      }
    })
  }

  // Limpar mensagens de erro para o usuário
  cleanErrorMessage(message) {
    // Remover prefixos técnicos do SQLite
    return message
      .replace(/^SQLITE_CONSTRAINT: /, "")
      .replace(/^Error: /, "")
      .replace(/UNIQUE constraint failed: /, "")
      .replace(/clientes\./, "")
      .replace(/produtos\./, "")
  }
}

module.exports = IPCManager
