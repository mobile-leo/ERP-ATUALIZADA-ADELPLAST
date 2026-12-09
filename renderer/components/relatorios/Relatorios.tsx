"use client"

import { useState, useEffect, useMemo } from "react"
import type { Cliente, Produto, Venda } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"
import "./Relatorios.css"

interface RelatoriosProps {
  clientes: Cliente[]
  produtos: Produto[]
}

// Função para truncar texto longo
const truncateText = (text: string, maxLength = 30): string => {
  if (!text) return text
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + "..."
}

// Função para normalizar nomes
const normalizarNome = (nome: string): string => {
  if (!nome || typeof nome !== "string") return ""

  return nome
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((palavra) => {
      const preposicoes = ["de", "da", "do", "das", "dos", "e", "em", "na", "no", "para", "por", "com"]
      if (preposicoes.includes(palavra.toLowerCase())) {
        return palavra.toLowerCase()
      }
      return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase()
    })
    .join(" ")
}

// Ícones SVG
const ChartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
)

const FilterIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46" />
  </svg>
)

const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const CalendarIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const ShoppingBagIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
)

const ClearIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const UsersIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

const RefreshIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
  </svg>
)

const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.35-4.35" />
  </svg>
)

export function Relatorios({ clientes }: RelatoriosProps) {
  const [vendas, setVendas] = useState<Venda[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [itemSelecionado, setItemSelecionado] = useState<string | null>(null)
  const [tipoRelatorio, setTipoRelatorio] = useState<"responsavel-venda" | "responsavel-produto" | "clientes">(
    "responsavel-venda",
  )
  const [filtros, setFiltros] = useState({
    periodo: "todos",
    dataInicio: "",
    dataFim: "",
    clienteId: "",
    valorMinimo: "",
    valorMaximo: "",
    vendaId: "",
  })

  // Função para carregar vendas
  const carregarVendas = async () => {
    try {
      setLoading(true)
      setError(null)

      let vendasData: Venda[] = []

      // @ts-ignore
      if (window.electronAPI && window.electronAPI.vendas) {
        try {
          // @ts-ignore
          vendasData = await window.electronAPI.vendas.getAll()
        } catch (electronError) {
          console.error("Erro ao carregar via Electron:", electronError)
          throw electronError
        }
      } else {
        const storedVendas = localStorage.getItem("vendas")
        if (storedVendas) {
          vendasData = JSON.parse(storedVendas)
        }
      }

      setVendas(vendasData || [])

      if (!vendasData || vendasData.length === 0) {
        setError("Nenhuma venda encontrada. Realize algumas vendas primeiro.")
      }
    } catch (error) {
      console.error("Erro ao carregar vendas:", error)
      setError("Erro ao carregar dados de vendas. Tente novamente.")
      setVendas([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregarVendas()
  }, [])

  // Controlar scroll quando modal abre/fecha
  useEffect(() => {
    if (itemSelecionado) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = "unset"
    }

    return () => {
      document.body.style.overflow = "unset"
    }
  }, [itemSelecionado])

  // Calcular período baseado na seleção
  const calcularPeriodo = () => {
    const hoje = new Date()
    let dataInicio: Date
    let dataFim = new Date(hoje)

    dataFim.setHours(23, 59, 59, 999)

    switch (filtros.periodo) {
      case "semanal":
        dataInicio = new Date(hoje)
        dataInicio.setDate(hoje.getDate() - 7)
        dataInicio.setHours(0, 0, 0, 0)
        break
      case "mensal":
        dataInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
        dataInicio.setHours(0, 0, 0, 0)
        break
      case "anual":
        dataInicio = new Date(hoje.getFullYear(), 0, 1)
        dataInicio.setHours(0, 0, 0, 0)
        break
      case "customizado":
        if (filtros.dataInicio && filtros.dataFim) {
          dataInicio = new Date(filtros.dataInicio)
          dataFim = new Date(filtros.dataFim)
          dataInicio.setHours(0, 0, 0, 0)
          dataFim.setHours(23, 59, 59, 999)
        } else {
          dataInicio = new Date(hoje)
          dataInicio.setDate(hoje.getDate() - 30)
          dataInicio.setHours(0, 0, 0, 0)
        }
        break
      case "todos":
      default:
        dataInicio = new Date(2020, 0, 1)
        dataFim = new Date(2030, 11, 31)
        break
    }

    return { dataInicio, dataFim }
  }

  // Filtrar vendas
  const vendasFiltradas = useMemo(() => {
    if (!vendas || vendas.length === 0) return []

    const { dataInicio, dataFim } = calcularPeriodo()

    return vendas.filter((venda) => {
      const dataVenda = new Date(venda.dataVenda)

      if (filtros.periodo !== "todos") {
        if (dataVenda < dataInicio || dataVenda > dataFim) {
          return false
        }
      }

      if (filtros.clienteId && venda.clienteId !== Number.parseInt(filtros.clienteId)) {
        return false
      }

      if (filtros.valorMinimo && venda.total < Number.parseFloat(filtros.valorMinimo)) {
        return false
      }

      if (filtros.valorMaximo && venda.total > Number.parseFloat(filtros.valorMaximo)) {
        return false
      }

      if (filtros.vendaId && !venda.id.toString().includes(filtros.vendaId)) {
        return false
      }

      return true
    })
  }, [vendas, filtros])

  // Calcular estatísticas por responsável de venda
  const responsaveisVenda = useMemo(() => {
    const responsaveis: Record<string, { vendas: Venda[]; totalVendas: number; valorTotal: number }> = {}

    vendasFiltradas.forEach((venda) => {
      const responsavelOriginal = venda.responsavelVenda || "Não informado"
      const responsavel =
        responsavelOriginal === "Não informado" ? responsavelOriginal : normalizarNome(responsavelOriginal)

      if (!responsaveis[responsavel]) {
        responsaveis[responsavel] = {
          vendas: [],
          totalVendas: 0,
          valorTotal: 0,
        }
      }
      responsaveis[responsavel].vendas.push(venda)
      responsaveis[responsavel].totalVendas++
      responsaveis[responsavel].valorTotal += venda.total
    })

    return Object.entries(responsaveis)
      .map(([nome, dados]) => ({
        nome,
        ...dados,
      }))
      .sort((a, b) => b.valorTotal - a.valorTotal)
  }, [vendasFiltradas])

  // Calcular estatísticas por responsável de produto
  const responsaveisProduto = useMemo(() => {
    const responsaveis: Record<string, { vendas: Venda[]; totalVendas: number; valorTotal: number }> = {}

    vendasFiltradas.forEach((venda) => {
      const responsavelOriginal = venda.responsavelProduto || "Não informado"
      const responsavel =
        responsavelOriginal === "Não informado" ? responsavelOriginal : normalizarNome(responsavelOriginal)

      if (!responsaveis[responsavel]) {
        responsaveis[responsavel] = {
          vendas: [],
          totalVendas: 0,
          valorTotal: 0,
        }
      }
      responsaveis[responsavel].vendas.push(venda)
      responsaveis[responsavel].totalVendas++
      responsaveis[responsavel].valorTotal += venda.total
    })

    return Object.entries(responsaveis)
      .map(([nome, dados]) => ({
        nome,
        ...dados,
      }))
      .sort((a, b) => b.valorTotal - a.valorTotal)
  }, [vendasFiltradas])

  // Calcular estatísticas por cliente
  const clientesComVendas = useMemo(() => {
    const clientesMap: Record<number, { cliente: Cliente; vendas: Venda[]; totalVendas: number; valorTotal: number }> =
      {}

    vendasFiltradas.forEach((venda) => {
      const clienteId = venda.clienteId
      if (!clienteId) return

      const cliente = clientes.find((c) => c.id === clienteId)
      if (!cliente) return

      if (!clientesMap[clienteId]) {
        clientesMap[clienteId] = {
          cliente,
          vendas: [],
          totalVendas: 0,
          valorTotal: 0,
        }
      }
      clientesMap[clienteId].vendas.push(venda)
      clientesMap[clienteId].totalVendas++
      clientesMap[clienteId].valorTotal += venda.total
    })

    return Object.values(clientesMap).sort((a, b) => b.valorTotal - a.valorTotal)
  }, [vendasFiltradas, clientes])

  // Obter vendas do item selecionado
  const vendasItem = useMemo(() => {
    if (!itemSelecionado) return []

    if (tipoRelatorio === "responsavel-venda") {
      const responsavel = responsaveisVenda.find((r) => r.nome === itemSelecionado)
      return responsavel ? responsavel.vendas : []
    } else if (tipoRelatorio === "responsavel-produto") {
      const responsavel = responsaveisProduto.find((r) => r.nome === itemSelecionado)
      return responsavel ? responsavel.vendas : []
    } else if (tipoRelatorio === "clientes") {
      const cliente = clientesComVendas.find((c) => c.cliente.nome === itemSelecionado)
      return cliente ? cliente.vendas : []
    }

    return []
  }, [itemSelecionado, tipoRelatorio, responsaveisVenda, responsaveisProduto, clientesComVendas])

  const handleFiltroChange = (campo: string, valor: string) => {
    setFiltros((prev) => ({
      ...prev,
      [campo]: valor,
    }))
  }

  const limparFiltros = () => {
    setFiltros({
      periodo: "todos",
      dataInicio: "",
      dataFim: "",
      clienteId: "",
      valorMinimo: "",
      valorMaximo: "",
      vendaId: "",
    })
  }

  const handleCloseModal = () => {
    setItemSelecionado(null)
  }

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
    })
  }

  const getPeriodoLabel = () => {
    if (filtros.periodo === "todos") {
      return "Todos os períodos"
    }
    const { dataInicio, dataFim } = calcularPeriodo()
    return `${formatDate(dataInicio.toISOString())} - ${formatDate(dataFim.toISOString())}`
  }

  const getClienteNome = (clienteId: number | undefined, clienteNome?: string) => {
    if (!clienteId) return clienteNome || "Cliente não encontrado"
    const cliente = clientes.find((c) => c.id === clienteId)
    return cliente?.nome || clienteNome || "Cliente não encontrado"
  }

  const getListaAtual = () => {
    switch (tipoRelatorio) {
      case "responsavel-venda":
        return responsaveisVenda
      case "responsavel-produto":
        return responsaveisProduto
      case "clientes":
        return clientesComVendas.map((item) => ({
          nome: item.cliente.nome,
          vendas: item.vendas,
          totalVendas: item.totalVendas,
          valorTotal: item.valorTotal,
        }))
      default:
        return []
    }
  }

  const getTituloRelatorio = () => {
    switch (tipoRelatorio) {
      case "responsavel-venda":
        return "Responsáveis de Venda"
      case "responsavel-produto":
        return "Responsáveis de Produto"
      case "clientes":
        return "Clientes"
      default:
        return ""
    }
  }

  const getTituloModal = () => {
    switch (tipoRelatorio) {
      case "responsavel-venda":
        return `Vendas do Responsável: ${itemSelecionado}`
      case "responsavel-produto":
        return `Vendas do Responsável: ${itemSelecionado}`
      case "clientes":
        return `Compras do Cliente: ${itemSelecionado}`
      default:
        return ""
    }
  }

  if (loading) {
    return (
      <div className="relatorios-page">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Carregando relatórios...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="relatorios-page">
        <div className="page-header">
          <div className="page-header-icon">
            <ChartIcon />
          </div>
          <div className="page-header-content">
            <h1>Relatórios Detalhados</h1>
            <p>Análise completa de vendas por responsáveis e clientes</p>
          </div>
        </div>

        <div className="error-container">
          <div className="error-card">
            <h3>⚠️ {error}</h3>
            <p>Para visualizar os relatórios, você precisa ter vendas cadastradas no sistema.</p>
            <button className="btn-refresh" onClick={carregarVendas}>
              <RefreshIcon />
              Tentar Novamente
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relatorios-page">
      <div className="page-header">
        <div className="page-header-icon">
          <ChartIcon />
        </div>
        <div className="page-header-content">
          <h1>Relatórios Detalhados</h1>
          <p>Análise completa de vendas por responsáveis e clientes • {getPeriodoLabel()}</p>
        </div>
        <button className="btn-refresh" onClick={carregarVendas} disabled={loading}>
          <RefreshIcon />
          Atualizar
        </button>
      </div>

      {/* Seletor de Tipo de Relatório */}
      <div className="tipo-relatorio-selector">
        <div className="tipo-buttons">
          <button
            className={`tipo-btn ${tipoRelatorio === "responsavel-venda" ? "active" : ""}`}
            onClick={() => {
              setTipoRelatorio("responsavel-venda")
              setItemSelecionado(null)
            }}
          >
            <UserIcon />
            Responsável de Venda
          </button>
          <button
            className={`tipo-btn ${tipoRelatorio === "responsavel-produto" ? "active" : ""}`}
            onClick={() => {
              setTipoRelatorio("responsavel-produto")
              setItemSelecionado(null)
            }}
          >
            <ShoppingBagIcon />
            Responsável de Produto
          </button>
          <button
            className={`tipo-btn ${tipoRelatorio === "clientes" ? "active" : ""}`}
            onClick={() => {
              setTipoRelatorio("clientes")
              setItemSelecionado(null)
            }}
          >
            <UsersIcon />
            Clientes
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="relatorios-filters">
        <div className="filters-title">
          <FilterIcon />
          Filtros do Relatório
        </div>
        <div className="filters-grid">
          <div className="filter-group">
            <label className="filter-label">Período</label>
            <select
              className="filter-select"
              value={filtros.periodo}
              onChange={(e) => handleFiltroChange("periodo", e.target.value)}
            >
              <option value="todos">Todos os períodos</option>
              <option value="semanal">Últimos 7 dias</option>
              <option value="mensal">Mês atual</option>
              <option value="anual">Ano atual</option>
              <option value="customizado">Período customizado</option>
            </select>
          </div>

          <div className="filter-group">
            <label className="filter-label">
              <SearchIcon />
              Buscar por ID da Venda
            </label>
            <input
              type="text"
              className="filter-input"
              placeholder="Digite o ID da venda..."
              value={filtros.vendaId}
              onChange={(e) => handleFiltroChange("vendaId", e.target.value)}
            />
          </div>

          {filtros.periodo === "customizado" && (
            <>
              <div className="filter-group">
                <label className="filter-label">Data Início</label>
                <input
                  type="date"
                  className="filter-input"
                  value={filtros.dataInicio}
                  onChange={(e) => handleFiltroChange("dataInicio", e.target.value)}
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">Data Fim</label>
                <input
                  type="date"
                  className="filter-input"
                  value={filtros.dataFim}
                  onChange={(e) => handleFiltroChange("dataFim", e.target.value)}
                />
              </div>
            </>
          )}

          {tipoRelatorio !== "clientes" && (
            <div className="filter-group">
              <label className="filter-label">Cliente</label>
              <div className="filter-select-wrapper">
                <select
                  className="filter-select"
                  value={filtros.clienteId}
                  onChange={(e) => handleFiltroChange("clienteId", e.target.value)}
                  title={
                    filtros.clienteId
                      ? clientes.find((c) => c.id === Number.parseInt(filtros.clienteId))?.nome || ""
                      : "Selecione um cliente"
                  }
                >
                  <option value="">Todos os clientes</option>
                  {clientes.map((cliente) => (
                    <option key={cliente.id} value={cliente.id} title={cliente.nome}>
                      {truncateText(cliente.nome, 35)}
                    </option>
                  ))}
                </select>
                {filtros.clienteId && (
                  <div className="tooltip">
                    {clientes.find((c) => c.id === Number.parseInt(filtros.clienteId))?.nome}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="filter-group">
            <label className="filter-label">Valor Mínimo</label>
            <input
              type="number"
              className="filter-input"
              placeholder="R$ 0,00"
              value={filtros.valorMinimo}
              onChange={(e) => handleFiltroChange("valorMinimo", e.target.value)}
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Valor Máximo</label>
            <input
              type="number"
              className="filter-input"
              placeholder="R$ 999.999,99"
              value={filtros.valorMaximo}
              onChange={(e) => handleFiltroChange("valorMaximo", e.target.value)}
            />
          </div>
        </div>

        <div className="filter-actions">
          <button className="btn-clear" onClick={limparFiltros}>
            <ClearIcon />
            Limpar Filtros
          </button>
        </div>
      </div>

      {/* Lista de Itens */}
      <div className="itens-container">
        <div className="itens-header">
          <h2>
            {getTituloRelatorio()} ({getListaAtual().length})
          </h2>
          <p>Clique em um item para ver as vendas detalhadas</p>
        </div>

        <div className="itens-grid">
          {getListaAtual().map((item) => (
            <div
              key={item.nome}
              className={`item-card ${itemSelecionado === item.nome ? "selected" : ""}`}
              onClick={() => setItemSelecionado(itemSelecionado === item.nome ? null : item.nome)}
            >
              <div className="item-info">
                <div className="item-avatar">{tipoRelatorio === "clientes" ? <UsersIcon /> : <UserIcon />}</div>
                <div className="item-details">
                  <h3>{item.nome}</h3>
                  <div className="item-stats">
                    <span className="stat-item">
                      <strong>{item.totalVendas}</strong> {tipoRelatorio === "clientes" ? "compras" : "vendas"}
                    </span>
                    <span className="stat-item">
                      <strong>{formatCurrency(item.valorTotal)}</strong>
                    </span>
                  </div>
                </div>
              </div>
              <div className="item-arrow">{itemSelecionado === item.nome ? "▼" : "▶"}</div>
            </div>
          ))}
        </div>

        {getListaAtual().length === 0 && (
          <div className="empty-state">
            {tipoRelatorio === "clientes" ? <UsersIcon /> : <UserIcon />}
            <h3>Nenhum item encontrado</h3>
            <p>Não há dados para os filtros selecionados no período especificado.</p>
          </div>
        )}
      </div>

      {/* Modal de Vendas do Item */}
      {itemSelecionado && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                {tipoRelatorio === "clientes" ? <UsersIcon /> : <UserIcon />}
                <div>
                  <h2>{getTituloModal()}</h2>
                  <p>
                    {vendasItem.length} {tipoRelatorio === "clientes" ? "compras" : "vendas"} • Total:{" "}
                    {formatCurrency(vendasItem.reduce((acc, venda) => acc + venda.total, 0))}
                  </p>
                </div>
              </div>
              <button className="modal-close" onClick={handleCloseModal}>
                <CloseIcon />
              </button>
            </div>

            <div className="modal-content">
              <div className="vendas-list">
                {vendasItem.map((venda) => (
                  <div key={venda.id} className="venda-card">
                    <div className="venda-header">
                      <div className="venda-id">#{venda.id}</div>
                      <div className="venda-data">
                        <CalendarIcon />
                        {formatDate(venda.dataVenda)}
                      </div>
                      <div className="venda-valor">{formatCurrency(venda.total)}</div>
                    </div>

                    <div className="venda-info">
                      <div className="info-row">
                        <strong>Cliente:</strong> {getClienteNome(venda.clienteId, venda.clienteNome)}
                      </div>
                      {venda.responsavelVenda && (
                        <div className="info-row">
                          <strong>Resp. Venda:</strong> {venda.responsavelVenda}
                        </div>
                      )}
                      {venda.responsavelProduto && (
                        <div className="info-row">
                          <strong>Resp. Produto:</strong> {venda.responsavelProduto}
                        </div>
                      )}
                      {venda.observacoes && (
                        <div className="info-row">
                          <strong>Observações:</strong> {venda.observacoes}
                        </div>
                      )}
                      {venda.formaPagamento && (
                        <div className="info-row">
                          <strong>Forma de Pagamento:</strong> {venda.formaPagamento}
                        </div>
                      )}
                      {typeof venda.frete === "number" && venda.frete > 0 && (
                        <div className="info-row">
                          <strong>Frete:</strong> {formatCurrency(venda.frete)}
                        </div>
                      )}
                    </div>

                    {venda.itens && venda.itens.length > 0 && (
                      <div className="venda-itens">
                        <h4>Itens da Venda ({venda.itens.length})</h4>
                        <div className="itens-list">
                          {venda.itens.map((item, index) => (
                            <div key={index} className="item-row">
                              <div className="item-info-modal">
                                <div className="item-nome">{item.produtoNome}</div>
                                <div className="item-detalhes">
                                  {formatarQuantidade(item.quantidade)}x {formatCurrency(item.precoUnitario)}
                                </div>
                              </div>
                              <div className="item-subtotal">{formatCurrency(item.subtotal)}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
