export interface ElectronAPI {
  // Navegação
  onNavigateToPage: (callback: (event: any, page: string) => void) => void
  onMenuAction: (callback: (event: any, action: string, data?: any) => void) => void
  onQuickAction: (callback: (event: any, action: string) => void) => void
  sendPageChanged: (page: string) => void
  removeAllListeners: (channel: string) => void

  // Clientes
  clientes: {
    getAll: () => Promise<Cliente[]>
    getPaginated: (
      page: number,
      limit: number,
      search: string,
    ) => Promise<{
      data: Cliente[]
      pagination: {
        page: number
        limit: number
        total: number
        pages: number
      }
    }>
    create: (clienteData: Omit<Cliente, "id" | "dataCadastro">) => Promise<Cliente>
    update: (id: number, clienteData: Omit<Cliente, "id" | "dataCadastro">) => Promise<Cliente>
    delete: (id: number) => Promise<boolean>
  }

  // Produtos
  produtos: {
    getAll: () => Promise<Produto[]>
    create: (produtoData: Omit<Produto, "id">) => Promise<Produto>
    update: (id: number, produtoData: Omit<Produto, "id">) => Promise<Produto>
    delete: (id: number) => Promise<boolean>
    getLowStock: () => Promise<Produto[]>
  }

  // Vendas
  vendas: {
    getAll: () => Promise<Venda[]>
    create: (vendaData: {
      clienteId: number
      items: { produtoId: number; quantidade: number; preco: number }[]
      total: number
      desconto?: number
      observacoes?: string
      responsavelVenda?: string
      responsavelProduto?: string
    }) => Promise<{ id: number; success: boolean }>
    update: (id: number, vendaData: any) => Promise<{ id: number; success: boolean }>
    delete: (id: number) => Promise<boolean>
    getById: (id: number) => Promise<Venda>
    getByCliente: (clienteId: number) => Promise<Venda[]>
    getByPeriod: (dataInicio: string, dataFim: string) => Promise<Venda[]>
    getStats: () => Promise<any>
  }

  // Sistema
  database: {
    backup: () => Promise<{ success: boolean; file?: string; error?: string }>
    getStats: () => Promise<any>
  }

  // Diálogos
  dialog: {
    showSaveDialog: (options: {
      defaultPath?: string
      filters?: { name: string; extensions: string[] }[]
    }) => Promise<{ canceled: boolean; filePath?: string }>
  }

  // Sistema de arquivos
  fs: {
    writeFile: (path: string, data: Buffer) => Promise<void>
  }

  // Impressão
  print: {
    printHTML: (
      html: string,
      options?: {
        pageSize?: string
        margins?: { top: number; bottom: number; left: number; right: number }
        landscape?: boolean
      },
    ) => Promise<void>
  }

  // OS (Ordem de Serviço)
  os: {
    print: (vendaData: any) => Promise<{ success: boolean; error?: string }>
    generatePDF: (vendaData: any) => Promise<{ success: boolean; filePath?: string; fileName?: string; error?: string }>
    list: () => Promise<Array<{ name: string; path: string; created: string }>>
    openFolder: () => Promise<{ success: boolean; error?: string }>
  }

  // Lembretes de pedidos (Firebase)
  lembretes: {
    getConfig: () => Promise<{ configurado: boolean; intervaloSeg: number }>
    listarHoje: () => Promise<{
      ok: boolean
      configurado: boolean
      pedidos: Array<{ id: string; titulo: string; valor: number; tipo: string; dataPagamento: string | null }>
      mensagem?: string
    }>
    marcarRealizados: (ids: string[]) => Promise<{ ok: boolean; atualizados?: number; mensagem?: string }>
  }
}

// Tipos para as entidades
interface Cliente {
  id: number
  nome: string
  email?: string
  telefone?: string
  endereco?: string
  cnpj?: string
  dataCadastro: string
}

interface Produto {
  id: number
  nome: string
  descricao?: string
  preco: number
  estoque: number
  categoria?: string
  codigoBarras?: string
}

interface Venda {
  id: number
  clienteId?: number
  cliente?: Cliente
  dataVenda: string
  total: number
  itens: ItemVenda[]
}

interface ItemVenda {
  id: number
  vendaId: number
  produtoId: number
  produto: Produto
  quantidade: number
  precoUnitario: number
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
    showToast?: (
      title: string,
      message: string,
      type: "success" | "error" | "warning" | "info",
      duration?: number,
    ) => void
  }
}
