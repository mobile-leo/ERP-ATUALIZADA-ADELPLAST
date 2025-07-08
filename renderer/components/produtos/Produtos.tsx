"use client"
import React, { useState, useCallback } from "react"
import { ProdutoForm } from "./ProdutoForm"
import { ProdutoList } from "./ProdutoList"
import { ConfirmModal } from "../common/ConfirmModal"
import { useConfirm } from "../common/useConfirm"
import type { Produto } from "../common/types"
import "./Produtos.css"
import { ProdutoListPaginated } from "./ProdutoListPaginated"

interface ProdutosProps {
  produtos: Produto[]
  onAddProduto: (produto: Omit<Produto, "id">) => void
  onUpdateProduto: (id: number, produto: Omit<Produto, "id">) => void
  onDeleteProduto: (id: number) => void
}

// Ícone SVG profissional
const PackageIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)

export const Produtos = React.memo(function Produtos({
  produtos,
  onAddProduto,
  onUpdateProduto,
  onDeleteProduto,
}: ProdutosProps) {
  const [editingProduto, setEditingProduto] = useState<Produto | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [isFormDisabled, setIsFormDisabled] = useState(false)

  const { confirm, confirmState } = useConfirm()

  const resetForm = useCallback(() => {
    setEditingProduto(null)
    setIsFormDisabled(false)
    setFormKey((prev) => prev + 1)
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
      } catch (error) {
        setIsFormDisabled(false)
      }
    },
    [editingProduto, onAddProduto, onUpdateProduto, resetForm],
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
      } catch (error) {
        // Error handling is done in parent component
      }
    },
    [editingProduto, onDeleteProduto, resetForm],
  )

  // Automatically switch to pagination mode if there are many products
  React.useEffect(() => {
    if (produtos.length > 100) {
      setUsePagination(true)
    }
  }, [produtos.length])

  const [usePagination, setUsePagination] = useState(false)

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

      {usePagination || produtos.length > 100 ? (
        <ProdutoListPaginated onEdit={handleEdit} onDelete={handleDelete} onConfirm={confirm} refreshTrigger={0} />
      ) : (
        <ProdutoList produtos={produtos} onEdit={handleEdit} onDelete={handleDelete} onConfirm={confirm} />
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
