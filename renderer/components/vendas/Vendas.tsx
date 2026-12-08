"use client"
import React, { useState, useCallback, useRef } from "react"
import { VendaForm } from "./VendaForm"
import { ConfirmModal } from "../common/ConfirmModal"
import { useConfirm } from "../common/useConfirm"
import type { Cliente, Produto, Venda } from "../common/types"
import "./Vendas.css"
import "./VendaSuccessModal.css"
import "./VendaReceipt.css"
import { OSPrintGenerator } from "./OSPrintGenerator"
import "./VendaFormClassic.css"
import { VendaListPaginated } from "./VendaListPaginated"

interface VendaEditPayload {
  clienteId: number
  items: { produtoId: number; quantidade: number; preco: number }[]
  total: number
  desconto?: number
  frete?: number
  formaPagamento?: string
  observacoes?: string
  responsavelVenda?: string
  responsavelProduto?: string
}

interface VendasProps {
  clientes: Cliente[]
  produtos: Produto[]
  onUpdateProdutoEstoque?: (produtoId: number, novoEstoque: number) => void
  onAddVenda?: (vendaData: {
    clienteId: number
    items: { produtoId: number; quantidade: number; preco: number }[]
    total: number
    desconto?: number
    observacoes?: string
    responsavelVenda?: string
    responsavelProduto?: string
  }) => Promise<{ id: number; success: boolean }>
  onUpdateVenda?: (id: number, vendaData: VendaEditPayload) => Promise<unknown>
  onDeleteVenda?: (id: number) => Promise<boolean>
  onGetVendas?: () => Promise<any[]>
}

// Ícone SVG profissional
const ShoppingCartIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
)

