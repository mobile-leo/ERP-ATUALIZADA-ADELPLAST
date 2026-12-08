"use client"

import type React from "react"
import { createContext, useContext, useState, useCallback } from "react"
import { ToastContainer } from "./ToastContainer"
import type { ToastData } from "./Toast"

interface ToastContextType {
  showToast: (title: string, message: string, type?: ToastData["type"], duration?: number) => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([])

  const showToast = useCallback(
    (title: string, message: string, type: ToastData["type"] = "info", duration?: number) => {
      const id = Date.now().toString() + Math.random().toString(36).substr(2, 9)
      const newToast: ToastData = {
        id,
        title,
        message,
        type,
        duration,
      }

      console.log("🍞 Adding toast (isolated):", title)
      setToasts((prev) => [...prev, newToast])
    },
    [],
  )

  const removeToast = useCallback((id: string) => {
    console.log("🗑️ Removing toast (isolated):", id)
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemoveToast={removeToast} />
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider")
  }
  return context
}
