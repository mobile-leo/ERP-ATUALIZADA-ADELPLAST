"use client"

interface DetalhesVendaSectionProps {
  desconto: string
  frete: string
  formaPagamento: string
  observacoes: string
  onDescontoChange: (value: string) => void
  onFreteChange: (value: string) => void
  onFormaPagamentoChange: (value: string) => void
  onObservacoesChange: (value: string) => void
  errors: {
    desconto?: string
    frete?: string
    formaPagamento?: string
  }
  subtotal: number
  disabled?: boolean
}

const PercentIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="19" y1="5" x2="5" y2="19" />
    <circle cx="6.5" cy="6.5" r="2.5" />
    <circle cx="17.5" cy="17.5" r="2.5" />
  </svg>
)

const TruckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="3" width="15" height="13" />
    <polygon points="16,8 20,8 23,11 23,16 16,16 16,8" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </svg>
)

const CreditCardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
)

const FileTextIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14,2 14,8 20,8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10,9 9,9 8,9" />
  </svg>
)

const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1 1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
)

export function DetalhesVendaSection({
  desconto,
  frete,
  formaPagamento,
  observacoes,
  onDescontoChange,
  onFreteChange,
  onFormaPagamentoChange,
  onObservacoesChange,
  errors,
  subtotal,
  disabled = false,
}: DetalhesVendaSectionProps) {
  const formasPagamento = [
    { value: "pix", label: "PIX" },
    { value: "cartao", label: "Cartão" },
    { value: "dinheiro", label: "Dinheiro" },
    { value: "cheque", label: "Cheque" },
    { value: "anotado", label: "Anotado" },
  ]

  return (
    <div className="form-section">
      <h3 className="section-title">
        <SettingsIcon />
        Detalhes da Venda
      </h3>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">
            <PercentIcon />
            Desconto (R$)
          </label>
          <input
            type="number"
            min="0"
            max={subtotal}
            step="0.01"
            value={desconto}
            onChange={(e) => onDescontoChange(e.target.value)}
            className={`form-input ${errors.desconto ? "error" : ""}`}
            disabled={disabled}
          />
          {errors.desconto && <span className="error-message">{errors.desconto}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">
            <TruckIcon />
            Frete (R$)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={frete}
            onChange={(e) => onFreteChange(e.target.value)}
            className={`form-input ${errors.frete ? "error" : ""}`}
            disabled={disabled}
          />
          {errors.frete && <span className="error-message">{errors.frete}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">
            <CreditCardIcon />
            Forma de Pagamento *
          </label>
          <select
            value={formaPagamento}
            onChange={(e) => onFormaPagamentoChange(e.target.value)}
            className={`form-select ${errors.formaPagamento ? "error" : ""}`}
            disabled={disabled}
          >
            <option value="">Selecione a forma de pagamento</option>
            {formasPagamento.map((forma) => (
              <option key={forma.value} value={forma.value}>
                {forma.label}
              </option>
            ))}
          </select>
          {errors.formaPagamento && <span className="error-message">{errors.formaPagamento}</span>}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">
          <FileTextIcon />
          Observações
        </label>
        <textarea
          value={observacoes}
          onChange={(e) => onObservacoesChange(e.target.value)}
          className="form-textarea"
          placeholder="Observações sobre a venda (opcional)"
          rows={3}
          disabled={disabled}
        />
      </div>
    </div>
  )
}
