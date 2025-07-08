"use client"

import { useState, useRef, useEffect } from "react"

interface SearchFilters {
  searchBy: "all" | "nome" | "email" | "cnpj" | "telefone" | "id"
  caseSensitive: boolean
  exactMatch: boolean
}

interface SearchBarProps {
  searchTerm: string
  onSearchChange: (term: string) => void
  searchFilters: SearchFilters
  onFiltersChange: (filters: SearchFilters) => void
  totalResults: number
  totalItems: number
}

export function SearchBar({
  searchTerm,
  onSearchChange,
  searchFilters,
  onFiltersChange,
  totalResults,
  totalItems,
}: SearchBarProps) {
  const [showFilters, setShowFilters] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const filtersRef = useRef<HTMLDivElement>(null)

  // Carregar histórico do localStorage
  useEffect(() => {
    const saved = localStorage.getItem("cliente-search-history")
    if (saved) {
      try {
        setSearchHistory(JSON.parse(saved))
      } catch (error) {
        console.error("Error loading search history:", error)
      }
    }
  }, [])

  // Salvar no histórico quando buscar
  const addToHistory = (term: string) => {
    if (!term.trim() || searchHistory.includes(term)) return

    const newHistory = [term, ...searchHistory.slice(0, 9)] // Manter apenas 10 itens
    setSearchHistory(newHistory)
    localStorage.setItem("cliente-search-history", JSON.stringify(newHistory))
  }

  const handleSearchChange = (value: string) => {
    onSearchChange(value)
    if (value.trim() && value !== searchTerm) {
      addToHistory(value.trim())
    }
  }

  const handleFilterChange = (key: keyof SearchFilters, value: any) => {
    onFiltersChange({
      ...searchFilters,
      [key]: value,
    })
  }

  const clearSearch = () => {
    onSearchChange("")
    setShowHistory(false)
    searchInputRef.current?.focus()
  }

  const clearHistory = () => {
    setSearchHistory([])
    localStorage.removeItem("cliente-search-history")
    setShowHistory(false)
  }

  const getSearchFieldOptions = () => [
    { value: "all", label: "🔍 Todos os campos", description: "Buscar em nome, email, CNPJ, telefone e ID" },
    { value: "nome", label: "👤 Nome", description: "Buscar apenas no nome do cliente" },
    { value: "email", label: "✉️ Email", description: "Buscar apenas no email" },
    { value: "cnpj", label: "🏢 CNPJ", description: "Buscar apenas no CNPJ" },
    { value: "telefone", label: "📞 Telefone", description: "Buscar apenas no telefone" },
    { value: "id", label: "🏷️ ID", description: "Buscar apenas no ID do cliente" },
  ]

  // Fechar filtros ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(event.target as Node)) {
        setShowFilters(false)
        setShowHistory(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  return (
    <div className="search-bar-container" ref={filtersRef}>
      <div className="search-box-advanced">
        <div className="search-input-container">
          <span className="search-icon">🔍</span>
          <input
            ref={searchInputRef}
            type="text"
            placeholder={`Buscar ${
              searchFilters.searchBy === "all" ? "clientes" : getFieldLabel(searchFilters.searchBy)
            }...`}
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            onFocus={() => setShowHistory(searchHistory.length > 0)}
            className="search-input-advanced"
          />

          {searchTerm && (
            <button className="search-clear-btn" onClick={clearSearch} title="Limpar busca">
              ✕
            </button>
          )}

          <button
            className={`search-filters-btn ${showFilters ? "active" : ""}`}
            onClick={() => setShowFilters(!showFilters)}
            title="Filtros de busca"
          >
            ⚙️
          </button>
        </div>

        {/* Histórico de busca */}
        {showHistory && searchHistory.length > 0 && (
          <div className="search-history">
            <div className="search-history-header">
              <span>📝 Buscas recentes</span>
              <button onClick={clearHistory} className="clear-history-btn">
                🗑️
              </button>
            </div>
            <div className="search-history-items">
              {searchHistory.map((term, index) => (
                <button
                  key={index}
                  className="search-history-item"
                  onClick={() => {
                    handleSearchChange(term)
                    setShowHistory(false)
                  }}
                >
                  <span className="history-icon">🕐</span>
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Painel de filtros */}
        {showFilters && (
          <div className="search-filters-panel">
            <div className="filters-header">
              <h4>🔧 Filtros de Busca</h4>
              <button onClick={() => setShowFilters(false)} className="close-filters-btn">
                ✕
              </button>
            </div>

            <div className="filter-group">
              <label className="filter-label">Buscar em:</label>
              <div className="filter-options">
                {getSearchFieldOptions().map((option) => (
                  <label key={option.value} className="filter-option">
                    <input
                      type="radio"
                      name="searchBy"
                      value={option.value}
                      checked={searchFilters.searchBy === option.value}
                      onChange={(e) => handleFilterChange("searchBy", e.target.value)}
                    />
                    <span className="filter-option-content">
                      <span className="filter-option-label">{option.label}</span>
                      <span className="filter-option-description">{option.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-group">
              <label className="filter-label">Opções:</label>
              <div className="filter-checkboxes">
                <label className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={searchFilters.caseSensitive}
                    onChange={(e) => handleFilterChange("caseSensitive", e.target.checked)}
                  />
                  <span className="checkbox-label">
                    <span className="checkbox-icon">🔤</span>
                    Diferenciar maiúsculas/minúsculas
                  </span>
                </label>

                <label className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={searchFilters.exactMatch}
                    onChange={(e) => handleFilterChange("exactMatch", e.target.checked)}
                  />
                  <span className="checkbox-label">
                    <span className="checkbox-icon">🎯</span>
                    Busca exata (palavra completa)
                  </span>
                </label>
              </div>
            </div>

            <div className="filters-footer">
              <div className="search-stats">
                <span className="stats-icon">📊</span>
                <span>
                  {totalResults} de {totalItems} resultado{totalResults !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Indicadores de filtros ativos */}
      {(searchFilters.searchBy !== "all" || searchFilters.caseSensitive || searchFilters.exactMatch) && (
        <div className="active-filters">
          {searchFilters.searchBy !== "all" && (
            <span className="filter-tag">
              📍 {getFieldLabel(searchFilters.searchBy)}
              <button onClick={() => handleFilterChange("searchBy", "all")}>✕</button>
            </span>
          )}
          {searchFilters.caseSensitive && (
            <span className="filter-tag">
              🔤 Case Sensitive
              <button onClick={() => handleFilterChange("caseSensitive", false)}>✕</button>
            </span>
          )}
          {searchFilters.exactMatch && (
            <span className="filter-tag">
              🎯 Busca Exata
              <button onClick={() => handleFilterChange("exactMatch", false)}>✕</button>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

// Função auxiliar para obter label do campo
function getFieldLabel(field: string): string {
  const labels = {
    nome: "nome",
    email: "email",
    cnpj: "CNPJ",
    telefone: "telefone",
    id: "ID",
  }
  return labels[field as keyof typeof labels] || field
}
