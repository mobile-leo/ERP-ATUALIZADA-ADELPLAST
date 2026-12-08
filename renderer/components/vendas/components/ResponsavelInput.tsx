"use client"
import { useState, useRef, useEffect } from "react"

interface ResponsavelInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  error?: string
  disabled?: boolean
  responsaveisExistentes: string[]
}

export function ResponsavelInput({
  label,
  value,
  onChange,
  placeholder = "",
  error,
  disabled = false,
  responsaveisExistentes,
}: ResponsavelInputProps) {
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const suggestionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value.trim() && responsaveisExistentes.length > 0) {
      const filtered = responsaveisExistentes.filter((responsavel) =>
        responsavel.toLowerCase().includes(value.toLowerCase())
      )
      setFilteredSuggestions(filtered)
      setShowSuggestions(filtered.length > 0 && value !== filtered[0])
    } else {
      setShowSuggestions(false)
      setFilteredSuggestions([])
    }
  }, [value, responsaveisExistentes])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value)
  }

  const handleSuggestionClick = (suggestion: string) => {
    onChange(suggestion)
    setShowSuggestions(false)
    inputRef.current?.focus()
  }

  const handleInputFocus = () => {
    if (filteredSuggestions.length > 0) {
      setShowSuggestions(true)
    }
  }

  const handleInputBlur = () => {
    // Delay hiding suggestions to allow clicking
    setTimeout(() => {
      setShowSuggestions(false)
    }, 200)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setShowSuggestions(false)
    }
  }

  return (
    <div className="responsavel-input-container">
      {label && (
        <label className="responsavel-label">
          {label}
        </label>
      )}
      <div className="responsavel-input-wrapper">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`responsavel-input ${error ? "error" : ""}`}
          disabled={disabled}
        />
        
        {showSuggestions && filteredSuggestions.length > 0 && (
          <div ref={suggestionsRef} className="responsavel-suggestions">
            {filteredSuggestions.slice(0, 5).map((suggestion, index) => (
              <button
                key={index}
                type="button"
                className="responsavel-suggestion-item"
                onClick={() => handleSuggestionClick(suggestion)}
                disabled={disabled}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
      
      {error && <span className="responsavel-error">{error}</span>}
    </div>
  )
}