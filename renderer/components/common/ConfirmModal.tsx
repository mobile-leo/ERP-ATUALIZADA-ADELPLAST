"use client"
import { useEffect } from "react"
import { createPortal } from "react-dom"
import "./ConfirmModal.css"

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
  type?: "danger" | "warning" | "info"
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  onConfirm,
  onCancel,
  type = "danger",
}: ConfirmModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onCancel()
      }
    }

    if (isOpen) {
      // Bloquear scroll de forma mais agressiva
      const originalOverflow = document.body.style.overflow
      const originalPosition = document.body.style.position
      const originalHeight = document.body.style.height

      document.body.style.overflow = "hidden"
      document.body.style.position = "fixed"
      document.body.style.height = "100%"
      document.body.style.width = "100%"
      document.body.style.top = "0"
      document.body.style.left = "0"

      document.addEventListener("keydown", handleKeyDown)

      return () => {
        document.removeEventListener("keydown", handleKeyDown)
        document.body.style.overflow = originalOverflow
        document.body.style.position = originalPosition
        document.body.style.height = originalHeight
        document.body.style.width = ""
        document.body.style.top = ""
        document.body.style.left = ""
      }
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onCancel])

  if (!isOpen) return null

  const getIcon = () => {
    switch (type) {
      case "danger":
        return "⚠️"
      case "warning":
        return "🔔"
      case "info":
        return "ℹ️"
      default:
        return "❓"
    }
  }

  const getTypeClass = () => {
    switch (type) {
      case "danger":
        return "modal-danger"
      case "warning":
        return "modal-warning"
      case "info":
        return "modal-info"
      default:
        return "modal-danger"
    }
  }

  const modalContent = (
    <div
      className="modal-overlay-portal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel()
        }
      }}
    >
      <div className={`modal-content-portal ${getTypeClass()}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-icon">{getIcon()}</div>
          <h3 className="modal-title">{title}</h3>
        </div>

        <div className="modal-body">
          <p className="modal-message">{message}</p>
        </div>

        <div className="modal-actions">
          <button className="btn-modal-cancel" onClick={onCancel} autoFocus>
            {cancelText}
          </button>
          <button className={`btn-modal-confirm ${type}`} onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )

  // Renderizar diretamente no body usando portal
  return createPortal(modalContent, document.body)
}
