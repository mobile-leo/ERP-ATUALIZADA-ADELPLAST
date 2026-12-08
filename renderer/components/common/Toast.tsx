"use client"

import { useState, useEffect, useRef } from "react"
import "./Toast.css"

export interface ToastData {
  id: string
  title: string
  message: string
  type: "success" | "error" | "warning" | "info"
  duration?: number
}

interface ToastProps {
  toast: ToastData
  onRemove: (id: string) => void
}

export function Toast({ toast, onRemove }: ToastProps) {
  const [isVisible, setIsVisible] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const removeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const animationTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    console.log("🍞 Toast mounted:", toast.title)

    // Mostrar toast com animação
    animationTimeoutRef.current = setTimeout(() => setIsVisible(true), 50)

    // Auto-remover após duração especificada
    const duration = toast.duration || 5000
    removeTimeoutRef.current = setTimeout(() => {
      console.log("⏰ Toast auto-removing:", toast.title)
      handleRemove()
    }, duration)

    return () => {
      if (removeTimeoutRef.current) {
        clearTimeout(removeTimeoutRef.current)
      }
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current)
      }
    }
  }, [toast.duration, toast.title])

  const handleRemove = () => {
    if (isRemoving) return

    console.log("🗑️ Toast removing:", toast.title)
    setIsRemoving(true)

    // Usar requestAnimationFrame para garantir que a remoção não interfira com outros componentes
    requestAnimationFrame(() => {
      setTimeout(() => {
        console.log("✅ Toast removed:", toast.title)
        onRemove(toast.id)
      }, 300)
    })
  }

  const getIcon = () => {
    switch (toast.type) {
      case "success":
        return "✅"
      case "error":
        return "❌"
      case "warning":
        return "⚠️"
      case "info":
        return "ℹ️"
      default:
        return "📢"
    }
  }

  const getTypeClass = () => {
    switch (toast.type) {
      case "success":
        return "toast-success"
      case "error":
        return "toast-error"
      case "warning":
        return "toast-warning"
      case "info":
        return "toast-info"
      default:
        return "toast-info"
    }
  }

  return (
    <div
      className={`toast ${getTypeClass()} ${isVisible ? "toast-visible" : ""} ${isRemoving ? "toast-removing" : ""}`}
    >
      <div className="toast-icon">{getIcon()}</div>
      <div className="toast-content">
        <div className="toast-title">{toast.title}</div>
        <div className="toast-message">{toast.message}</div>
      </div>
      <button className="toast-close" onClick={handleRemove} title="Fechar">
        ✕
      </button>
    </div>
  )
}
