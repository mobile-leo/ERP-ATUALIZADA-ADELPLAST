"use client"

import { useEffect, useState } from "react"
import type React from "react"
import { createPortal } from "react-dom"
import type { Cliente, Produto } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"
import { OSPrintGenerator } from "./OSPrintGenerator"
import "./VendaSuccessModal.css"

interface VendaSuccessModalProps {
  isOpen: boolean
  venda: {
    id: number
    cliente: Cliente
    items: { produto: Produto; quantidade: number; preco: number; subtotal: number }[]
    subtotal: number
    desconto?: number
    frete?: number
    total: number
    formaPagamento: string
    observacoes?: string
    data: string
  }
  onClose: () => void
  onPrint: () => void
  onGeneratePDF: () => void
}

// Extend Window interface for showToast
declare global {
  interface Window {
    showToast?: (title: string, message: string, type: string) => void
  }
}

// Ícones SVG
const CheckCircleIcon = () => (
  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22,4 12,14.01 9,11.01" />
  </svg>
)

const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const DollarSignIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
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

const PrinterIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="6,9 6,2 18,2 18,9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
)

const DownloadIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7,10 12,15 17,10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
)

const XIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const ChevronDownIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="6,9 12,15 18,9" />
  </svg>
)

const ChevronUpIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="18,15 12,9 6,15" />
  </svg>
)

const MessageSquareIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
)

const TruckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M1 3h15v13H1zM16 8h4l3 3-3 3h-4V8z" />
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

// Ícone de Loading/Spinner
const LoaderIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="loading-spinner"
  >
    <path d="M21 12a9 9 0 11-6.219-8.56" />
  </svg>
)

const getFormaPagamentoLabel = (forma: string): string => {
  const formas: Record<string, string> = {
    pix: "PIX",
    cartao: "Cartão",
    dinheiro: "Dinheiro",
    cheque: "Cheque",
    anotado: "Anotado",
  }
  return formas[forma] || forma
}

const getFormaPagamentoIcon = (forma: string) => {
  switch (forma) {
    case "pix":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      )
    case "cartao":
      return <CreditCardIcon />
    case "dinheiro":
      return <DollarSignIcon />
    case "cheque":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14,2 14,8 20,8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
    case "anotado":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      )
    default:
      return <CreditCardIcon />
  }
}

