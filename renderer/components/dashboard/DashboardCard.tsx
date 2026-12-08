interface DashboardCardProps {
  title: string
  value: string | number
  icon: string
  trend?: number
  color: "primary" | "success" | "info" | "warning"
}

export function DashboardCard({ title, value, icon, trend, color }: DashboardCardProps) {
  const getIconClass = () => {
    switch (icon) {
      case "revenue":
      case "sales":
        return "revenue"
      case "clients":
        return "clients"
      case "products":
        return "products"
      case "inventory":
        return "inventory"
      case "average":
        return "revenue" // Usar ícone de dinheiro para ticket médio
      case "count":
        return "products" // Usar ícone de produtos para contagem
      case "warning":
        return "inventory" // Usar ícone de inventário para avisos
      default:
        return "revenue"
    }
  }

  const getTrendClass = () => {
    if (trend === undefined || trend === null || trend === 0) return ""
    return trend > 0 ? "trend-positive" : "trend-negative"
  }

  const formatTrendValue = (trendValue: number) => {
    const absValue = Math.abs(trendValue)
    if (absValue >= 1000) {
      return `${(absValue / 1000).toFixed(1)}k`
    }
    return absValue.toFixed(1)
  }

  const shouldShowTrend = trend !== undefined && trend !== null && trend !== 0

  return (
    <div className={`dashboard-card card-${color}`}>
      <div className="card-header">
        <div className={`card-icon ${getIconClass()}`}></div>
        {shouldShowTrend && (
          <div className={`card-trend ${getTrendClass()}`}>
            <span className="trend-value">{formatTrendValue(trend)}%</span>
          </div>
        )}
      </div>
      <div className="card-content">
        <h3 className="card-title">{title}</h3>
        <p className="card-value">{value}</p>
      </div>
    </div>
  )
}
