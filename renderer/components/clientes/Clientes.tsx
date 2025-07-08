"use client"
import React, { useState, useCallback } from "react"
import { ClienteForm } from "./ClienteForm"
import { ClienteList } from "./ClienteList"
import { ClienteListPaginated } from "./ClienteListPaginated"
import { ConfirmModal } from "../common/ConfirmModal"
import { useConfirm } from "../common/useConfirm"
import type { Cliente } from "../common/types"
import "./Clientes.css"
import "./EmailAutocomplete.css"

interface ClientesProps {
  clientes: Cliente[]
  onAddCliente: (cliente: Omit<Cliente, "id" | "dataCadastro">) => void
  onUpdateCliente: (id: number, cliente: Omit<Cliente, "id" | "dataCadastro">) => void
  onDeleteCliente: (id: number) => void
}

// Ícone SVG otimizado
const UsersIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

export const Clientes = React.memo(function Clientes({
  clientes,
  onAddCliente,
  onUpdateCliente,
  onDeleteCliente,
}: ClientesProps) {
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [isFormDisabled, setIsFormDisabled] = useState(false)
  const [usePagination, setUsePagination] = useState(false)

  const { confirm, confirmState } = useConfirm()

  const resetForm = useCallback(() => {
    setEditingCliente(null)
    setIsFormDisabled(false)
    setFormKey((prev) => prev + 1)
  }, [])

  const handleSubmit = useCallback(
    async (clienteData: Omit<Cliente, "id" | "dataCadastro">) => {
      try {
        setIsFormDisabled(true)

        if (editingCliente) {
          await onUpdateCliente(editingCliente.id, clienteData)
        } else {
          await onAddCliente(clienteData)
        }

        resetForm()
      } catch (error) {
        setIsFormDisabled(false)
      }
    },
    [editingCliente, onAddCliente, onUpdateCliente, resetForm],
  )

  const handleEdit = useCallback((cliente: Cliente) => {
    setEditingCliente(cliente)
    setFormKey((prev) => prev + 1)

    setTimeout(() => {
      document.querySelector(".cliente-form-container")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    }, 100)
  }, [])

  const handleCancel = useCallback(() => {
    resetForm()
  }, [resetForm])

  const handleDelete = useCallback(
    async (id: number) => {
      if (editingCliente?.id === id) {
        resetForm()
      }

      try {
        await onDeleteCliente(id)
      } catch (error) {
        // Error handling is done in parent component
      }
    },
    [editingCliente, onDeleteCliente, resetForm],
  )

  // Automatically switch to pagination mode if there are many clients
  React.useEffect(() => {
    if (clientes.length > 100) {
      setUsePagination(true)
    }
  }, [clientes.length])

  return (
    <div className="clientes-page">
      <div className="page-header">
        <div className="page-header-icon">
          <UsersIcon />
        </div>
        <div className="page-header-content">
          <h1 className="page-title">Gestão de Clientes</h1>
          <p className="page-subtitle">Cadastre e gerencie seus clientes de forma profissional</p>
        </div>
      </div>

      <ClienteForm
        key={formKey}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
        editingCliente={editingCliente}
        disabled={isFormDisabled}
      />

      {usePagination || clientes.length > 100 ? (
        <ClienteListPaginated onEdit={handleEdit} onDelete={handleDelete} onConfirm={confirm} refreshTrigger={0} />
      ) : (
        <ClienteList clientes={clientes} onEdit={handleEdit} onDelete={handleDelete} onConfirm={confirm} />
      )}

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText={confirmState.cancelText}
        type={confirmState.type}
        onConfirm={confirmState.onConfirm}
        onCancel={confirmState.onCancel}
      />
    </div>
  )
})
