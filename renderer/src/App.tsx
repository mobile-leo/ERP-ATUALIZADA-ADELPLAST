"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import "./App.css"
import { Layout } from "../components/layout/Layout"
import { Dashboard } from "../components/dashboard/Dashboard"
import { Clientes } from "../components/clientes/Clientes"
import { Produtos } from "../components/produtos/Produtos"
import { Vendas } from "../components/vendas/Vendas"
import { ToastProvider, useToast } from "../components/common/ToastContext"
import type { Cliente, Produto } from "../components/common/types"
import { Relatorios } from "../components/relatorios/Relatorios"
import { Sync } from "../components/sync/Sync"

// Tipos para Electron API
declare global {
  interface Window {
    // @ts-ignore
    electronAPI?: {
      onNavigateToPage: (callback: (event: any, page: string) => void) => void
      onMenuAction: (callback: (event: any, action: string, data?: any) => void) => void
      onQuickAction: (callback: (event: any, action: string) => void) => void
      sendPageChanged: (page: string) => void
      removeAllListeners: (channel: string) => void
      clientes: {
        getAll: () => Promise<Cliente[]>
        create: (clienteData: Omit<Cliente, "id" | "dataCadastro">) => Promise<Cliente>
        update: (id: number, clienteData: Omit<Cliente, "id" | "dataCadastro">) => Promise<Cliente>
        delete: (id: number) => Promise<boolean>
      }
      produtos: {
        getAll: () => Promise<Produto[]>
        create: (produtoData: Omit<Produto, "id">) => Promise<Produto>
        update: (id: number, produtoData: Omit<Produto, "id">) => Promise<Produto>
        delete: (id: number) => Promise<boolean>
        getLowStock: () => Promise<Produto[]>
      }
      vendas: {
        getAll: () => Promise<any[]>
        create: (vendaData: {
          clienteId: number
          items: { produtoId: number; quantidade: number; preco: number }[]
          total: number
          desconto?: number
          observacoes?: string
          responsavelVenda?: string
          responsavelProduto?: string
        }) => Promise<{ id: number; success: boolean }>
        update: (id: number, vendaData: any) => Promise<{ id: number; success: boolean }>
        delete: (id: number) => Promise<boolean>
        getById: (id: number) => Promise<any>
        getByCliente: (clienteId: number) => Promise<any[]>
        getByPeriod: (dataInicio: string, dataFim: string) => Promise<any[]>
        getStats: () => Promise<any>
      }
      database: {
        backup: () => Promise<{ success: boolean; file?: string; error?: string }>
        getStats: () => Promise<any>
      }
      dialog: {
        showSaveDialog: (options: {
          defaultPath?: string
          filters?: { name: string; extensions: string[] }[]
        }) => Promise<{ canceled: boolean; filePath?: string }>
      }
      fs: {
        writeFile: (path: string, data: Buffer) => Promise<void>
      }
      print: {
        printHTML: (
          html: string,
          options?: {
            pageSize?: string
            margins?: { top: number; bottom: number; left: number; right: number }
            landscape?: boolean
          },
        ) => Promise<void>
      }
      os: {
        print: (vendaData: any) => Promise<{ success: boolean; error?: string }>
        generatePDF: (
          vendaData: any,
        ) => Promise<{ success: boolean; filePath?: string; fileName?: string; error?: string }>
        list: () => Promise<Array<{ name: string; path: string; created: string }>>
        openFolder: () => Promise<{ success: boolean; error?: string }>
      }
    }
    addToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void
  }
}

