"use client"

interface FilterBarProps {
  selectedPeriod: string
  onPeriodChange: (period: string) => void
}

export function FilterBar({ selectedPeriod, onPeriodChange }: FilterBarProps) {
  const periods = [
    { value: "7", label: "7 dias" },
    { value: "30", label: "30 dias" },
    { value: "90", label: "90 dias" },
    { value: "365", label: "1 ano" },
  ]

  return (
    <div className="filter-bar">
      <div className="filter-group">
        <label className="filter-label">Período:</label>
        <div className="filter-buttons">
          {periods.map((period) => (
            <button
              key={period.value}
              className={`filter-button ${selectedPeriod === period.value ? "active" : ""}`}
              onClick={() => onPeriodChange(period.value)}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
