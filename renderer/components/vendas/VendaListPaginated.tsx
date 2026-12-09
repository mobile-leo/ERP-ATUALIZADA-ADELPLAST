"use client"
import { useState, useEffect } from "react"
import type { Cliente, Produto, Venda } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"

interface PaginationInfo {
  page: number
  limit: number
  total: number
  pages: number
}

interface PaginatedResponse {
  data: Venda[]
  pagination: PaginationInfo
}

interface VendaListPaginatedProps {
  clientes: Cliente[]
  produtos: Produto[]
  onEdit?: (venda: Venda) => void
  onDelete?: (id: number) => void
  onPrint?: (venda: Venda) => void
  onConfirm?: (options: {
    title: string
    message: string
    confirmText?: string
    cancelText?: string
    type?: "danger" | "warning" | "info"
  }) => Promise<boolean>
  refreshTrigger?: number
}

// Ícones SVG otimizados
const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
)

const EditIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
)

const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3,6 5,6 21,6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

const PrinterIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="6,9 6,2 18,2 18,9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
)

const CalendarIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const UserIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

const PackageIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
  </svg>
)

const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const ShoppingCartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
)

const ClipboardIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
  </svg>
)

const ChevronLeftIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="15,18 9,12 15,6" />
  </svg>
)

const ChevronRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="9,18 15,12 9,6" />
  </svg>
)

const LoaderIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="animate-spin"
  >
    <path d="M21 12a9 9 0 11-6.219-8.56" />
  </svg>
)

const DownloadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7,10 12,15 17,10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
)

const CreditCardIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
)

const TruckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="3" width="15" height="13" />
    <polygon points="16,8 20,8 23,11 23,16 16,16" />
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="18.5" r="2.5" />
  </svg>
)

const TagIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
)

const MessageCircleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
)

