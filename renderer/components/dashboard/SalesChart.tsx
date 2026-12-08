"use client"

import { useState } from "react"

interface SalesData {
  label: string
  value: number
}

interface SalesChartProps {
  data: SalesData[]
  period: string
}

export function SalesChart({ data, period }: SalesChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const maxValue = Math.max(...data.map((d) => d.value), 1)
  const avgValue = data.reduce((acc, item) => acc + item.value, 0) / data.length

  const formatValue = (value: number) => {
    return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
  }

  const formatPeriodLabel = (period: string) => {
    switch (period) {
      case "7":
        return "Últimos 7 dias (por dia)"
      case "30":
        return "Últimos 30 dias (por dia)"
      case "90":
        return "Últimos 90 dias (por semana)"
      case "365":
        return "Último ano (por mês)"
      default:
        return `Últimos ${period} dias`
    }
  }

  return (
    <div className="sales-chart">
      <div className="chart-header">
        <div>
          <h3>Vendas por Período</h3>
          <span className="chart-period">{formatPeriodLabel(period)}</span>
        </div>
        <div className="chart-stats">
          <div className="stat-item">
            <span className="stat-label">Máximo</span>
            <span className="stat-value">{formatValue(maxValue)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Média</span>
            <span className="stat-value">{formatValue(avgValue)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Períodos</span>
            <span className="stat-value">{data.length}</span>
          </div>
        </div>
      </div>

      <div className="chart-container">
        <div className="chart-y-axis">
          <span className="y-axis-label">{formatValue(maxValue)}</span>
          <span className="y-axis-label">{formatValue(maxValue * 0.75)}</span>
          <span className="y-axis-label">{formatValue(maxValue * 0.5)}</span>
          <span className="y-axis-label">{formatValue(maxValue * 0.25)}</span>
          <span className="y-axis-label">R$ 0,00</span>
        </div>

        <div className="chart-content">
          <div className="chart-grid">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="grid-line" style={{ bottom: `${i * 25}%` }} />
            ))}
          </div>

          <div className="chart-bars">
            {data.map((item, index) => {
              const height = maxValue > 0 ? (item.value / maxValue) * 100 : 0

              return (
                <div
                  key={index}
                  className="bar-container"
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <div
                    className={`bar ${hoveredIndex === index ? "hovered" : ""}`}
                    style={{
                      height: `${height}%`,
                      animationDelay: `${index * 0.1}s`,
                    }}
                  >
                    {hoveredIndex === index && (
                      <div className="bar-tooltip">
                        <div className="tooltip-content">
                          <strong>{item.label}</strong>
                          <span>{formatValue(item.value)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <span className="bar-label">{item.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="chart-summary">
        <div className="summary-grid">
          <div className="summary-item">
            <span className="summary-label">Total</span>
            <span className="summary-value">{formatValue(data.reduce((acc, item) => acc + item.value, 0))}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">
              {period === "90" ? "Média Semanal" : period === "365" ? "Média Mensal" : "Média Diária"}
            </span>
            <span className="summary-value">{formatValue(avgValue)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">
              {period === "90" ? "Melhor Semana" : period === "365" ? "Melhor Mês" : "Melhor Dia"}
            </span>
            <span className="summary-value">{formatValue(maxValue)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">
              {period === "90" ? "Semanas c/ Vendas" : period === "365" ? "Meses c/ Vendas" : "Dias c/ Vendas"}
            </span>
            <span className="summary-value">{data.filter((d) => d.value > 0).length}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
