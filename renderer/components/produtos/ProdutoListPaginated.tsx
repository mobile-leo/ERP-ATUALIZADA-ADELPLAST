"use client"
import { useState, useEffect } from "react"
import type { Produto } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"

interface PaginationInfo {
  page: number
  limit: number
  total: number
  pages: number
}

interface PaginatedResponse {
  data: Produto[]
  pagination: PaginationInfo
}

interface ProdutoListPaginatedProps {
  onEdit: (produto: Produto) => void
  onDelete: (id: number) => void
  onConfirm: (options: {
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

const DollarSignIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
)

const BarChartIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="20" x2="12" y2="10" />
    <line x1="18" y1="20" x2="18" y2="4" />
    <line x1="6" y1="20" x2="6" y2="16" />
  </svg>
)

const ScaleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M16 11V7a4 4 0 0 0-8 0v4" />
    <path d="M5 9h14l-1 8H6l-1-8z" />
  </svg>
)

const TagIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
)

const PaletteIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="13.5" cy="6.5" r=".5" />
    <circle cx="17.5" cy="10.5" r=".5" />
    <circle cx="8.5" cy="7.5" r=".5" />
    <circle cx="6.5" cy="12.5" r=".5" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
)

const RulerIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21.3 8.7l-9.6-9.6c-.4-.4-1-.4-1.4 0l-9.6 9.6c-.4.4-.4 1 0 1.4l9.6 9.6c.4.4 1 .4 1.4 0l9.6-9.6c.4-.4.4-1 0-1.4z" />
    <line x1="7" y1="7" x2="7" y2="10" />
    <line x1="11" y1="11" x2="11" y2="14" />
    <line x1="17" y1="17" x2="17" y2="20" />
  </svg>
)

const LayersIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="12,2 2,7 12,12 22,7 12,2" />
    <polyline points="2,17 12,22 22,17" />
    <polyline points="2,12 12,17 22,12" />
  </svg>
)

const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const PackageIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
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

