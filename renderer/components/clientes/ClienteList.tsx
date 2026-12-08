"use client"
import { useState, useMemo } from "react"
import type { Cliente } from "../common/types"

interface ClienteListProps {
  clientes: Cliente[]
  onEdit: (cliente: Cliente) => void
  onDelete: (id: number) => void
  onConfirm: (options: {
    title: string
    message: string
    confirmText?: string
    cancelText?: string
    type?: "danger" | "warning" | "info"
  }) => Promise<boolean>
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

export function ClienteList({ clientes, onEdit, onDelete, onConfirm }: ClienteListProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState<"nome" | "dataCadastro">("nome")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc")

  const handleDelete = async (cliente: Cliente) => {
    const confirmed = await onConfirm({
      title: "Confirmar Exclusão",
      message: `Tem certeza que deseja deletar o cliente "${cliente.nome}"?\n\nEsta ação não pode ser desfeita.`,
      confirmText: "Sim, Deletar",
      cancelText: "Cancelar",
      type: "danger",
    })

    if (confirmed) {
      onDelete(cliente.id)
    }
  }

  // Função de busca otimizada com useMemo
  const filteredClientes = useMemo(() => {
    let filtered = clientes

    // Aplicar filtro de busca
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase()
      const termDigits = term.replace(/\D/g, "")
      filtered = clientes.filter((cliente) => {
        // CNPJ, telefone e e-mail são opcionais e podem vir nulos do banco
        const cnpj = (cliente.cnpj ?? "").toLowerCase()
        const telefone = (cliente.telefone ?? "").toLowerCase()
        const searchableFields = [
          cliente.id.toString(),
          (cliente.nome ?? "").toLowerCase(),
          (cliente.email ?? "").toLowerCase(),
          cnpj,
          telefone,
          (cliente.endereco ?? "").toLowerCase(),
        ]
        const matchesText = searchableFields.some((field) => field.includes(term))
        // Permite buscar CNPJ e telefone só pelos números, mesmo que estejam formatados
        const matchesDigits =
          termDigits.length > 0 &&
          (cnpj.replace(/\D/g, "").includes(termDigits) || telefone.replace(/\D/g, "").includes(termDigits))
        return matchesText || matchesDigits
      })
    }

    // Aplicar ordenação (em uma cópia, para não alterar a lista recebida)
    return [...filtered].sort((a, b) => {
      let comparison = 0
      if (sortBy === "nome") {
        comparison = (a.nome ?? "").localeCompare(b.nome ?? "")
      } else {
        comparison = new Date(a.dataCadastro ?? "").getTime() - new Date(b.dataCadastro ?? "").getTime()
      }
      return sortOrder === "asc" ? comparison : -comparison
    })
  }, [clientes, searchTerm, sortBy, sortOrder])

  const handleSort = (field: "nome" | "dataCadastro") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortBy(field)
      setSortOrder("asc")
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

  if (clientes.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <UsersIcon />
        </div>
        <h3>Nenhum cliente cadastrado</h3>
        <p>Comece cadastrando seu primeiro cliente usando o formulário acima.</p>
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
              {filteredClientes.length} de {clientes.length} cliente{filteredClientes.length !== 1 ? "s" : ""}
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

          <div className="sort-controls">
            <button className={`sort-btn ${sortBy === "nome" ? "active" : ""}`} onClick={() => handleSort("nome")}>
              Nome {sortBy === "nome" && (sortOrder === "asc" ? "↑" : "↓")}
            </button>
            <button
              className={`sort-btn ${sortBy === "dataCadastro" ? "active" : ""}`}
              onClick={() => handleSort("dataCadastro")}
            >
              Data {sortBy === "dataCadastro" && (sortOrder === "asc" ? "↑" : "↓")}
            </button>
          </div>
        </div>
      </div>

      <div className="cliente-grid">
        {filteredClientes.map((cliente) => (
          <div key={cliente.id} className="cliente-card">
            <div className="card-header">
              <div className="client-avatar">{cliente.nome.charAt(0).toUpperCase()}</div>
              <div className="client-info">
                <h4 className="client-name">{highlightSearchTerm(cliente.nome, searchTerm)}</h4>
                <span className="client-id">ID: #{highlightSearchTerm(cliente.id.toString(), searchTerm)}</span>
              </div>
            </div>

            <div className="card-content">
              <div className="info-row">
                <span className="info-icon">
                  <PhoneIcon />
                </span>
                <span className="info-text">{highlightSearchTerm(displayValue(cliente.telefone), searchTerm)}</span>
              </div>
              <div className="info-row">
                <span className="info-icon">
                  <MailIcon />
                </span>
                <span className="info-text">{highlightSearchTerm(displayValue(cliente.email), searchTerm)}</span>
              </div>
              <div className="info-row">
                <span className="info-icon">
                  <BuildingIcon />
                </span>
                <span className="info-text">{highlightSearchTerm(displayValue(cliente.cnpj), searchTerm)}</span>
              </div>
              <div className="info-row">
                <span className="info-icon">
                  <MapPinIcon />
                </span>
                <span className="info-text">{highlightSearchTerm(displayValue(cliente.endereco), searchTerm)}</span>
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

      {filteredClientes.length === 0 && searchTerm && (
        <div className="no-results">
          <div className="no-results-icon">
            <SearchIcon />
          </div>
          <h3>Nenhum resultado encontrado</h3>
          <p>Nenhum cliente encontrado para "{searchTerm}"</p>
          <div className="search-suggestions">
            <p>💡 Dicas:</p>
            <ul>
              <li>• Verifique a ortografia</li>
              <li>• Tente termos mais gerais</li>
              <li>• Busque por nome, email, CNPJ, telefone, endereço ou ID</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