function AppContent() {
  const [page, setPage] = useState("dashboard")
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [loading, setLoading] = useState(true)

  const { showToast } = useToast()
  const clientesRef = useRef<Cliente[]>([])
  const produtosRef = useRef<Produto[]>([])

  // Adicionar addToast ao window para uso global
  useEffect(() => {
    window.addToast = showToast
  }, [showToast])

  // Configurar comunicação com Electron
  useEffect(() => {
    if (!window.electronAPI) return
    // @ts-ignore
    window.electronAPI.onNavigateToPage((_event: any, newPage: string) => {
      setPage(newPage)
    })
    // @ts-ignore   
    window.electronAPI.onMenuAction((_event: any, action: string, data?: any) => {
      handleMenuAction(action, data)
    })
    // @ts-ignore
    window.electronAPI.onQuickAction((_event: any, action: string) => {
      handleQuickAction(action)
    })
    // @ts-ignore
    window.electronAPI.sendPageChanged(page)

    return () => {
      // @ts-ignore 
      window.electronAPI?.removeAllListeners("navigate-to-page")
      // @ts-ignore
      window.electronAPI?.removeAllListeners("menu-action")
      // @ts-ignore
      window.electronAPI?.removeAllListeners("quick-action")
    }
  }, [page])

  // Carregar dados
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    if (!window.electronAPI) {
      loadFromLocalStorage()
      return
    }

    try {
      setLoading(true)

      const [clientesData, produtosData] = await Promise.all([
        // @ts-ignore
        window.electronAPI.clientes.getAll(),
        // @ts-ignore
        window.electronAPI.produtos.getAll(),
      ])

      setClientes(clientesData)
      setProdutos(produtosData)
      clientesRef.current = clientesData
      produtosRef.current = produtosData

      setTimeout(() => {
        showToast("🚀 Sistema Iniciado", "Sistema Adelplast iniciado com sucesso.", "success", 3000)
      }, 1000)
    } catch (error) {
      showToast("❌ Erro", "Erro ao carregar dados do banco", "error")
      loadFromLocalStorage()
    } finally {
      setLoading(false)
    }
  }

  const loadFromLocalStorage = () => {
    try {
      const storedClientes = localStorage.getItem("clientes")
      if (storedClientes) {
        const clientesData = JSON.parse(storedClientes)
        setClientes(clientesData)
        clientesRef.current = clientesData
      }

      const storedProdutos = localStorage.getItem("produtos")
      if (storedProdutos) {
        const produtosData = JSON.parse(storedProdutos)
        setProdutos(produtosData)
        produtosRef.current = produtosData
      }
    } catch (error) {
      console.error("Erro ao carregar dados do localStorage:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleMenuAction = async (action: string, data?: any) => {
    switch (action) {
      case "novo-cliente":
        setPage("clientes")
        setTimeout(() => {
          const firstInput = document.querySelector(".cliente-form-modern input") as HTMLInputElement
          if (firstInput) {
            firstInput.focus()
          }
        }, 100)
        break

      case "novo-produto":
        setPage("produtos")
        setTimeout(() => {
          const firstInput = document.querySelector(".produto-form-modern input") as HTMLInputElement
          if (firstInput) {
            firstInput.focus()
          }
        }, 100)
        break

      case "exportar-dados":
        if (data && window.electronAPI) {
          try {// @ts-ignore
            const stats = await window.electronAPI.database.getStats()
            const exportData = {
              clientes: clientesRef.current,
              produtos: produtosRef.current,
              stats,
              exportDate: new Date().toISOString(),
              version: "1.0.0",
            }

            const dataStr = JSON.stringify(exportData, null, 2)
            const blob = new Blob([dataStr], { type: "application/json" })
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = url
            a.download = "dados-erp.json"
            a.click()
            URL.revokeObjectURL(url)

            showToast("✅ Sucesso", "Dados exportados com sucesso!", "success")
          } catch (error) {
            showToast("❌ Erro", "Erro ao exportar dados", "error")
          }
        }
        break
    }
  }

  const handleQuickAction = (action: string) => {
    switch (action) {
      case "novo-cliente":
        handleMenuAction("novo-cliente")
        break
      case "novo-produto":
        handleMenuAction("novo-produto")
        break
      case "busca-global":
        const searchInput = document.querySelector(".search-input") as HTMLInputElement
        if (searchInput) {
          searchInput.focus()
        }
        break
    }
  }

  const handlePageChange = (newPage: string) => {
    setPage(newPage)
    if (window.electronAPI) {
      // @ts-ignore
      window.electronAPI.sendPageChanged(newPage)
    }
  }

  // Handlers otimizados para clientes
  const handleAddCliente = useCallback(
    async (clienteData: Omit<Cliente, "id" | "dataCadastro">) => {
      try {
        if (window.electronAPI) {// @ts-ignore
          const newCliente = await window.electronAPI.clientes.create(clienteData)
          const updatedClientes = [...clientesRef.current, newCliente]

          setClientes(updatedClientes)
          clientesRef.current = updatedClientes

          showToast("✅ Cliente Cadastrado", `Cliente "${clienteData.nome}" foi cadastrado com sucesso!`, "success")
        } else {
          const newId = clientesRef.current.length > 0 ? Math.max(...clientesRef.current.map((c) => c.id)) + 1 : 1
          const newCliente: Cliente = {
            id: newId,
            dataCadastro: new Date().toISOString(),
            ...clienteData,
          }

          const updatedClientes = [...clientesRef.current, newCliente]
          setClientes(updatedClientes)
          clientesRef.current = updatedClientes
          localStorage.setItem("clientes", JSON.stringify(updatedClientes))

          showToast("✅ Cliente Cadastrado", `Cliente "${clienteData.nome}" foi cadastrado com sucesso!`, "success")
        }
      } catch (error: any) {
        const errorMessage = error.message || "Erro ao cadastrar cliente"
        let errorTitle = "❌ Erro no Cadastro"

        if (errorMessage.includes("email já")) {
          errorTitle = "📧 Email Duplicado"
        } else if (errorMessage.includes("CNPJ já")) {
          errorTitle = "🏢 CNPJ Duplicado"
        }

        showToast(errorTitle, errorMessage, "error")
      }
    },
    [showToast],
  )

  const handleUpdateCliente = useCallback(
    async (id: number, clienteData: Omit<Cliente, "id" | "dataCadastro">) => {
      try {
        if (window.electronAPI) {// @ts-ignore
          const updatedCliente = await window.electronAPI.clientes.update(id, clienteData)
          const updatedClientes = clientesRef.current.map((cliente) => (cliente.id === id ? updatedCliente : cliente))

          setClientes(updatedClientes)
          clientesRef.current = updatedClientes

          showToast("✅ Cliente Atualizado", `Cliente "${clienteData.nome}" foi atualizado com sucesso!`, "success")
        } else {
          const updatedClientes = clientesRef.current.map((cliente) =>
            cliente.id === id ? { ...cliente, ...clienteData } : cliente,
          )
          setClientes(updatedClientes)
          clientesRef.current = updatedClientes
          localStorage.setItem("clientes", JSON.stringify(updatedClientes))

          showToast("✅ Cliente Atualizado", `Cliente "${clienteData.nome}" foi atualizado com sucesso!`, "success")
        }
      } catch (error: any) {
        const errorMessage = error.message || "Erro ao atualizar cliente"
        showToast("❌ Erro na Atualização", errorMessage, "error")
      }
    },
    [showToast],
  )

  const handleDeleteCliente = useCallback(
    async (id: number) => {
      try {
        const cliente = clientesRef.current.find((c) => c.id === id)

        if (window.electronAPI) {// @ts-ignore
          const success = await window.electronAPI.clientes.delete(id)
          if (success) {
            const updatedClientes = clientesRef.current.filter((cliente) => cliente.id !== id)
            setClientes(updatedClientes)
            clientesRef.current = updatedClientes

            if (cliente) {
              showToast("✅ Cliente Removido", `Cliente "${cliente.nome}" foi removido com sucesso!`, "success")
            }
          }
        } else {
          const updatedClientes = clientesRef.current.filter((cliente) => cliente.id !== id)
          setClientes(updatedClientes)
          clientesRef.current = updatedClientes
          localStorage.setItem("clientes", JSON.stringify(updatedClientes))

          if (cliente) {
            showToast("✅ Cliente Removido", `Cliente "${cliente.nome}" foi removido com sucesso!`, "success")
          }
        }
      } catch (error: any) {
        showToast("❌ Erro ao Remover", error.message || "Erro ao deletar cliente", "error")
      }
    },
    [showToast],
  )

  // Handlers otimizados para produtos
  const handleAddProduto = useCallback(
    async (produtoData: Omit<Produto, "id">) => {
      try {
        if (window.electronAPI) {// @ts-ignore
          const newProduto = await window.electronAPI.produtos.create(produtoData)
          const updatedProdutos = [...produtosRef.current, newProduto]

          setProdutos(updatedProdutos)
          produtosRef.current = updatedProdutos

          showToast("✅ Produto Cadastrado", `Produto "${produtoData.nome}" foi cadastrado com sucesso!`, "success")
        } else {
          const newId = produtosRef.current.length > 0 ? Math.max(...produtosRef.current.map((p) => p.id)) + 1 : 1
          const newProduto: Produto = {
            id: newId,
            ...produtoData,
          }

          const updatedProdutos = [...produtosRef.current, newProduto]
          setProdutos(updatedProdutos)
          produtosRef.current = updatedProdutos
          localStorage.setItem("produtos", JSON.stringify(updatedProdutos))

          showToast("✅ Produto Cadastrado", `Produto "${produtoData.nome}" foi cadastrado com sucesso!`, "success")
        }
      } catch (error: any) {
        showToast("❌ Erro no Cadastro", error.message || "Erro ao cadastrar produto", "error")
      }
    },
    [showToast],
  )

  const handleUpdateProduto = useCallback(
    async (id: number, produtoData: Omit<Produto, "id">) => {
      try {
        if (window.electronAPI) {// @ts-ignore
          const updatedProduto = await window.electronAPI.produtos.update(id, produtoData)
          const updatedProdutos = produtosRef.current.map((produto) => (produto.id === id ? updatedProduto : produto))

          setProdutos(updatedProdutos)
          produtosRef.current = updatedProdutos

          showToast("✅ Produto Atualizado", `Produto "${produtoData.nome}" foi atualizado com sucesso!`, "success")
        } else {
          const updatedProdutos = produtosRef.current.map((produto) =>
            produto.id === id ? { ...produto, ...produtoData } : produto,
          )
          setProdutos(updatedProdutos)
          produtosRef.current = updatedProdutos
          localStorage.setItem("produtos", JSON.stringify(updatedProdutos))

          showToast("✅ Produto Atualizado", `Produto "${produtoData.nome}" foi atualizado com sucesso!`, "success")
        }
      } catch (error: any) {
        showToast("❌ Erro na Atualização", error.message || "Erro ao atualizar produto", "error")
      }
    },
    [showToast],
  )

  const handleDeleteProduto = useCallback(
    async (id: number) => {
      try {
        const produto = produtosRef.current.find((p) => p.id === id)

        if (window.electronAPI) {// @ts-ignore
          const success = await window.electronAPI.produtos.delete(id)
          if (success) {
            const updatedProdutos = produtosRef.current.filter((produto) => produto.id !== id)
            setProdutos(updatedProdutos)
            produtosRef.current = updatedProdutos

            if (produto) {
              showToast("✅ Produto Removido", `Produto "${produto.nome}" foi removido com sucesso!`, "success")
            }
          }
        } else {
          const updatedProdutos = produtosRef.current.filter((produto) => produto.id !== id)
          setProdutos(updatedProdutos)
          produtosRef.current = updatedProdutos
          localStorage.setItem("produtos", JSON.stringify(updatedProdutos))

          if (produto) {
            showToast("✅ Produto Removido", `Produto "${produto.nome}" foi removido com sucesso!`, "success")
          }
        }
      } catch (error: any) {
        showToast("❌ Erro ao Remover", error.message || "Erro ao deletar produto", "error")
      }
    },
    [showToast],
  )

  // Handler para atualizar estoque após venda
  const handleUpdateProdutoEstoque = useCallback(
    async (produtoId: number, novoEstoque: number) => {
      try {
        const produto = produtosRef.current.find((p) => p.id === produtoId)
        if (!produto) return

        const produtoAtualizado = { ...produto, estoque: novoEstoque }

        if (window.electronAPI) {// @ts-ignore
          await window.electronAPI.produtos.update(produtoId, produtoAtualizado)
        }

        const updatedProdutos = produtosRef.current.map((p) => (p.id === produtoId ? produtoAtualizado : p))
        setProdutos(updatedProdutos)
        produtosRef.current = updatedProdutos

        if (!window.electronAPI) {
          localStorage.setItem("produtos", JSON.stringify(updatedProdutos))
        }
      } catch (error: any) {
        console.error("Erro ao atualizar estoque:", error)
      }
    },
    [produtosRef],
  )

  // Handlers otimizados para vendas
  const handleAddVenda = useCallback(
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
        if (window.electronAPI) {// @ts-ignore
          const result = await window.electronAPI.vendas.create(vendaData)

          // Atualizar estoque dos produtos após venda bem-sucedida
          for (const item of vendaData.items) {
            const produto = produtosRef.current.find((p) => p.id === item.produtoId)
            if (produto) {
              const novoEstoque = produto.estoque - item.quantidade
              await handleUpdateProdutoEstoque(item.produtoId, novoEstoque)
            }
          }

          const cliente = clientesRef.current.find((c) => c.id === vendaData.clienteId)
          const clienteNome = cliente?.nome || "Cliente"

          showToast(
            "✅ Venda Realizada",
            `Venda para ${clienteNome} - Total: R$ ${vendaData.total.toFixed(2)}`,
            "success",
          )
          return result
        } else {
          // Fallback para localStorage (desenvolvimento)
          const vendas = JSON.parse(localStorage.getItem("vendas") || "[]")
          const novaVenda = {
            id: vendas.length > 0 ? Math.max(...vendas.map((v: any) => v.id)) + 1 : 1,
            clienteId: vendaData.clienteId,
            clienteNome:
              clientesRef.current.find((c) => c.id === vendaData.clienteId)?.nome || "Cliente não encontrado",
            itens: vendaData.items.map((item) => {
              const produto = produtosRef.current.find((p) => p.id === item.produtoId)!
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
          localStorage.setItem("vendas", JSON.stringify(novasVendas))

          // Atualizar estoque
          for (const item of vendaData.items) {
            const produto = produtosRef.current.find((p) => p.id === item.produtoId)
            if (produto) {
              const novoEstoque = produto.estoque - item.quantidade
              await handleUpdateProdutoEstoque(item.produtoId, novoEstoque)
            }
          }

          const cliente = clientesRef.current.find((c) => c.id === vendaData.clienteId)
          showToast(
            "✅ Venda Realizada",
            `Venda para ${cliente?.nome} - Total: R$ ${vendaData.total.toFixed(2)}`,
            "success",
          )
          return { id: novaVenda.id, success: true }
        }
      } catch (error: any) {
        showToast("❌ Erro na Venda", error.message || "Erro ao realizar venda", "error")
        throw error
      }
    },
    [showToast, clientesRef, produtosRef, handleUpdateProdutoEstoque],
  )

  const handleUpdateVenda = useCallback(
    async (id: number, vendaData: any) => {
      try {
        if (!window.electronAPI) {
          throw new Error("A edição de vendas só está disponível no aplicativo desktop")
        }// @ts-ignore
        const result = await window.electronAPI.vendas.update(id, vendaData)

        // O estoque foi ajustado no banco; recarregar para refletir na interface
        // @ts-ignore
        const produtosData = await window.electronAPI.produtos.getAll()
        setProdutos(produtosData)
        produtosRef.current = produtosData

        showToast("✅ Venda Atualizada", `Venda #${id} atualizada com sucesso!`, "success")
        return result
      } catch (error: any) {
        showToast("❌ Erro ao Editar Venda", error.message || "Erro ao atualizar venda", "error")
        throw error
      }
    },
    [showToast],
  )

  const handleDeleteVenda = useCallback(
    async (id: number) => {
      try {
        if (window.electronAPI) {// @ts-ignore
          const success = await window.electronAPI.vendas.delete(id)
          if (success) {
            showToast("✅ Venda Removida", "Venda foi removida com sucesso!", "success")
          }
          return success
        } else {
          // Fallback para localStorage
          const vendas = JSON.parse(localStorage.getItem("vendas") || "[]")
          const venda = vendas.find((v: any) => v.id === id)
          const novasVendas = vendas.filter((v: any) => v.id !== id)
          localStorage.setItem("vendas", JSON.stringify(novasVendas))

          if (venda) {
            showToast("✅ Venda Removida", "Venda foi removida com sucesso!", "success")
          }
          return true
        }
      } catch (error: any) {
        showToast("❌ Erro ao Remover", error.message || "Erro ao deletar venda", "error")
        throw error
      }
    },
    [showToast],
  )

  const handleGetVendas = useCallback(async () => {
    try {
      if (window.electronAPI) {// @ts-ignore
        return await window.electronAPI.vendas.getAll()
      } else {
        // Fallback para localStorage
        return JSON.parse(localStorage.getItem("vendas") || "[]")
      }
    } catch (error: any) {
      console.error("Erro ao carregar vendas:", error)
      return []
    }
  }, [])

  const renderContent = () => {
    if (loading) {
      return (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100vh",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <div className="loading-spinner" style={{ width: "40px", height: "40px" }}></div>
          <p>Carregando dados...</p>
        </div>
      )
    }

    switch (page) {
      case "dashboard":
        return <Dashboard clientes={clientes} produtos={produtos} onGetVendas={handleGetVendas} />
      case "clientes":
        return (
          <Clientes
            clientes={clientes}
            onAddCliente={handleAddCliente}
            onUpdateCliente={handleUpdateCliente}
            onDeleteCliente={handleDeleteCliente}
          />
        )
      case "produtos":
        return (
          <Produtos
            produtos={produtos}
            onAddProduto={handleAddProduto}
            onUpdateProduto={handleUpdateProduto}
            onDeleteProduto={handleDeleteProduto}
          />
        )
      case "vendas":
        return (
          <Vendas
            clientes={clientes}
            produtos={produtos}
            onUpdateProdutoEstoque={handleUpdateProdutoEstoque}
            onAddVenda={handleAddVenda}
            onUpdateVenda={handleUpdateVenda}
            onDeleteVenda={handleDeleteVenda}
            onGetVendas={handleGetVendas}
          />
        )
      case "relatorios":
        return <Relatorios clientes={clientes} produtos={produtos} />
      case "sync":
        return <Sync />
      default:
        return <Dashboard clientes={clientes} produtos={produtos} onGetVendas={handleGetVendas} />
    }
  }

  return (
    <Layout currentPage={page} onPageChange={handlePageChange}>
      {renderContent()}
    </Layout>
  )
}

function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  )
}

export default App
