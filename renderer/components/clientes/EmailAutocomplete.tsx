"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"

interface EmailAutocompleteProps {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

const EMAIL_DOMAINS = [
  "@gmail.com",
  "@outlook.com",
  "@hotmail.com",
  "@yahoo.com",
  "@icloud.com",
  "@uol.com.br",
  "@terra.com.br",
  "@bol.com.br",
]

export function EmailAutocomplete({
  value,
  onChange,
  onBlur,
  placeholder,
  className,
  disabled,
}: EmailAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  const inputRef = useRef<HTMLInputElement>(null)
  const suggestionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const atIndex = value.lastIndexOf("@")

    if (atIndex !== -1 && atIndex === value.length - 1) {
      // Usuário acabou de digitar @
      setSuggestions(EMAIL_DOMAINS)
      setShowSuggestions(true)
      setSelectedIndex(-1)
    } else if (atIndex !== -1 && atIndex < value.length - 1) {
      // Usuário está digitando após o @
      const domain = value.substring(atIndex)
      const filteredDomains = EMAIL_DOMAINS.filter((d) => d.toLowerCase().startsWith(domain.toLowerCase()))

      if (filteredDomains.length > 0) {
        setSuggestions(filteredDomains)
        setShowSuggestions(true)
        setSelectedIndex(-1)
      } else {
        setShowSuggestions(false)
      }
    } else {
      setShowSuggestions(false)
    }
  }, [value])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault()
        setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0))
        break

      case "ArrowUp":
        e.preventDefault()
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1))
        break

      case "Enter":
      case "Tab":
        if (selectedIndex >= 0) {
          e.preventDefault()
          selectSuggestion(selectedIndex)
        }
        break

      case "Escape":
        setShowSuggestions(false)
        setSelectedIndex(-1)
        break
    }
  }

  const selectSuggestion = (index: number) => {
    const selectedDomain = suggestions[index]
    const atIndex = value.lastIndexOf("@")
    const newValue = value.substring(0, atIndex) + selectedDomain

    onChange(newValue)
    setShowSuggestions(false)
    setSelectedIndex(-1)

    // Manter foco no input
    setTimeout(() => {
      inputRef.current?.focus()
    }, 0)
  }

  const handleSuggestionClick = (index: number) => {
    selectSuggestion(index)
  }

  const handleBlur = (_e: React.FocusEvent) => {
    // Delay para permitir clique nas sugestões
    setTimeout(() => {
      if (!suggestionsRef.current?.contains(document.activeElement)) {
        setShowSuggestions(false)
        setSelectedIndex(-1)
        onBlur?.()
      }
    }, 150)
  }

  return (
    <div className="email-autocomplete-container">
      <input
        ref={inputRef}
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={className}
        disabled={disabled}
        autoComplete="off"
        style={{ width: "100%", boxSizing: "border-box" }}
      />

      {showSuggestions && suggestions.length > 0 && (
        <div ref={suggestionsRef} className="email-suggestions">
          {suggestions.map((domain, index) => {
            const atIndex = value.lastIndexOf("@")
            const prefix = value.substring(0, atIndex)

            return (
              <div
                key={domain}
                className={`email-suggestion ${index === selectedIndex ? "selected" : ""}`}
                onClick={() => handleSuggestionClick(index)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <span className="suggestion-prefix">{prefix}</span>
                <span className="suggestion-domain">{domain}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
