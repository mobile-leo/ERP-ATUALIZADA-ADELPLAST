"use client"
import { useState } from "react"
import type { Produto } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"

interface ProdutoListProps {
  produtos: Produto[]
  onEdit: (produto: Produto) => void
  onDelete: (id: number) => void
  onConfirm: (options: {
    title: string
    message: string
    confirmText?: string
    cancelText?: string
    type?: "danger" | "warning" | "info"
  }) => Promise<boolean>
}

// Ícones SVG profissionais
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

export function ProdutoList({ produtos, onEdit, onDelete, onConfirm }: ProdutoListProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState<"nome" | "preco" | "estoque">("nome")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc")
  const [filterUnidade, setFilterUnidade] = useState("")
  const [filterCor, setFilterCor] = useState("")

  const handleDelete = async (produto: Produto) => {
    const confirmed = await onConfirm({
      title: "Confirmar Exclusão",
      message: `Tem certeza que deseja deletar o produto "${produto.nome}"?\n\nEsta ação não pode ser desfeita.`,
      confirmText: "Sim, Deletar",
      cancelText: "Cancelar",
      type: "danger",
    })

    if (confirmed) {
      onDelete(produto.id)
    }
  }

  const unidades = [...new Set(produtos.map((p) => p.unidadeMedida).filter(Boolean))]
  const cores = [...new Set(produtos.map((p) => p.cor).filter(Boolean))]

  const filterProdutos = (produtos: Produto[], searchTerm: string) => {
    if (!searchTerm.trim()) return produtos

    const term = searchTerm.trim().toLowerCase()

    return produtos.filter((produto) => {
      const searchableFields = [
        produto.id.toString(),
        produto.nome.toLowerCase(),
        produto.customId?.toLowerCase() || "",
        produto.unidadeMedida?.toLowerCase() || "",
        produto.cor?.toLowerCase() || "",
        produto.tamanho?.toLowerCase() || "",
        produto.espessura?.toLowerCase() || "",
        produto.preco.toString(),
        formatarQuantidade(produto.estoque),
      ]

      return searchableFields.some((field) => field.includes(term))
    })
  }

  const filteredProdutos = filterProdutos(produtos, searchTerm)
    .filter((produto) => !filterUnidade || produto.unidadeMedida === filterUnidade)
    .filter((produto) => !filterCor || produto.cor === filterCor)
    .sort((a, b) => {
      let comparison = 0
      if (sortBy === "nome") {
        comparison = a.nome.localeCompare(b.nome)
      } else if (sortBy === "preco") {
        comparison = a.preco - b.preco
      } else if (sortBy === "estoque") {
        comparison = a.estoque - b.estoque
      }
      return sortOrder === "asc" ? comparison : -comparison
    })

  const handleSort = (field: "nome" | "preco" | "estoque") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortBy(field)
      setSortOrder("asc")
    }
  }

  const getStockStatus = (estoque: number) => {
    if (estoque === 0) return { status: "out", label: "Sem estoque", color: "#e53e3e" }
    if (estoque < 10) return { status: "low", label: "Estoque baixo", color: "#ed8936" }
    return { status: "ok", label: "Em estoque", color: "#38a169" }
  }

  const formatPrice = (price: number) => {
    return price.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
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

  const clearSearch = () => {
    setSearchTerm("")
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

  if (produtos.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <PackageIcon />
        </div>
        <h3>Nenhum produto cadastrado</h3>
        <p>Comece cadastrando seu primeiro produto usando o formulário acima.</p>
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
              {filteredProdutos.length} de {produtos.length} produto{filteredProdutos.length !== 1 ? "s" : ""}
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

          <div className="filter-controls">
            <select value={filterUnidade} onChange={(e) => setFilterUnidade(e.target.value)} className="filter-select">
              <option value="">Todas as unidades</option>
              {unidades.map((unidade) => (
                <option key={unidade} value={unidade}>
                  {unidade}
                </option>
              ))}
            </select>

            <select value={filterCor} onChange={(e) => setFilterCor(e.target.value)} className="filter-select">
              <option value="">Todas as cores</option>
              {cores.map((cor) => (
                <option key={cor} value={cor}>
                  {cor}
                </option>
              ))}
            </select>
          </div>

          <div className="sort-controls">
            <button className={`sort-btn ${sortBy === "nome" ? "active" : ""}`} onClick={() => handleSort("nome")}>
              Nome {sortBy === "nome" && (sortOrder === "asc" ? "↑" : "↓")}
            </button>
            <button className={`sort-btn ${sortBy === "preco" ? "active" : ""}`} onClick={() => handleSort("preco")}>
              Preço {sortBy === "preco" && (sortOrder === "asc" ? "↑" : "↓")}
            </button>
            <button
              className={`sort-btn ${sortBy === "estoque" ? "active" : ""}`}
              onClick={() => handleSort("estoque")}
            >
              Estoque {sortBy === "estoque" && (sortOrder === "asc" ? "↑" : "↓")}
            </button>
          </div>
        </div>
      </div>

      <div className="produto-grid">
        {filteredProdutos.map((produto) => {
          const stockStatus = getStockStatus(produto.estoque)

          return (
            <div key={produto.id} className="produto-card">
              <div className="card-header">
                <div className="product-avatar">{produto.nome.charAt(0).toUpperCase()}</div>
                <div className="product-info">
                  <h4 className="product-name">{highlightSearchTerm(produto.nome, searchTerm)}</h4>
                  {produto.customId && (
                    <span className="product-id">ID: #{highlightSearchTerm(produto.customId, searchTerm)}</span>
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
                      <span className="info-text color-text">{highlightSearchTerm(produto.cor, searchTerm)}</span>
                    </div>
                  </div>
                )}

                {produto.tamanho && (
                  <div className="info-row">
                    <span className="info-icon">
                      <RulerIcon />
                    </span>
                    <span className="info-text tamanho">{highlightSearchTerm(produto.tamanho, searchTerm)}</span>
                  </div>
                )}

                {produto.espessura && (
                  <div className="info-row">
                    <span className="info-icon">
                      <LayersIcon />
                    </span>
                    <span className="info-text espessura">{highlightSearchTerm(produto.espessura, searchTerm)}</span>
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
                    <span className="info-text custom-id">#{highlightSearchTerm(produto.customId, searchTerm)}</span>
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

      {filteredProdutos.length === 0 && searchTerm && (
        <div className="no-results">
          <div className="no-results-icon">
            <SearchIcon />
          </div>
          <h3>Nenhum resultado encontrado</h3>
          <p>Nenhum produto encontrado para "{searchTerm}"</p>
          <div className="search-suggestions">
            <p>💡 Dicas:</p>
            <ul>
              <li>• Verifique a ortografia</li>
              <li>• Tente termos mais gerais</li>
              <li>• Busque por nome, ID, preço, cor, tamanho ou espessura</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