export function ProdutoListPaginated({ onEdit, onDelete, onConfirm, refreshTrigger }: ProdutoListPaginatedProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(50)
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 50,
    total: 0,
    pages: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
      setCurrentPage(1) // Reset to first page when searching
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  // Load produtos with pagination
  const loadProdutos = async (page: number, limit: number, search: string) => {
    try {
      setLoading(true)
      setError(null)

      if (window.electronAPI) {//@ts-ignore
        const response: PaginatedResponse = await window.electronAPI.produtos.getPaginated(page, limit, search)
        setProdutos(response.data)
        setPagination(response.pagination)
      } else {
        // Fallback para desenvolvimento sem Electron
        const mockData: Produto[] = []
        setProdutos(mockData)
        setPagination({ page: 1, limit, total: 0, pages: 0 })
      }
    } catch (err) {
      console.error("Error loading produtos:", err)
      setError("Erro ao carregar produtos. Tente novamente.")
      setProdutos([])
      setPagination({ page: 1, limit, total: 0, pages: 0 })
    } finally {
      setLoading(false)
    }
  }

  // Load data when page, limit, search or refresh trigger changes
  useEffect(() => {
    loadProdutos(currentPage, itemsPerPage, debouncedSearchTerm)
  }, [currentPage, itemsPerPage, debouncedSearchTerm, refreshTrigger])

  const handleDelete = async (produto: Produto) => {
    const confirmed = await onConfirm({
      title: "Confirmar Exclusão",
      message: `Tem certeza que deseja deletar o produto "${produto.nome}"?\n\nEsta ação não pode ser desfeita.`,
      confirmText: "Sim, Deletar",
      cancelText: "Cancelar",
      type: "danger",
    })

    if (confirmed) {
      await onDelete(produto.id)
      // Reload current page after deletion
      await loadProdutos(currentPage, itemsPerPage, debouncedSearchTerm)
    }
  }

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  }

  const formatPrice = (price: number) => {
    return price.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    })
  }

  const getStockStatus = (estoque: number) => {
    if (estoque === 0) return { status: "out", label: "Sem estoque", color: "#e53e3e" }
    if (estoque < 10) return { status: "low", label: "Estoque baixo", color: "#ed8936" }
    return { status: "ok", label: "Em estoque", color: "#38a169" }
  }

  const getColorDot = (cor: string) => {
    const colorMap: { [key: string]: string } = {
      vermelho: "#dc2626",
      azul: "#2563eb",
      verde: "#16a34a",
      amarelo: "#ca8a04",
      preto: "#000000",
      branco: "#ffffff",
      rosa: "#ec4899",
      roxo: "#9333ea",
      laranja: "#ea580c",
      cinza: "#6b7280",
      marrom: "#92400e",
      bege: "#d6d3d1",
    }

    const color = colorMap[cor.toLowerCase()] || "#6b7280"
    return (
      <span
        className="color-dot"
        style={{
          backgroundColor: color,
          border: cor.toLowerCase() === "branco" ? "1px solid #d1d5db" : "none",
        }}
      />
    )
  }

  // Função para destacar texto encontrado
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
    setCurrentPage(1) // Reset to first page when changing items per page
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

  if (error) {
    return (
      <div className="error-state">
        <div className="error-icon">❌</div>
        <h3>Erro ao carregar produtos</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={() => loadProdutos(currentPage, itemsPerPage, debouncedSearchTerm)}>
          Tentar Novamente
        </button>
      </div>
    )
  }

  return (
    <div className="produto-list-container">
      <div className="list-header">
        <div className="list-title">
          <div className="list-title-icon">
            <ClipboardIcon />
          </div>
          <div className="list-title-content">
            <h3>Lista de Produtos</h3>
            <span className="product-count">
              {loading ? (
                <span className="loading-text">
                  <LoaderIcon />
                  Carregando...
                </span>
              ) : (
                `${pagination.total} produto${pagination.total !== 1 ? "s" : ""} encontrado${pagination.total !== 1 ? "s" : ""}`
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
              placeholder="Buscar por nome, ID, preço, cor, tamanho, espessura..."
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
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <LoaderIcon />
          <p>Carregando produtos...</p>
        </div>
      ) : produtos.length === 0 ? (
        debouncedSearchTerm ? (
          <div className="no-results">
            <div className="no-results-icon">
              <SearchIcon />
            </div>
            <h3>Nenhum resultado encontrado</h3>
            <p>Nenhum produto encontrado para "{debouncedSearchTerm}"</p>
            <div className="search-suggestions">
              <p>💡 Dicas:</p>
              <ul>
                <li>• Verifique a ortografia</li>
                <li>• Tente termos mais gerais</li>
                <li>• Busque por nome, ID, preço, cor, tamanho ou espessura</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <PackageIcon />
            </div>
            <h3>Nenhum produto cadastrado</h3>
            <p>Comece cadastrando seu primeiro produto usando o formulário acima.</p>
          </div>
        )
      ) : (
        <>
          <div className="produto-grid">
            {produtos.map((produto) => {
              const stockStatus = getStockStatus(produto.estoque)

              return (
                <div key={produto.id} className="produto-card">
                  <div className="card-header">
                    <div className="product-avatar">{produto.nome.charAt(0).toUpperCase()}</div>
                    <div className="product-info">
                      <h4 className="product-name">{highlightSearchTerm(produto.nome, debouncedSearchTerm)}</h4>
                      {produto.customId && (
                        <span className="product-id">
                          ID: #{highlightSearchTerm(produto.customId, debouncedSearchTerm)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="card-content">
                    <div className="info-row">
                      <span className="info-icon">
                        <DollarSignIcon />
                      </span>
                      <span className="info-text price">{formatPrice(produto.preco)}</span>
                    </div>

                    <div className="info-row">
                      <span className="info-icon">
                        <BarChartIcon />
                      </span>
                      <div className="stock-info">
                        <span className="info-text">
                          {formatarQuantidade(produto.estoque)} {produto.unidadeMedida || "UN"}
                        </span>
                        <span className="stock-status" style={{ backgroundColor: stockStatus.color }}>
                          {stockStatus.label}
                        </span>
                      </div>
                    </div>

                    {produto.cor && (
                      <div className="info-row">
                        <span className="info-icon">
                          <PaletteIcon />
                        </span>
                        <div className="color-info">
                          {getColorDot(produto.cor)}
                          <span className="info-text color-text">
                            {highlightSearchTerm(produto.cor, debouncedSearchTerm)}
                          </span>
                        </div>
                      </div>
                    )}

                    {produto.tamanho && (
                      <div className="info-row">
                        <span className="info-icon">
                          <RulerIcon />
                        </span>
                        <span className="info-text tamanho">
                          {highlightSearchTerm(produto.tamanho, debouncedSearchTerm)}
                        </span>
                      </div>
                    )}

                    {produto.espessura && (
                      <div className="info-row">
                        <span className="info-icon">
                          <LayersIcon />
                        </span>
                        <span className="info-text espessura">
                          {highlightSearchTerm(produto.espessura, debouncedSearchTerm)}
                        </span>
                      </div>
                    )}

                    {produto.unidadeMedida && (
                      <div className="info-row">
                        <span className="info-icon">
                          <ScaleIcon />
                        </span>
                        <span className="info-text unidade">{produto.unidadeMedida}</span>
                      </div>
                    )}

                    {produto.customId && (
                      <div className="info-row">
                        <span className="info-icon">
                          <TagIcon />
                        </span>
                        <span className="info-text custom-id">
                          #{highlightSearchTerm(produto.customId, debouncedSearchTerm)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="card-actions">
                    <button className="btn-edit" onClick={() => onEdit(produto)} title="Editar produto">
                      <EditIcon />
                      Editar
                    </button>
                    <button className="btn-delete" onClick={() => handleDelete(produto)} title="Excluir produto">
                      <TrashIcon />
                      Excluir
                    </button>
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
                  {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total} produto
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
