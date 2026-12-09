"use client"
import type { Cliente, Produto } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"
import "./VendaReceipt.css"

interface VendaReceiptProps {
  venda: {
    id: number
    cliente: Cliente
    items: { produto: Produto; quantidade: number; preco: number; subtotal: number }[]
    subtotal: number
    desconto?: number
    total: number
    observacoes?: string
    data: string
  }
}

export function VendaReceipt({ venda }: VendaReceiptProps) {
  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="venda-receipt print-only">
      <div className="receipt-header">
        <h1>Comprovante de Venda</h1>
        <p>Venda #{venda.id}</p>
        <p>{formatDate(venda.data)}</p>
      </div>

      <div className="receipt-section">
        <h2>Cliente</h2>
        <p>
          <strong>{venda.cliente.nome}</strong>
        </p>
        <p>{venda.cliente.email}</p>
        {venda.cliente.telefone && <p>{venda.cliente.telefone}</p>}
      </div>

      <div className="receipt-section">
        <h2>Produtos</h2>
        <table className="receipt-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Qtd</th>
              <th>Preço</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {venda.items.map((item, index) => (
              <tr key={index}>
                <td>{item.produto.nome}</td>
                <td>{formatarQuantidade(item.quantidade)}</td>
                <td>{formatCurrency(item.preco)}</td>
                <td>{formatCurrency(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="receipt-section">
        <div className="receipt-summary">
          <div className="summary-row">
            <span>Subtotal:</span>
            <span>{formatCurrency(venda.subtotal)}</span>
          </div>
          {venda.desconto && venda.desconto > 0 && (
            <div className="summary-row">
              <span>Desconto:</span>
              <span>-{formatCurrency(venda.desconto)}</span>
            </div>
          )}
          <div className="summary-row total">
            <span>Total:</span>
            <span>{formatCurrency(venda.total)}</span>
          </div>
        </div>
      </div>

      {venda.observacoes && (
        <div className="receipt-section">
          <h2>Observações</h2>
          <p>{venda.observacoes}</p>
        </div>
      )}

      <div className="receipt-footer">
        <p>Obrigado pela preferência!</p>
      </div>
    </div>
  )
}
