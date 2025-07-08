"use client"

import { useState, useEffect } from "react"
import { DashboardCard } from "./DashboardCard"
import { SalesChart } from "./SalesChart"
import { NotificationPanel } from "./NotificationPanel"
import { FilterBar } from "./FilterBar"
import type { Cliente, Produto, Venda } from "../common/types"
import "./Dashboard.css"

interface DashboardProps {
  clientes: Cliente[]
  produtos: Produto[]
  onGetVendas: () => Promise<Venda[]>
}

// Função para obter data no fuso horário do Brasil (GMT-3)
const getBrazilDate = (date?: Date | string) => {
  const d = date ? new Date(date) : new Date()
  // Ajustar para GMT-3 (Brasil)
  const utc = d.getTime() + d.getTimezoneOffset() * 60000
  const brazilTime = new Date(utc + -3 * 3600000)
  return brazilTime
}

// Função para obter string de data no formato YYYY-MM-DD no horário do Brasil
const getBrazilDateString = (date?: Date | string) => {
  const brazilDate = getBrazilDate(date)
  const year = brazilDate.getFullYear()
  const month = String(brazilDate.getMonth() + 1).padStart(2, "0")
  const day = String(brazilDate.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function Dashboard({ clientes, produtos, onGetVendas }: DashboardProps) {
  const [selectedPeriod, setSelectedPeriod] = useState("30")
  const [vendas, setVendas] = useState<Venda[]>([])

  // Carregar vendas usando a função prop
  useEffect(() => {
    const loadVendas = async () => {
      try {
        const vendasData = await onGetVendas()
        setVendas(vendasData)
      } catch (error) {
        console.error("Erro ao carregar vendas:", error)
        setVendas([])
      }
    }

    // Carregar vendas inicialmente
    loadVendas()

    // Escutar mudanças no localStorage (quando uma nova venda é feita)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "vendas") {
        loadVendas()
      }
    }

    window.addEventListener("storage", handleStorageChange)

    // Polling para detectar mudanças (fallback)
    const interval = setInterval(loadVendas, 5000)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
      clearInterval(interval)
    }
  }, [onGetVendas])

  // Filtrar vendas por período selecionado
  const getVendasPorPeriodo = () => {
    const hoje = getBrazilDate()
    const diasAtras = Number.parseInt(selectedPeriod)
    const dataLimite = new Date(hoje)
    dataLimite.setDate(hoje.getDate() - diasAtras)

    return vendas.filter((venda) => {
      const dataVenda = getBrazilDate(venda.dataVenda)
      return dataVenda >= dataLimite
    })
  }

  // Processar dados para o gráfico com agrupamento inteligente
  const processChartData = () => {
    const vendasPeriodo = getVendasPorPeriodo()
    const daysToShow = Number.parseInt(selectedPeriod)

    if (daysToShow <= 30) {
      // Para períodos de até 30 dias, mostrar por dia
      const groupedData = new Map()
      const hoje = getBrazilDate()

      // Inicializar todos os dias com 0
      for (let i = daysToShow - 1; i >= 0; i--) {
        const date = new Date(hoje)
        date.setDate(hoje.getDate() - i)
        const dateStr = getBrazilDateString(date)

        let label: string
        if (selectedPeriod === "7") {
          label = date.toLocaleDateString("pt-BR", { weekday: "short", timeZone: "America/Sao_Paulo" })
        } else {
          label = date.getDate().toString()
        }

        groupedData.set(dateStr, { label, value: 0 })
      }

      // Somar vendas reais por data
      vendasPeriodo.forEach((venda) => {
        const dataVenda = getBrazilDateString(venda.dataVenda)
        if (groupedData.has(dataVenda)) {
          const current = groupedData.get(dataVenda)
          current.value += venda.total
        }
      })

      return Array.from(groupedData.values())
    } else if (daysToShow === 90) {
      // Para 90 dias, agrupar por semana
      const groupedData = new Map()
      const hoje = getBrazilDate()

      // Criar 13 semanas (90 dias / 7 ≈ 13)
      for (let i = 12; i >= 0; i--) {
        const weekStart = new Date(hoje)
        weekStart.setDate(hoje.getDate() - i * 7 - 6)
        const weekEnd = new Date(hoje)
        weekEnd.setDate(hoje.getDate() - i * 7)

        const weekKey = `week-${i}`
        const label = `${weekStart.getDate()}/${(weekStart.getMonth() + 1).toString().padStart(2, "0")}`

        groupedData.set(weekKey, {
          label,
          value: 0,
          weekStart: getBrazilDateString(weekStart),
          weekEnd: getBrazilDateString(weekEnd),
        })
      }

      // Somar vendas por semana
      vendasPeriodo.forEach((venda) => {
        const dataVenda = getBrazilDateString(venda.dataVenda)

        for (const [, weekData] of groupedData) {
          if (dataVenda >= weekData.weekStart && dataVenda <= weekData.weekEnd) {
            weekData.value += venda.total
            break
          }
        }
      })

      return Array.from(groupedData.values()).map(({ label, value }) => ({ label, value }))
    } else {
      // Para 1 ano, agrupar por mês
      const groupedData = new Map()
      const hoje = getBrazilDate()

      // Criar 12 meses
      for (let i = 11; i >= 0; i--) {
        const monthDate = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
        const monthKey = `${monthDate.getFullYear()}-${(monthDate.getMonth() + 1).toString().padStart(2, "0")}`
        const label = monthDate.toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" })

        groupedData.set(monthKey, { label, value: 0 })
      }

      // Somar vendas por mês
      vendasPeriodo.forEach((venda) => {
        const dataVenda = getBrazilDate(venda.dataVenda)
        const monthKey = `${dataVenda.getFullYear()}-${(dataVenda.getMonth() + 1).toString().padStart(2, "0")}`

        if (groupedData.has(monthKey)) {
          const current = groupedData.get(monthKey)
          current.value += venda.total
        }
      })

      return Array.from(groupedData.values())
    }
  }

  // Calcular estatísticas das vendas reais
  const vendasPeriodo = getVendasPorPeriodo()
  const totalVendasPeriodo = vendasPeriodo.reduce((acc, venda) => acc + venda.total, 0)
  const quantidadeVendasPeriodo = vendasPeriodo.length

  // Calcular vendas de hoje
  const hoje = getBrazilDateString()
  const vendasHoje = vendas.filter((venda) => {
    const dataVenda = getBrazilDateString(venda.dataVenda)
    return dataVenda === hoje
  })
  const totalVendasHoje = vendasHoje.reduce((acc, venda) => acc + venda.total, 0)

  // Calcular crescimento (comparar com período anterior)
  const calcularCrescimento = () => {
    const diasPeriodo = Number.parseInt(selectedPeriod)
    const dataInicioAtual = getBrazilDate()
    dataInicioAtual.setDate(dataInicioAtual.getDate() - diasPeriodo)

    const dataInicioAnterior = new Date(dataInicioAtual)
    dataInicioAnterior.setDate(dataInicioAnterior.getDate() - diasPeriodo)

    const vendasPeriodoAnterior = vendas.filter((venda) => {
      const dataVenda = getBrazilDate(venda.dataVenda)
      return dataVenda >= dataInicioAnterior && dataVenda < dataInicioAtual
    })

    const totalAnterior = vendasPeriodoAnterior.reduce((acc, venda) => acc + venda.total, 0)

    if (totalAnterior === 0) return totalVendasPeriodo > 0 ? 100 : 0

    return ((totalVendasPeriodo - totalAnterior) / totalAnterior) * 100
  }

  const crescimentoVendas = calcularCrescimento()
  const chartData = processChartData()

  // Dados dos produtos
  const totalClientes = clientes.length
  const totalProdutos = produtos.length
  const valorTotalEstoque = produtos.reduce((acc, p) => acc + p.preco * p.estoque, 0)
  const produtosBaixoEstoque = produtos.filter((p) => p.estoque < 10)

  // Calcular ticket médio
  const ticketMedio = quantidadeVendasPeriodo > 0 ? totalVendasPeriodo / quantidadeVendasPeriodo : 0

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Estatísticas</h1>
          <p className="dashboard-subtitle">
            Visão geral do seu negócio • {vendas.length} venda{vendas.length !== 1 ? "s" : ""} total
            {vendasHoje.length > 0 && (
              <>
                {" "}
                • Hoje: {vendasHoje.length} venda{vendasHoje.length !== 1 ? "s" : ""}
              </>
            )}
          </p>
        </div>
        <FilterBar selectedPeriod={selectedPeriod} onPeriodChange={setSelectedPeriod} />
      </div>

      <div className="dashboard-grid">
        {/* Cards principais */}
        <div className="cards-section">
          <DashboardCard
            title={`Vendas (${selectedPeriod} dias)`}
            value={`R$ ${totalVendasPeriodo.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
            icon="revenue"
            trend={crescimentoVendas}
            color="primary"
          />
          <DashboardCard title="Total de Clientes" value={totalClientes} icon="clients" trend={0} color="success" />
          <DashboardCard title="Produtos Cadastrados" value={totalProdutos} icon="products" trend={0} color="info" />
          <DashboardCard
            title="Valor em Estoque"
            value={`R$ ${valorTotalEstoque.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
            icon="inventory"
            trend={0}
            color="warning"
          />
        </div>

        {/* Cards secundários */}
        <div className="secondary-cards">
          <DashboardCard
            title="Vendas Hoje"
            value={`R$ ${totalVendasHoje.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
            icon="sales"
            trend={0}
            color="primary"
          />
          <DashboardCard
            title="Ticket Médio"
            value={`R$ ${ticketMedio.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
            icon="average"
            trend={0}
            color="primary"
          />
          <DashboardCard title="Qtd. Vendas" value={quantidadeVendasPeriodo} icon="count" trend={0} color="primary" />
          <DashboardCard
            title="Baixo Estoque"
            value={produtosBaixoEstoque.length}
            icon="warning"
            trend={0}
            color="primary"
          />
        </div>

        {/* Gráfico de vendas */}
        <div className="chart-section">
          <SalesChart data={chartData} period={selectedPeriod} />
        </div>

        {/* Painel de notificações */}
        <div className="notifications-section">
          <NotificationPanel produtosBaixoEstoque={produtosBaixoEstoque} />
        </div>
      </div>
    </div>
  )
}
