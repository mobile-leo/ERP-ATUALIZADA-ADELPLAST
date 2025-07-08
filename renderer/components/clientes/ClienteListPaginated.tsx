"use client"
import { useState, useEffect } from "react"
import type { Cliente } from "../common/types"

interface PaginationInfo {
  page: number
  limit: number
  total: number
  pages: number
}

interface PaginatedResponse {
  data: Cliente[]
  pagination: PaginationInfo
}

interface ClienteListPaginatedProps {
  onEdit: (cliente: Cliente) => void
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

const PhoneIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
)

const MailIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
)

const BuildingIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
    <path d="M6 12h4v4H6z" />
    <path d="M14 12h4v4h-4z" />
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

const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const UsersIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

const ClipboardIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
  </svg>
)

const MapPinIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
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

export function ClienteListPaginated({ onEdit, onDelete, onConfirm, refreshTrigger }: ClienteListPaginatedProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(50)
  const [clientes, setClientes] = useState<Cliente[]>([])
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

  // Load clientes with pagination
  const loadClientes = async (page: number, limit: number, search: string) => {
    try {
      setLoading(true)
      setError(null)

      if (window.electronAPI) {//@ts-ignore
        const response: PaginatedResponse = await window.electronAPI.clientes.getPaginated(page, limit, search)
        setClientes(response.data)
        setPagination(response.pagination)
      } else {
        // Fallback para desenvolvimento sem Electron
        const mockData: Cliente[] = []
        setClientes(mockData)
        setPagination({ page: 1, limit, total: 0, pages: 0 })
      }
    } catch (err) {
      console.error("Error loading clientes:", err)
      setError("Erro ao carregar clientes. Tente novamente.")
      setClientes([])
      setPagination({ page: 1, limit, total: 0, pages: 0 })
    } finally {
      setLoading(false)
    }
  }

  // Load data when page, limit, search or refresh trigger changes
  useEffect(() => {
    loadClientes(currentPage, itemsPerPage, debouncedSearchTerm)
  }, [currentPage, itemsPerPage, debouncedSearchTerm, refreshTrigger])

  const handleDelete = async (cliente: Cliente) => {
    const confirmed = await onConfirm({
      title: "Confirmar Exclusão",
      message: `Tem certeza que deseja deletar o cliente "${cliente.nome}"?\n\nEsta ação não pode ser desfeita.`,
      confirmText: "Sim, Deletar",
      cancelText: "Cancelar",
      type: "danger",
    })

    if (confirmed) {
      await onDelete(cliente.id)
      // Reload current page after deletion
      await loadClientes(currentPage, itemsPerPage, debouncedSearchTerm)
    }
  }

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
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
        <h3>Erro ao carregar clientes</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={() => loadClientes(currentPage, itemsPerPage, debouncedSearchTerm)}>
          Tentar Novamente
        </button>
      </div>
    )
  }

  return (
    <div className="cliente-list-container">
      <div className="list-header">
        <div className="list-title">
          <div className="list-title-icon">
            <ClipboardIcon />
          </div>
          <div className="list-title-content">
            <h3>Lista de Clientes</h3>
            <span className="client-count">
              {loading ? (
                <span className="loading-text">
                  <LoaderIcon />
                  Carregando...
                </span>
              ) : (
                `${pagination.total} cliente${pagination.total !== 1 ? "s" : ""} encontrado${pagination.total !== 1 ? "s" : ""}`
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
              placeholder="Buscar por nome, email, CNPJ, telefone, endereço ou ID..."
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
          <p>Carregando clientes...</p>
        </div>
      ) : clientes.length === 0 ? (
        debouncedSearchTerm ? (
          <div className="no-results">
            <div className="no-results-icon">
              <SearchIcon />
            </div>
            <h3>Nenhum resultado encontrado</h3>
            <p>Nenhum cliente encontrado para "{debouncedSearchTerm}"</p>
            <div className="search-suggestions">
              <p>💡 Dicas:</p>
              <ul>
                <li>• Verifique a ortografia</li>
                <li>• Tente termos mais gerais</li>
                <li>• Busque por nome, email, CNPJ, telefone, endereço ou ID</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <UsersIcon />
            </div>
            <h3>Nenhum cliente cadastrado</h3>
            <p>Comece cadastrando seu primeiro cliente usando o formulário acima.</p>
          </div>
        )
      ) : (
        <>
          <div className="cliente-grid">
            {clientes.map((cliente) => (
              <div key={cliente.id} className="cliente-card">
                <div className="card-header">
                  <div className="client-avatar">{cliente.nome.charAt(0).toUpperCase()}</div>
                  <div className="client-info">
                    <h4 className="client-name">{highlightSearchTerm(cliente.nome, debouncedSearchTerm)}</h4>
                    <span className="client-id">
                      ID: #{highlightSearchTerm(cliente.id.toString(), debouncedSearchTerm)}
                    </span>
                  </div>
                </div>

                <div className="card-content">
                  <div className="info-row">
                    <span className="info-icon">
                      <PhoneIcon />
                    </span>
                    <span className="info-text">
                      {highlightSearchTerm(displayValue(cliente.telefone), debouncedSearchTerm)}
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-icon">
                      <MailIcon />
                    </span>
                    <span className="info-text">
                      {highlightSearchTerm(displayValue(cliente.email), debouncedSearchTerm)}
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-icon">
                      <BuildingIcon />
                    </span>
                    <span className="info-text">
                      {highlightSearchTerm(displayValue(cliente.cnpj), debouncedSearchTerm)}
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-icon">
                      <MapPinIcon />
                    </span>
                    <span className="info-text">
                      {highlightSearchTerm(displayValue(cliente.endereco), debouncedSearchTerm)}
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-icon">
                      <CalendarIcon />
                    </span>
                    <span className="info-text">Cadastrado em {formatDate(cliente.dataCadastro ?? "")}</span>
                  </div>
                </div>

                <div className="card-actions">
                  <button className="btn-edit" onClick={() => onEdit(cliente)} title="Editar cliente">
                    <EditIcon />
                    Editar
                  </button>
                  <button className="btn-delete" onClick={() => handleDelete(cliente)} title="Excluir cliente">
                    <TrashIcon />
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.pages > 1 && (
            <div className="pagination-container">
              <div className="pagination-info">
                <span>
                  Mostrando {(pagination.page - 1) * pagination.limit + 1} a{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total} cliente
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
