"use client"
import React, { useState, useCallback } from "react"
import { ProdutoForm } from "./ProdutoForm"
import { ProdutoListPaginated } from "./ProdutoListPaginated"
import { ConfirmModal } from "../common/ConfirmModal"
import { useConfirm } from "../common/useConfirm"
import type { Produto } from "../common/types"
import "./Produtos.css"

interface ProdutosPaginatedProps {
  onAddProduto: (produto: Omit<Produto, "id">) => void
  onUpdateProduto: (id: number, produto: Omit<Produto, "id">) => void
  onDeleteProduto: (id: number) => void
}

// Ícone SVG otimizado
const PackageIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)

export const ProdutosPaginated = React.memo(function ProdutosPaginated({
  onAddProduto,
  onUpdateProduto,
  onDeleteProduto,
}: ProdutosPaginatedProps) {
  const [editingProduto, setEditingProduto] = useState<Produto | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [isFormDisabled, setIsFormDisabled] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const { confirm, confirmState } = useConfirm()

  const resetForm = useCallback(() => {
    setEditingProduto(null)
    setIsFormDisabled(false)
    setFormKey((prev) => prev + 1)
  }, [])

  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1)
  }, [])

  const handleSubmit = useCallback(
    async (produtoData: Omit<Produto, "id">) => {
      try {
        setIsFormDisabled(true)

        if (editingProduto) {
          await onUpdateProduto(editingProduto.id, produtoData)
        } else {
          await onAddProduto(produtoData)
        }

        resetForm()
        triggerRefresh() // Refresh the paginated list
      } catch (error) {
        setIsFormDisabled(false)
      }
    },
    [editingProduto, onAddProduto, onUpdateProduto, resetForm, triggerRefresh],
  )

  const handleEdit = useCallback((produto: Produto) => {
    setEditingProduto(produto)
    setFormKey((prev) => prev + 1)

    setTimeout(() => {
      document.querySelector(".produto-form-container")?.scrollIntoView({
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
      if (editingProduto?.id === id) {
        resetForm()
      }

      try {
        await onDeleteProduto(id)
        // No need to trigger refresh here as the list component handles it internally
      } catch (error) {
        // Error handling is done in parent component
      }
    },
    [editingProduto, onDeleteProduto, resetForm],
  )

  return (
    <div className="produtos-page">
      <div className="page-header">
        <div className="page-header-icon">
          <PackageIcon />
        </div>
        <div className="page-header-content">
          <h1 className="page-title">Gestão de Produtos</h1>
          <p className="page-subtitle">Cadastre e gerencie seus produtos de forma profissional</p>
        </div>
      </div>

      <ProdutoForm
        key={formKey}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
        editingProduto={editingProduto}
        disabled={isFormDisabled}
      />

      <ProdutoListPaginated
        onEdit={handleEdit}
        onDelete={handleDelete}
        onConfirm={confirm}
        refreshTrigger={refreshTrigger}
      />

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