export function VendaSuccessModal({ isOpen, venda, onClose, onGeneratePDF }: VendaSuccessModalProps) {
  const [showDetails, setShowDetails] = useState(false)
  const [isPrinting, setIsPrinting] = useState(false)

  console.log("🎭 VendaSuccessModal RENDER:", {
    isOpen,
    hasVenda: !!venda,
    hasOnGeneratePDF: typeof onGeneratePDF === "function",
    onGeneratePDFType: typeof onGeneratePDF,
  })

  useEffect(() => {
    console.log("🔧 VendaSuccessModal useEffect:", { isOpen })

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose()
      }
    }

    if (isOpen) {
      document.body.style.overflow = "hidden"
      document.addEventListener("keydown", handleKeyDown)

      return () => {
        document.removeEventListener("keydown", handleKeyDown)
        document.body.style.overflow = ""
      }
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) {
    console.log("❌ Modal não está aberto")
    return null
  }

  if (!venda) {
    console.log("❌ Dados da venda não disponíveis")
    return null
  }

  console.log("✅ Renderizando modal de sucesso")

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

  const getClienteInitials = (nome: string) => {
    return nome
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  const handlePrintClick = async () => {
    if (isPrinting) return

    try {
      setIsPrinting(true)
      console.log("🖨️ Iniciando impressão da OS...")

      await OSPrintGenerator.printOS(venda)

      console.log("✅ Impressão concluída")

      if (typeof window !== "undefined" && window.showToast) {
        window.showToast("✅ Sucesso", "OS enviada para impressão", "success")
      }
    } catch (error) {
      console.error("❌ Erro ao imprimir OS:", error)
      if (typeof window !== "undefined" && window.showToast) {
        window.showToast("❌ Erro", "Erro ao imprimir OS", "error")
      }
    } finally {
      setIsPrinting(false)
    }
  }

  const handlePDFClick = async () => {
    console.log("🔥 BOTÃO PDF CLICADO!")
    console.log("📋 Props recebidas:", {
      hasOnGeneratePDF: typeof onGeneratePDF === "function",
      onGeneratePDFString: onGeneratePDF?.toString?.(),
      vendaId: venda?.id,
      clienteNome: venda?.cliente?.nome,
    })

    // Verificar se a função existe
    if (typeof onGeneratePDF !== "function") {
      console.error("❌ onGeneratePDF não é uma função!", typeof onGeneratePDF)
      if (typeof window !== "undefined" && window.showToast) {
        window.showToast("❌ Erro", "Função de geração de PDF não disponível", "error")
      }
      return
    }

    try {
      console.log("📄 Chamando onGeneratePDF...")

      // Tentar chamar a função
      const result = await onGeneratePDF()

      console.log("✅ onGeneratePDF executado, resultado:", result)

      if (typeof window !== "undefined" && window.showToast) {
        window.showToast("✅ Sucesso", "PDF gerado com sucesso", "success")
      }
    } catch (error) {
      const err = error as Error
      console.error("❌ ERRO DETALHADO ao gerar PDF:", {
        error: err,
        message: err?.message,
        stack: err?.stack,
        name: err?.name,
      })

      if (typeof window !== "undefined" && window.showToast) {
        const err = error as Error
        window.showToast("❌ Erro", `Erro ao gerar PDF: ${err?.message || "Erro desconhecido"}`, "error")
      }
    }
  }

  const modalContent = (
    <div className="venda-success-backdrop" onClick={handleBackdropClick}>
      <div className="venda-success-modal">
        <div className="venda-success-header">
          <div className="venda-success-icon">
            <CheckCircleIcon />
          </div>
          <h2 className="venda-success-title">Venda Realizada!</h2>
          <p className="venda-success-subtitle">OS #{venda.id} criada com sucesso</p>
        </div>

        <div className="venda-success-content">
          {/* Informações Básicas */}
          <div className="venda-success-basic-info">
            <div className="venda-success-client-summary">
              <div className="venda-success-client-avatar">{getClienteInitials(venda.cliente.nome)}</div>
              <div className="venda-success-client-name">
                <h3>{venda.cliente.nome}</h3>
                <p>{venda.cliente.email}</p>
              </div>
            </div>

            <div className="venda-success-sale-summary">
              <div className="venda-success-total-display">
                <span className="venda-success-total-label">Total</span>
                <span className="venda-success-total-value">{formatCurrency(venda.total)}</span>
              </div>
              <div className="venda-success-payment-method">
                {getFormaPagamentoIcon(venda.formaPagamento)}
                <span>{getFormaPagamentoLabel(venda.formaPagamento)}</span>
              </div>
            </div>
          </div>

          {/* Botão Ver Detalhes */}
          <button onClick={() => setShowDetails(!showDetails)} className="venda-success-details-toggle">
            <span>Ver Detalhes</span>
            {showDetails ? <ChevronUpIcon /> : <ChevronDownIcon />}
          </button>

          {/* Detalhes Expandidos */}
          {showDetails && (
            <div className="venda-success-details">
              {/* Informações da Venda */}
              <div className="venda-success-sale-info">
                <div className="venda-success-info-item">
                  <div className="venda-success-info-icon">
                    <CalendarIcon />
                  </div>
                  <div className="venda-success-info-text">
                    <p className="venda-success-info-label">Data</p>
                    <p className="venda-success-info-value">{formatDate(venda.data)}</p>
                  </div>
                </div>

                <div className="venda-success-info-item">
                  <div className="venda-success-info-icon">
                    <PackageIcon />
                  </div>
                  <div className="venda-success-info-text">
                    <p className="venda-success-info-label">Itens</p>
                    <p className="venda-success-info-value">{venda.items.length} produto(s)</p>
                  </div>
                </div>
              </div>

              {/* Lista de Produtos */}
              <div className="venda-success-products">
                <h4>
                  <PackageIcon />
                  Produtos/Serviços
                </h4>
                <div className="venda-success-products-list">
                  {venda.items.map((item, index) => (
                    <div key={index} className="venda-success-product-item">
                      <div>
                        <div className="venda-success-product-name">{item.produto.nome}</div>
                        <div className="venda-success-product-details">
                          {formatarQuantidade(item.quantidade)}x {formatCurrency(item.preco)}
                          {item.produto.unidadeMedida && ` (${item.produto.unidadeMedida})`}
                        </div>
                      </div>
                      <div className="venda-success-product-price">{formatCurrency(item.subtotal)}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Resumo Financeiro */}
              <div className="venda-success-summary">
                <div className="venda-success-summary-row letra">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(venda.subtotal)}</span>
                </div>
                {venda.desconto && venda.desconto > 0 && (
                  <div className="venda-success-summary-row discount">
                    <span>Desconto:</span>
                    <span>-{formatCurrency(venda.desconto)}</span>
                  </div>
                )}
                {venda.frete && venda.frete > 0 && (
                  <div className="venda-success-summary-row letra">
                    <span>
                      <TruckIcon />
                      Frete:
                    </span>
                    <span>+{formatCurrency(venda.frete)}</span>
                  </div>
                )}
                <div className="venda-success-summary-row total">
                  <span>Total:</span>
                  <span>{formatCurrency(venda.total)}</span>
                </div>
              </div>

              {/* Observações */}
              {venda.observacoes && (
                <div className="venda-success-observations">
                  <h5>
                    <MessageSquareIcon />
                    Observações:
                  </h5>
                  <p>{venda.observacoes}</p>
                </div>
              )}
            </div>
          )}

          {/* Botões de Ação */}
          <div className="venda-success-actions">
            <button
              onClick={handlePrintClick}
              disabled={isPrinting}
              className={`venda-success-btn venda-success-btn-print ${isPrinting ? "loading" : ""}`}
              title="Imprimir Ordem de Serviço"
            >
              {isPrinting ? <LoaderIcon /> : <PrinterIcon />}
              {isPrinting ? "Preparando..." : "Imprimir OS"}
            </button>

            <button
              onClick={handlePDFClick}
              className="venda-success-btn venda-success-btn-pdf"
              title="Salvar OS como PDF"
            >
              <DownloadIcon />
              Salvar PDF
            </button>

            <button
              onClick={onClose}
              disabled={isPrinting}
              className="venda-success-btn venda-success-btn-close"
              title="Concluir e fechar"
            >
              <XIcon />
              Concluir
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