export function Vendas({
  clientes,
  produtos,
  onUpdateProdutoEstoque,
  onAddVenda,
  onUpdateVenda,
  onDeleteVenda,
  onGetVendas,
}: VendasProps) {
  const [vendas, setVendas] = useState<Venda[]>([])
  const [formKey, setFormKey] = useState(0)
  const [listVersion, setListVersion] = useState(0)
  const [vendaEmEdicao, setVendaEmEdicao] = useState<Venda | null>(null)
  const formRef = useRef<HTMLDivElement>(null)
  const [isFormDisabled, setIsFormDisabled] = useState(false)

  const { confirm, confirmState } = useConfirm()

  // Carregar vendas na inicialização
  React.useEffect(() => {
    loadVendas()
  }, [])

  const loadVendas = async () => {
    try {
      if (onGetVendas) {
        const vendasData = await onGetVendas()
        setVendas(vendasData)
      } else {
        // Fallback para localStorage
        const storedVendas = localStorage.getItem("vendas")
        if (storedVendas) {
          setVendas(JSON.parse(storedVendas))
        }
      }
    } catch (error) {
      console.error("Erro ao carregar vendas:", error)
    }
  }

  const resetForm = useCallback(() => {
    setIsFormDisabled(false)
    setFormKey((prev) => prev + 1)
  }, [])

  const handleVendaCompleted = useCallback(() => {
    console.log("✅ Venda concluída, resetando formulário...")
    setIsFormDisabled(false)
    setFormKey((prev) => prev + 1)
  }, [])

  const handleSubmitVenda = useCallback(
    async (vendaData: {
      clienteId: number
      items: { produtoId: number; quantidade: number; preco: number }[]
      total: number
      desconto?: number
      observacoes?: string
      responsavelVenda?: string
      responsavelProduto?: string
    }) => {
      try {
        setIsFormDisabled(true)

        // Verificar estoque disponível
        for (const item of vendaData.items) {
          const produto = produtos.find((p) => p.id === item.produtoId)
          if (!produto) throw new Error(`Produto com ID ${item.produtoId} não encontrado`)
          if (produto.estoque < item.quantidade) {
            throw new Error(`Estoque insuficiente para ${produto.nome}. Disponível: ${produto.estoque}`)
          }
        }

        // 🧩 CAMINHO COM BACKEND
        if (onAddVenda) {
          const result = await onAddVenda(vendaData)
          await loadVendas()
          return result // ✅ <-- AGORA RETORNA O ID CERTO
        }

        // 🧩 Fallback para localStorage
        const novoId = vendas.length > 0 ? Math.max(...vendas.map((v) => v.id)) + 1 : 1
        const novaVenda: Venda = {
          id: novoId,
          clienteId: vendaData.clienteId,
          clienteNome: clientes.find((c) => c.id === vendaData.clienteId)?.nome || "Cliente não encontrado",
          itens: vendaData.items.map((item) => {
            const produto = produtos.find((p) => p.id === item.produtoId)!
            return {
              produtoId: item.produtoId,
              produtoNome: produto.nome,
              quantidade: item.quantidade,
              precoUnitario: item.preco,
              subtotal: item.quantidade * item.preco,
            }
          }),
          total: vendaData.total,
          dataVenda: new Date().toISOString(),
          observacoes: vendaData.observacoes,
          responsavelVenda: vendaData.responsavelVenda,
          responsavelProduto: vendaData.responsavelProduto,
        }

        const novasVendas = [...vendas, novaVenda]
        setVendas(novasVendas)
        localStorage.setItem("vendas", JSON.stringify(novasVendas))

        if (onUpdateProdutoEstoque) {
          for (const item of vendaData.items) {
            const produto = produtos.find((p) => p.id === item.produtoId)
            if (produto) {
              const novoEstoque = produto.estoque - item.quantidade
              onUpdateProdutoEstoque(item.produtoId, novoEstoque)
            }
          }
        }

        return { id: novoId, success: true } // ✅ <-- ISSO RESOLVE
      } catch (error: any) {
        setIsFormDisabled(false)
        console.error("❌ Erro na Venda:", error.message)
        throw error
      }
    },
    [vendas, produtos, clientes, onAddVenda, onUpdateProdutoEstoque],
  )

  const handleDeleteVenda = useCallback(
    async (id: number) => {
      const venda = vendas.find((v) => v.id === id)
      if (!venda) return

      const cliente = clientes.find((c) => c.id === venda.clienteId)
      const clienteNome = cliente?.nome || "Cliente não encontrado"

      const confirmed = await confirm({
        title: "Confirmar Exclusão",
        message: `Tem certeza que deseja excluir a venda #${id} para ${clienteNome}?\n\nEsta ação não pode ser desfeita e o estoque NÃO será restaurado.`,
        confirmText: "Sim, Excluir",
        cancelText: "Cancelar",
        type: "danger",
      })

      if (confirmed) {
        try {
          if (onDeleteVenda) {
            await onDeleteVenda(id)
            // Recarregar vendas após deletar
            await loadVendas()
          } else {
            // Fallback para localStorage
            const novasVendas = vendas.filter((v) => v.id !== id)
            setVendas(novasVendas)
            localStorage.setItem("vendas", JSON.stringify(novasVendas))
          }
          console.log(`✅ Venda #${id} excluída com sucesso!`)
        } catch (error) {
          console.error("Erro ao deletar venda:", error)
        }
      }
    },
    [vendas, clientes, confirm, onDeleteVenda],
  )

  const handleSaveEdicao = useCallback(
    async (id: number, vendaData: VendaEditPayload) => {
      if (!onUpdateVenda) throw new Error("Edição de vendas indisponível")
      await onUpdateVenda(id, vendaData)
      await loadVendas()
      setListVersion((prev) => prev + 1)
      setVendaEmEdicao(null)
      setFormKey((prev) => prev + 1)
    },
    [onUpdateVenda],
  )

  const handleStartEdit = useCallback((venda: Venda) => {
    setVendaEmEdicao(venda)
    setFormKey((prev) => prev + 1)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
  }, [])

  const handleCancel = useCallback(() => {
    setVendaEmEdicao(null)
    resetForm()
  }, [resetForm])

  const handlePrintOS = async (venda: Venda) => {
    try {
      console.log("🖨️ Iniciando impressão da OS #" + venda.id)

      // Buscar dados completos da venda
      const cliente = clientes.find((c) => c.id === venda.clienteId)
      if (!cliente) {
        if (window.showToast) {
          window.showToast("❌ Erro", "Cliente não encontrado", "error")
        }
        return
      }

      // Preparar dados para impressão
      const vendaCompleta = {
        id: venda.id,
        cliente: cliente,
        items: venda.itens.map((item) => {
          const produto = produtos.find((p) => p.id === item.produtoId)
          return {
            produto: produto || {
              id: item.produtoId,
              nome: item.produtoNome,
              preco: item.precoUnitario,
              estoque: 0,
            },
            quantidade: item.quantidade,
            preco: item.precoUnitario,
            subtotal: item.subtotal,
          }
        }),
        subtotal: venda.itens.reduce((acc, item) => acc + item.subtotal, 0),
        desconto: venda.desconto || 0,
        frete: venda.frete || 0,
        total: venda.total,
        formaPagamento: venda.formaPagamento || "Não informado",
        observacoes: venda.observacoes,
        data: venda.dataVenda,
      }

      // Usar o OSPrintGenerator
      await OSPrintGenerator.printOS(vendaCompleta)
      if (window.showToast) {
        window.showToast("✅ Sucesso", "OS enviada para impressão", "success")
      }
    } catch (error) {
      console.error("❌ Erro ao imprimir OS:", error)
      if (window.showToast) {
        window.showToast("❌ Erro", "Erro ao imprimir OS", "error")
      }
    }
  }

  // Estatísticas rápidas
  const totalVendas = vendas.reduce((acc, venda) => acc + venda.total, 0)
  const vendasHoje = vendas.filter((venda) => {
    const hoje = new Date()
    const dataVenda = new Date(venda.dataVenda)
    return dataVenda.toDateString() === hoje.toDateString()
  })
  const totalVendasHoje = vendasHoje.reduce((acc, venda) => acc + venda.total, 0)

  return (
    <div className="vendas-page">
      <div className="page-header">
        <div className="page-header-icon">
          <ShoppingCartIcon />
        </div>
        <div className="page-header-content">
          <h1 className="page-title">Sistema de Vendas</h1>
          <p className="page-subtitle">
            Gerencie suas vendas de forma profissional • {vendas.length} venda{vendas.length !== 1 ? "s" : ""} • Total:
            R$ {totalVendas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            {vendasHoje.length > 0 && (
              <> • Hoje: R$ {totalVendasHoje.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</>
            )}
          </p>
        </div>
      </div>

      <div ref={formRef}>
        <VendaForm
          key={formKey}
          clientes={clientes}
          produtos={produtos}
          onSubmit={handleSubmitVenda}
          onCancel={handleCancel}
          onVendaCompleted={handleVendaCompleted}
          disabled={isFormDisabled}
          vendaEmEdicao={vendaEmEdicao}
          onUpdate={handleSaveEdicao}
        />
      </div>

      <VendaListPaginated
        clientes={clientes}
        produtos={produtos}
        onEdit={onUpdateVenda ? handleStartEdit : undefined}
        onDelete={handleDeleteVenda}
        onConfirm={confirm}
        onPrint={handlePrintOS}
        refreshTrigger={formKey + listVersion} // Recarrega a lista após nova venda ou edição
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
}