export function VendaListPaginated({ 
  clientes, 
  produtos, 
  onEdit, 
  onDelete, 
  onPrint, 
  onConfirm, 
  refreshTrigger 
}: VendaListPaginatedProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [vendas, setVendas] = useState<Venda[]>([])
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 25,
    total: 0,
    pages: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedVenda, setExpandedVenda] = useState<number | null>(null)
  const [loadingPrint, setLoadingPrint] = useState<number | null>(null)

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
      setCurrentPage(1) // Reset to first page when searching
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  // Load vendas with pagination
  const loadVendas = async (page: number, limit: number, search: string) => {
    try {
      setLoading(true)
      setError(null)

      if (window.electronAPI) {//@ts-ignore
        const response: PaginatedResponse = await window.electronAPI.vendas.getPaginated(page, limit, search)
        setVendas(response.data)
        setPagination(response.pagination)
      } else {
        // Fallback para desenvolvimento sem Electron
        const mockData: Venda[] = []
        setVendas(mockData)
        setPagination({ page: 1, limit, total: 0, pages: 0 })
      }
    } catch (err) {
      console.error("Error loading vendas:", err)
      setError("Erro ao carregar vendas. Tente novamente.")
      setVendas([])
      setPagination({ page: 1, limit, total: 0, pages: 0 })
    } finally {
      setLoading(false)
    }
  }

  // Load data when page, limit, search or refresh trigger changes
  useEffect(() => {
    loadVendas(currentPage, itemsPerPage, debouncedSearchTerm)
  }, [currentPage, itemsPerPage, debouncedSearchTerm, refreshTrigger])

  const handleDelete = async (venda: Venda) => {
    if (!onDelete || !onConfirm) return

    const cliente = clientes.find((c) => c.id === venda.clienteId)
    const clienteNome = cliente?.nome || venda.clienteNome || "Cliente não informado"

    const confirmed = await onConfirm({
      title: "Confirmar Exclusão",
      message: `Tem certeza que deseja excluir a venda #${venda.id} para ${clienteNome}?\n\nEsta ação não pode ser desfeita.`,
      confirmText: "Sim, Deletar",
      cancelText: "Cancelar",
      type: "danger",
    })

    if (confirmed) {
      await onDelete(venda.id)
      // Reload current page after deletion
      await loadVendas(currentPage, itemsPerPage, debouncedSearchTerm)
    }
  }

  const handlePrint = async (venda: Venda) => {
    if (!onPrint || loadingPrint === venda.id) return

    setLoadingPrint(venda.id)

    try {
      console.log("🖨️ Imprimindo OS #" + venda.id)

      if (window.showToast) {
        window.showToast("🖨️ Impressão", "Preparando impressão...", "info")
      }

      await onPrint(venda)

      if (window.showToast) {
        window.showToast("✅ Sucesso", "Impressão enviada com sucesso!", "success")
      }
    } catch (error) {
      console.error("❌ Erro ao imprimir:", error)
      if (window.showToast) {
        const errorMessage =
          error instanceof Error ? error.message : typeof error === "string" ? error : "Erro desconhecido"
        window.showToast("❌ Erro", `Erro ao imprimir: ${errorMessage}`, "error")
      }
    } finally {
      setLoadingPrint(null)
    }
  }

  const handleGeneratePDF = async (venda: Venda) => {
    try {
      console.log("📄 Gerando PDF da OS #" + venda.id)

      const vendaId = typeof venda.id === "number" ? venda.id : Number.parseInt(String(venda.id), 10)

      if (isNaN(vendaId) || vendaId <= 0) {
        throw new Error(`ID da venda inválido: ${venda.id}`)
      }

      const cliente = clientes.find((c) => c.id === venda.clienteId) || {
        id: venda.clienteId || 0,
        nome: venda.clienteNome || "Cliente não informado",
        email: "",
        telefone: "",
        cnpj: "",
        endereco: "",
        dataCadastro: new Date().toISOString(),
      }

      const vendaFormatada = {
        id: vendaId,
        cliente: cliente,
        items:
          venda.itens?.map((item) => {
            const produtoCompleto = produtos.find((p) => p.id === item.produtoId)

            return {
              produto: {
                id: item.produtoId || produtoCompleto?.id || 0,
                nome: item.produtoNome || produtoCompleto?.nome || "Produto",
                unidadeMedida: produtoCompleto?.unidadeMedida || "UN",
                cor: produtoCompleto?.cor || "",
                tamanho: produtoCompleto?.tamanho || "",
                espessura: produtoCompleto?.espessura || "",
                preco: produtoCompleto?.preco || item.precoUnitario || 0,
                estoque: produtoCompleto?.estoque || 0,
              },
              quantidade: item.quantidade || 1,
              preco: item.precoUnitario || 0,
              subtotal: Math.round((item.quantidade || 1) * (item.precoUnitario || 0) * 100) / 100,
            }
          }) || [],
        subtotal: (venda.total || 0) - (venda.frete || 0) + (venda.desconto || 0),
        desconto: venda.desconto || 0,
        frete: venda.frete || 0,
        total: venda.total || 0,
        formaPagamento: venda.formaPagamento || "Não informado",
        observacoes: venda.observacoes || "",
        responsavelVenda: venda.responsavelVenda || "",
        responsavelProduto: venda.responsavelProduto || "",
        data: venda.dataVenda || new Date().toISOString(),
      }
      //@ts-ignore
      if (window.electronAPI?.generateOSPDF) {//@ts-ignore
        const result = await window.electronAPI.generateOSPDF(vendaFormatada)

        if (result.success) {
          if (window.showToast) {
            window.showToast("✅ Sucesso", `PDF salvo: ${result.fileName}`, "success")
          }
        } else {
          if (window.showToast) {
            window.showToast("❌ Erro", result.error || "Erro ao gerar PDF", "error")
          }
        }
      } else {
        console.error("❌ electronAPI.generateOSPDF não disponível")
        if (window.showToast) {
          window.showToast("❌ Erro", "Função de PDF não disponível", "error")
        }
      }
    } catch (error) {
      console.error("❌ Erro ao gerar PDF:", error)
      if (window.showToast) {
        const errorMessage =
          error instanceof Error ? error.message : typeof error === "string" ? error : "Erro desconhecido"
        window.showToast("❌ Erro", `Erro ao gerar PDF: ${errorMessage}`, "error")
      }
    }
  }

  const formatCurrency = (value: number | undefined | null) => {
    if (typeof value !== "number" || isNaN(value)) {
      return "R$ 0,00"
    }
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) return "N/A"
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return "N/A"
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  }

  const formatDateTime = (dateString: string | undefined | null) => {
    if (!dateString) return "N/A"
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return "N/A"
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const highlightSearchTerm = (text: string, searchTerm: string) => {
    if (!searchTerm.trim() || !text) return text

    const term = searchTerm.trim()
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi")
    const parts = text.split(regex)

    return parts.map((part, index) => {
      const isMatch = part.toLowerCase() === term.toLowerCase()
      return isMatch ? (
        <mark key={index} className="search-highlight">
          {part}
        </mark>
      ) : (
        part
      )
    })
  }

  const displayValue = (value: string | undefined): string => {
    return value && value.trim() ? value : "N/A"
  }

  const clearSearch = () => {
    setSearchTerm("")
  }

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.pages) {
      setCurrentPage(newPage)
    }
  }

  const handleItemsPerPageChange = (newLimit: number) => {
    setItemsPerPage(newLimit)
    setCurrentPage(1)
  }

  const toggleExpanded = (vendaId: number) => {
    setExpandedVenda(expandedVenda === vendaId ? null : vendaId)
  }

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages = []
    const maxVisiblePages = 5
    const { page: currentPage, pages: totalPages } = pagination

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      const startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2))
      const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)

      if (startPage > 1) {
        pages.push(1)
        if (startPage > 2) pages.push("...")
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i)
      }

      if (endPage < totalPages) {
        if (endPage < totalPages - 1) pages.push("...")
        pages.push(totalPages)
      }
    }

    return pages
  }

  const totalVendas = vendas.reduce((acc, venda) => acc + (venda.total || 0), 0)

  if (error) {
    return (
      <div className="error-state">
        <div className="error-icon">❌</div>
        <h3>Erro ao carregar vendas</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={() => loadVendas(currentPage, itemsPerPage, debouncedSearchTerm)}>
          Tentar Novamente
        </button>
      </div>
    )
  }

  return (
    <div className="venda-list-container">
      <div className="list-header">
        <div className="list-title">
          <div className="list-title-icon">
            <ClipboardIcon />
          </div>
          <div className="list-title-content">
            <h3>Histórico de Vendas</h3>
            <span className="sales-count">
              {loading ? (
                <span className="loading-text">
                  <LoaderIcon />
                  Carregando...
                </span>
              ) : (
                `${pagination.total} venda${pagination.total !== 1 ? "s" : ""} encontrada${pagination.total !== 1 ? "s" : ""} • Total: ${formatCurrency(totalVendas)}`
              )}
            </span>
          </div>
        </div>

        <div className="list-controls">
          <div className="search-box">
            <div className="search-icon">
              <SearchIcon />
            </div>
            <input
              type="text"
              placeholder="Buscar por cliente, produto, responsável, ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            {searchTerm && (
              <button className="search-clear-btn" onClick={clearSearch} title="Limpar busca">
                <XIcon />
              </button>
            )}
          </div>

          <div className="items-per-page">
            <label htmlFor="itemsPerPage">Itens por página:</label>
            <select
              id="itemsPerPage"
              value={itemsPerPage}
              onChange={(e) => handleItemsPerPageChange(Number(e.target.value))}
              className="items-per-page-select"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <LoaderIcon />
          <p>Carregando vendas...</p>
        </div>
      ) : vendas.length === 0 ? (
        debouncedSearchTerm ? (
          <div className="no-results">
            <div className="no-results-icon">
              <SearchIcon />
            </div>
            <h3>Nenhum resultado encontrado</h3>
            <p>Nenhuma venda encontrada para "{debouncedSearchTerm}"</p>
            <div className="search-suggestions">
              <p>💡 Dicas:</p>
              <ul>
                <li>• Verifique a ortografia</li>
                <li>• Tente termos mais gerais</li>
                <li>• Busque por cliente, produto, responsável ou ID</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <ShoppingCartIcon />
            </div>
            <h3>Nenhuma venda encontrada</h3>
            <p>As vendas realizadas aparecerão aqui.</p>
          </div>
        )
      ) : (
        <>
          <div className="venda-grid">
            {vendas.map((venda) => {
              const cliente = clientes.find((c) => c.id === venda.clienteId)
              const clienteNome = cliente?.nome || venda.clienteNome || "Cliente não informado"
              const isExpanded = expandedVenda === venda.id
              const isLoadingPrint = loadingPrint === venda.id

              return (
                <div key={venda.id} className="venda-card">
                  <div className="card-header">
                    <div className="sale-avatar">#{venda.id}</div>
                    <div className="sale-info">
                      <h4 className="sale-client">{highlightSearchTerm(clienteNome, debouncedSearchTerm)}</h4>
                      <p className="sale-date">{formatDate(venda.dataVenda)}</p>
                    </div>
                    <div className="sale-total">{formatCurrency(venda.total)}</div>
                  </div>

                  <div className="card-content">
                    <div className="info-row">
                      <span className="info-icon">
                        <CalendarIcon />
                      </span>
                      <span className="info-text">{formatDateTime(venda.dataVenda)}</span>
                    </div>

                    <div className="info-row">
                      <span className="info-icon">
                        <PackageIcon />
                      </span>
                      <span className="info-text">
                        {venda.itens?.length || 0} item{(venda.itens?.length || 0) !== 1 ? "s" : ""}
                      </span>
                    </div>

                    {cliente?.email && (
                      <div className="info-row">
                        <span className="info-icon">
                          <UserIcon />
                        </span>
                        <span className="info-text">{highlightSearchTerm(cliente.email, debouncedSearchTerm)}</span>
                      </div>
                    )}

                    {venda.responsavelVenda && (
                      <div className="info-row">
                        <span className="info-icon">
                          <UserIcon />
                        </span>
                        <span className="info-text">Venda: {highlightSearchTerm(venda.responsavelVenda, debouncedSearchTerm)}</span>
                      </div>
                    )}

                    {venda.responsavelProduto && (
                      <div className="info-row">
                        <span className="info-icon">
                          <PackageIcon />
                        </span>
                        <span className="info-text">Produto: {highlightSearchTerm(venda.responsavelProduto, debouncedSearchTerm)}</span>
                      </div>
                    )}

                    {venda.formaPagamento && (
                      <div className="info-row">
                        <span className="info-icon">
                          <CreditCardIcon />
                        </span>
                        <span className="info-text">Pagamento: {venda.formaPagamento}</span>
                      </div>
                    )}

                    {typeof venda.frete === "number" && venda.frete > 0 && (
                      <div className="info-row">
                        <span className="info-icon">
                          <TruckIcon />
                        </span>
                        <span className="info-text">Frete: {formatCurrency(venda.frete)}</span>
                      </div>
                    )}

                    {typeof venda.desconto === "number" && venda.desconto > 0 && (
                      <div className="info-row">
                        <span className="info-icon">
                          <TagIcon />
                        </span>
                        <span className="info-text">Desconto: {formatCurrency(venda.desconto)}</span>
                      </div>
                    )}

                    {venda.observacoes && (
                      <div className="info-row">
                        <span className="info-icon">
                          <MessageCircleIcon />
                        </span>
                        <span className="info-text">{highlightSearchTerm(venda.observacoes, debouncedSearchTerm)}</span>
                      </div>
                    )}
                  </div>

                  {/* Produtos expandidos */}
                  {isExpanded && venda.itens && venda.itens.length > 0 && (
                    <div className="card-products">
                      <h5>Produtos:</h5>
                      <div className="products-list">
                        {venda.itens.map((item, index) => (
                          <div key={index} className="product-item">
                            <span className="product-name">{highlightSearchTerm(item.produtoNome, debouncedSearchTerm)}</span>
                            <span className="product-details">
                              {formatarQuantidade(item.quantidade)}x {formatCurrency(item.precoUnitario)} = {formatCurrency(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="card-actions">
                    <button
                      className="btn-expand"
                      onClick={() => toggleExpanded(venda.id)}
                      title={isExpanded ? "Recolher detalhes" : "Ver detalhes"}
                    >
                      {isExpanded ? "Recolher" : "Detalhes"}
                    </button>

                    {onPrint && (
                      <button
                        className={`btn-print2 ${isLoadingPrint ? "loading" : ""}`}
                        onClick={() => handlePrint(venda)}
                        title={isLoadingPrint ? "Imprimindo..." : "Imprimir OS"}
                        disabled={isLoadingPrint}
                      >
                        {isLoadingPrint ? <LoaderIcon /> : <PrinterIcon />}
                      </button>
                    )}

                    <button className="btn-pdf" onClick={() => handleGeneratePDF(venda)} title="Salvar PDF">
                      <DownloadIcon />
                    </button>

                    {onEdit && (
                      <button className="btn-edit" onClick={() => onEdit(venda)} title="Editar">
                        <EditIcon />
                      </button>
                    )}

                    {onDelete && (
                      <button className="btn-delete" onClick={() => handleDelete(venda)} title="Excluir">
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination Controls */}
          {pagination.pages > 1 && (
            <div className="pagination-container">
              <div className="pagination-info">
                <span>
                  Mostrando {(pagination.page - 1) * pagination.limit + 1} a{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total} venda
                  {pagination.total !== 1 ? "s" : ""}
                </span>
              </div>

              <div className="pagination-controls">
                <button
                  className="pagination-btn"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  title="Página anterior"
                >
                  <ChevronLeftIcon />
                </button>

                {getPageNumbers().map((pageNum, index) => (
                  <button
                    key={index}
                    className={`pagination-btn ${
                      pageNum === pagination.page ? "active" : ""
                    } ${pageNum === "..." ? "dots" : ""}`}
                    onClick={() => typeof pageNum === "number" && handlePageChange(pageNum)}
                    disabled={pageNum === "..."}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  className="pagination-btn"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                  title="Próxima página"
                >
                  <ChevronRightIcon />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}