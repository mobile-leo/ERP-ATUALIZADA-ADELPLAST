"use client"

interface ResumoVendaProps {
  subtotal: number
  valorDesconto: number
  valorFrete: number
  total: number
  formaPagamento: string
}

export function ResumoVenda({ subtotal, valorDesconto, valorFrete, total, formaPagamento }: ResumoVendaProps) {
  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  const getFormaPagamentoLabel = (value: string) => {
    const formasPagamento = [
      { value: "pix", label: "PIX" },
      { value: "cartao", label: "Cartão" },
      { value: "dinheiro", label: "Dinheiro" },
      { value: "cheque", label: "Cheque" },
      { value: "anotado", label: "Anotado" },
    ]
    const forma = formasPagamento.find((f) => f.value === value)
    return forma ? forma.label : value
  }

  return (
    <div className="resumo-venda-card">
      <div className="resumo-header">
        <div className="resumo-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
            <line x1="1" y1="10" x2="23" y2="10" />
          </svg>
        </div>
        <h4 className="resumo-title">Resumo da Venda</h4>
      </div>

      <div className="resumo-content">
        <div className="resumo-row subtotal">
          <span className="resumo-label">Subtotal: </span>
          <span className="resumo-value">{formatCurrency(subtotal)}</span>
        </div>

        {valorDesconto > 0 && (
          <div className="resumo-row desconto">
            <span className="resumo-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="19" y1="5" x2="5" y2="19" />
                <circle cx="6.5" cy="6.5" r="2.5" />
                <circle cx="17.5" cy="17.5" r="2.5" />
              </svg>
              Desconto: 
            </span>
            <span className="resumo-value desconto-value">-{formatCurrency(valorDesconto)}</span>
          </div>
        )}

        {valorFrete > 0 && (
          <div className="resumo-row frete">
            <span className="resumo-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="1" y="3" width="15" height="13" />
                <polygon points="16,8 20,8 23,11 23,16 16,16 16,8" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              Frete: 
            </span>
            <span className="resumo-value frete-value">+{formatCurrency(valorFrete)}</span>
          </div>
        )}

        <div className="resumo-divider"></div>

        <div className="resumo-row total">
          <span className="resumo-label total-label">Total: </span>
          <span className="resumo-value total-value">{formatCurrency(total)}</span>
        </div>

        {formaPagamento && (
          <div className="resumo-row pagamento">
            <span className="resumo-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
              Pagamento - 
            </span>
            <span className="resumo-value pagamento-badge">{getFormaPagamentoLabel(formaPagamento)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
