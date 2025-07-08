"use client"
import type { Produto } from "../../common/types"

interface AddProdutoFormProps {
  produtos: Produto[]
  produtoSelecionado: number | null
  quantidade: string
  onProdutoChange: (produtoId: number | null) => void
  onQuantidadeChange: (quantidade: string) => void
  onAddItem: () => void
  error?: string
  disabled?: boolean
}

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const PackageIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)

export function AddProdutoForm({
  produtos,
  produtoSelecionado,
  quantidade,
  onProdutoChange,
  onQuantidadeChange,
  onAddItem,
  error,
  disabled = false,
}: AddProdutoFormProps) {
  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  // Produtos disponíveis (com estoque > 0)
  const produtosDisponiveis = produtos.filter((produto) => produto.estoque > 0)

  return (
    <div className="form-section">
      <h3 className="section-title">
        <PackageIcon />
        Adicionar Produtos
      </h3>
      <div className="add-product-form">
        <div className="form-group">
          <label className="form-label">Produto</label>
          <select
            value={produtoSelecionado || ""}
            onChange={(e) => onProdutoChange(e.target.value ? Number.parseInt(e.target.value) : null)}
            className="form-select"
            disabled={disabled}
          >
            <option value="">Selecione um produto</option>
            {produtosDisponiveis.map((produto) => (
              <option key={produto.id} value={produto.id}>
                {produto.nome} - {formatCurrency(produto.preco)} (Estoque: {produto.estoque})
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Quantidade</label>
          <input
            type="number"
            min="1"
            value={quantidade}
            onChange={(e) => onQuantidadeChange(e.target.value)}
            className={`form-input ${error ? "error" : ""}`}
            disabled={disabled}
          />
          {error && <span className="error-message">{error}</span>}
        </div>

        <button
          type="button"
          onClick={onAddItem}
          className="btn-add-product"
          disabled={!produtoSelecionado || !quantidade || disabled}
        >
          <PlusIcon />
          Adicionar
        </button>
      </div>
    </div>
  )
}
