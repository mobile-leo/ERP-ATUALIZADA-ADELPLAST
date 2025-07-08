"use client"
import type { Produto } from "../../common/types"

interface ItemVenda {
  produtoId: number
  produto: Produto
  quantidade: number
  precoUnitario: number
  subtotal: number
}

interface CarrinhoSectionProps {
  items: ItemVenda[]
  onUpdateQuantidade: (produtoId: number, novaQuantidade: number) => void
  onRemoveItem: (produtoId: number) => void
  error?: string
  disabled?: boolean
}

const ShoppingCartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
)

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const MinusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3,6 5,6 21,6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

export function CarrinhoSection({
  items,
  onUpdateQuantidade,
  onRemoveItem,
  error,
  disabled = false,
}: CarrinhoSectionProps) {
  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  return (
    <div className="form-section">
      <h3 className="section-title">
        <ShoppingCartIcon />
        Carrinho ({items.length} {items.length === 1 ? "item" : "itens"})
      </h3>

      {items.length === 0 ? (
        <div className="empty-cart">
          <p>Nenhum produto adicionado</p>
        </div>
      ) : (
        <div className="cart-items">
          {items.map((item) => (
            <div key={item.produtoId} className="cart-item">
              <div className="item-info">
                <h4 className="item-name">{item.produto.nome}</h4>
                <p className="item-price">{formatCurrency(item.precoUnitario)} cada</p>
              </div>

              <div className="item-controls">
                <div className="quantity-controls">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantidade(item.produtoId, item.quantidade - 1)}
                    className="qty-btn"
                    disabled={disabled}
                  >
                    <MinusIcon />
                  </button>
                  <span className="quantity">{item.quantidade}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantidade(item.produtoId, item.quantidade + 1)}
                    className="qty-btn"
                    disabled={disabled || item.quantidade >= item.produto.estoque}
                  >
                    <PlusIcon />
                  </button>
                </div>

                <div className="item-subtotal">{formatCurrency(item.subtotal)}</div>

                <button
                  type="button"
                  onClick={() => onRemoveItem(item.produtoId)}
                  className="btn-remove-item"
                  disabled={disabled}
                >
                  <TrashIcon />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <span className="error-message">{error}</span>}
    </div>
  )
}
