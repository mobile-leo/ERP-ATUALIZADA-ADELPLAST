export type Cliente = {
  cnpj: any
  id: number
  customId?: string
  nome: string
  email?: string
  telefone?: string
  endereco?: string
  dataCadastro?: string
}

export type Produto = {
  id: number
  customId?: string
  nome: string
  preco: number
  estoque: number
  unidadeMedida?: string
  cor?: string
  tamanho?: string
  espessura?: string
  dataCadastro?: string
}

export type ItemVenda = {
  produtoId: number
  produtoNome: string
  quantidade: number
  precoUnitario: number
  subtotal: number
}

export interface Funcionario {
  id: number
  customId?: string
  nome: string
  tipo: "vendedor" | "producao"
  ativo: boolean
}

export type Venda = {
  id: number
  customId?: string
  clienteId?: number
  clienteNome?: string
  itens: ItemVenda[]
  total: number
  frete?: number
  desconto?: number
  formaPagamento?: string
  dataVenda: string
  observacoes?: string
  responsavelVenda?: string
  responsavelProduto?: string
}

export type ToastType = "success" | "error" | "warning" | "info"

export type Toast = {
  id: string
  type: ToastType
  title: string
  message: string
  duration?: number
}
