const { contextBridge, ipcRenderer } = require("electron")

// Expor APIs seguras para o renderer
contextBridge.exposeInMainWorld("electronAPI", {
  // Navegação
  onNavigateToPage: (callback) => ipcRenderer.on("navigate-to-page", callback),
  onMenuAction: (callback) => ipcRenderer.on("menu-action", callback),
  onQuickAction: (callback) => ipcRenderer.on("quick-action", callback),
  sendPageChanged: (page) => ipcRenderer.send("page-changed", page),
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),

  // Clientes
  clientes: {
    getAll: () => ipcRenderer.invoke("clientes:getAll"),
    getPaginated: (page, limit, search) => ipcRenderer.invoke("clientes:getPaginated", page, limit, search),
    create: (clienteData) => ipcRenderer.invoke("clientes:create", clienteData),
    update: (id, clienteData) => ipcRenderer.invoke("clientes:update", id, clienteData),
    delete: (id) => ipcRenderer.invoke("clientes:delete", id),
  },

  // Produtos
  produtos: {
    getAll: () => ipcRenderer.invoke("produtos:getAll"),
    getPaginated: (page, limit, search) => ipcRenderer.invoke("produtos:getPaginated", page, limit, search),
    create: (produtoData) => ipcRenderer.invoke("produtos:create", produtoData),
    update: (id, produtoData) => ipcRenderer.invoke("produtos:update", id, produtoData),
    delete: (id) => ipcRenderer.invoke("produtos:delete", id),
    getLowStock: () => ipcRenderer.invoke("produtos:getLowStock"),
  },

  // Vendas
  vendas: {
    getAll: () => ipcRenderer.invoke("vendas:getAll"),
    getPaginated: (page, limit, search) => ipcRenderer.invoke("vendas:getPaginated", page, limit, search),
    create: (vendaData) => ipcRenderer.invoke("vendas:create", vendaData),
    update: (id, vendaData) => ipcRenderer.invoke("vendas:update", id, vendaData),
  delete: (id) => ipcRenderer.invoke("vendas:delete", id),
    getById: (id) => ipcRenderer.invoke("vendas:getById", id),
    getByCliente: (clienteId) => ipcRenderer.invoke("vendas:getByCliente", clienteId),
    getByPeriod: (dataInicio, dataFim) => ipcRenderer.invoke("vendas:getByPeriod", dataInicio, dataFim),
    getStats: () => ipcRenderer.invoke("vendas:getStats"),
  },

  // Funcionários
  funcionarios: {
    getAll: () => ipcRenderer.invoke("funcionarios:getAll"),
    getByTipo: (tipo) => ipcRenderer.invoke("funcionarios:getByTipo", tipo),
    create: (funcionarioData) => ipcRenderer.invoke("funcionarios:create", funcionarioData),
    update: (id, funcionarioData) => ipcRenderer.invoke("funcionarios:update", id, funcionarioData),
    delete: (id) => ipcRenderer.invoke("funcionarios:delete", id),
    getStats: () => ipcRenderer.invoke("funcionarios:getStats"),
  },

  // Database
  database: {
    backup: () => ipcRenderer.invoke("backup:create"),
    getStats: () => ipcRenderer.invoke("database:getStats"),
  },

  // Sincronização com a nuvem (Supabase)
  sync: {
    getStatus: () => ipcRenderer.invoke("sync:getStatus"),
    getConfig: () => ipcRenderer.invoke("sync:getConfig"),
    saveConfig: (config) => ipcRenderer.invoke("sync:saveConfig", config),
    testConnection: (config) => ipcRenderer.invoke("sync:testConnection", config),
    syncNow: () => ipcRenderer.invoke("sync:syncNow"),
    pushAll: () => ipcRenderer.invoke("sync:pushAll"),
    restoreFromCloud: () => ipcRenderer.invoke("sync:restoreFromCloud"),
    overwriteCloud: () => ipcRenderer.invoke("sync:overwriteCloud"),
    onStatus: (callback) => {
      const listener = (_event, status) => callback(status)
      ipcRenderer.on("sync:status", listener)
      return () => ipcRenderer.removeListener("sync:status", listener)
    },
  },

  // Lembretes de pedidos (Firebase)
  lembretes: {
    getConfig: () => ipcRenderer.invoke("lembretes:getConfig"),
    listarHoje: () => ipcRenderer.invoke("lembretes:listarHoje"),
    marcarRealizados: (ids) => ipcRenderer.invoke("lembretes:marcarRealizados", ids),
  },

  // Dialog
  dialog: {
    showSaveDialog: (options) => ipcRenderer.invoke("dialog:showSaveDialog", options),
  },

  // File System
  fs: {
    writeFile: (path, data) => ipcRenderer.invoke("fs:writeFile", path, data),
  },

  // Print
  print: {
    printHTML: (html, options) => ipcRenderer.invoke("print:printHTML", html, options),
  },

  // OS (Ordem de Serviço)
  os: {
    print: (vendaData) => ipcRenderer.invoke("os:print", vendaData),
    generatePDF: (vendaData) => ipcRenderer.invoke("os:generatePDF", vendaData),
    list: () => ipcRenderer.invoke("os:list"),
    openFolder: () => ipcRenderer.invoke("os:openFolder"),
  },

  // Função específica para gerar PDF da OS - compatibilidade com VendaSuccessModal
  generateOSPDF: (vendaData) => ipcRenderer.invoke("os:generatePDF", vendaData),
})
