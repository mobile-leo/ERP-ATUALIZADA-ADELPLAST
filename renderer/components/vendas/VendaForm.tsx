"use client"
import type React from "react"
import { useState, useEffect, useRef, useMemo } from "react"
import type { Cliente, Produto, Funcionario, Venda } from "../common/types"
import {
  arredondarQuantidade,
  arredondarValor,
  excedeEstoque,
  formatarQuantidade,
  formatarQuantidadeEditavel,
  lerQuantidade,
} from "../common/quantidade"
import { VendaSuccessModal } from "./VendaSuccessModal"
import { VendaReceipt } from "./VendaReceipt"
import "./VendaFormClassic.css"

interface ItemVenda {
  produtoId: number
  produto: Produto
  quantidade: number
  precoUnitario: number
  subtotal: number
}

interface VendaFormProps {
  clientes: Cliente[]
  produtos: Produto[]
  onSubmit: (venda: {
    clienteId: number
    items: { produtoId: number; quantidade: number; preco: number }[]
    total: number
    desconto?: number
    frete?: number
    formaPagamento?: string
    observacoes?: string
    responsavelVenda?: string
    responsavelProduto?: string
  }) => Promise<{ id: number }> // ✅ GARANTIR QUE RETORNA O ID
  onCancel?: () => void
  onVendaCompleted?: () => void
  disabled?: boolean
  vendaEmEdicao?: Venda | null
  onUpdate?: (
    id: number,
    venda: {
      clienteId: number
      items: { produtoId: number; quantidade: number; preco: number }[]
      total: number
      desconto?: number
      frete?: number
      formaPagamento?: string
      observacoes?: string
      responsavelVenda?: string
      responsavelProduto?: string
    },
  ) => Promise<unknown>
}

export function VendaForm({
  clientes,
  produtos,
  onSubmit,
  onCancel,
  onVendaCompleted,
  disabled = false,
  vendaEmEdicao = null,
  onUpdate,
}: VendaFormProps) {
  const isEditing = !!vendaEmEdicao

  // Estados principais (pré-preenchidos quando está editando uma venda existente)
  const [clienteId, setClienteId] = useState<number | null>(vendaEmEdicao?.clienteId ?? null)
  const [clienteIdInput, setClienteIdInput] = useState(vendaEmEdicao?.clienteId ? String(vendaEmEdicao.clienteId) : "")
  const [items, setItems] = useState<ItemVenda[]>(() =>
    (vendaEmEdicao?.itens || []).map((item) => {
      const produto = produtos.find((p) => p.id === item.produtoId) || {
        id: item.produtoId,
        nome: item.produtoNome || "Produto",
        preco: item.precoUnitario,
        estoque: 0,
      }
      return {
        produtoId: item.produtoId,
        produto,
        quantidade: item.quantidade,
        precoUnitario: item.precoUnitario,
        subtotal: arredondarValor(item.quantidade * item.precoUnitario),
      }
    }),
  )
  const [desconto, setDesconto] = useState(String(vendaEmEdicao?.desconto || 0))
  const [frete, setFrete] = useState(String(vendaEmEdicao?.frete || 0))
  const [formaPagamento, setFormaPagamento] = useState(vendaEmEdicao?.formaPagamento || "pix")
  const [observacoes, setObservacoes] = useState(vendaEmEdicao?.observacoes || "")
  const [responsavelVenda, setResponsavelVenda] = useState(vendaEmEdicao?.responsavelVenda || "")
  const [responsavelProduto, setResponsavelProduto] = useState(vendaEmEdicao?.responsavelProduto || "")
  const [funcionarioId, setFuncionarioId] = useState<number | null>(null)
  const [funcionarioIdInput, setFuncionarioIdInput] = useState("")
  const [produtorId, setProdutorId] = useState<number | null>(null)
  const [produtorIdInput, setProdutorIdInput] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [completedVenda, setCompletedVenda] = useState<any>(null)

  const [showClienteModal, setShowClienteModal] = useState(false)
  const [showProdutoModal, setShowProdutoModal] = useState(false)
  const [showFuncionarioModal, setShowFuncionarioModal] = useState(false)
  const [showProdutorModal, setShowProdutorModal] = useState(false)
  const [clienteSearchTerm, setClienteSearchTerm] = useState("")
  const [produtoSearchTerm, setProdutoSearchTerm] = useState("")
  const [funcionarioSearchTerm, setFuncionarioSearchTerm] = useState("")
  const [produtorSearchTerm, setProdutorSearchTerm] = useState("")

  const clienteIdRef = useRef<HTMLInputElement>(null)
  const produtoIdRef = useRef<HTMLInputElement>(null)
  const funcionarioIdRef = useRef<HTMLInputElement>(null)
  const produtorIdRef = useRef<HTMLInputElement>(null)

  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])

  // Carregar funcionários
  useEffect(() => {
    const loadFuncionarios = async () => {
      try {
        // @ts-ignore
        const funcionariosData = await window.electronAPI.funcionarios.getAll()
        setFuncionarios(funcionariosData)
      } catch (error) {
        console.error("Erro ao carregar funcionários:", error)
      }
    }

    loadFuncionarios()
  }, [])

  // Ao editar, localizar vendedor e produtor pelo nome gravado na venda
  useEffect(() => {
    if (!vendaEmEdicao || funcionarios.length === 0) return

    const vendedor = funcionarios.find((f) => f.tipo === "vendedor" && f.nome === vendaEmEdicao.responsavelVenda)
    if (vendedor) {
      setFuncionarioId(vendedor.id)
      setFuncionarioIdInput(vendedor.id.toString())
    }

    const produtor = funcionarios.find((f) => f.tipo === "producao" && f.nome === vendaEmEdicao.responsavelProduto)
    if (produtor) {
      setProdutorId(produtor.id)
      setProdutorIdInput(produtor.id.toString())
    }
  }, [funcionarios, vendaEmEdicao])

  // Quantidade que a venda em edição já reserva de cada produto no estoque
  const quantidadeOriginal = useMemo(() => {
    const mapa = new Map<number, number>()
    for (const item of vendaEmEdicao?.itens || []) {
      mapa.set(item.produtoId, (mapa.get(item.produtoId) || 0) + item.quantidade)
    }
    return mapa
  }, [vendaEmEdicao])

  const estoqueDisponivel = (produto: Produto) =>
    arredondarQuantidade(produto.estoque + (quantidadeOriginal.get(produto.id) || 0))

  // Cliente selecionado
  const clienteSelecionado = useMemo(() => {
    return clientes.find((c) => c.id === clienteId)
  }, [clientes, clienteId])

  // Funcionário selecionado
  const funcionarioSelecionado = useMemo(() => {
    return funcionarios.find((f) => f.id === funcionarioId)
  }, [funcionarios, funcionarioId])

  // Produtor selecionado
  const produtorSelecionado = useMemo(() => {
    return funcionarios.find((f) => f.id === produtorId)
  }, [funcionarios, produtorId])

  // Produtos disponíveis (com estoque > 0)
  const produtosDisponiveis = useMemo(() => {
    return produtos.filter((produto) => produto.estoque + (quantidadeOriginal.get(produto.id) || 0) > 0)
  }, [produtos, quantidadeOriginal])

  // Funcionários vendedores disponíveis
  const funcionariosVendedores = useMemo(() => {
    return funcionarios.filter((funcionario) => funcionario.tipo === "vendedor" && funcionario.ativo)
  }, [funcionarios])

  // Funcionários produtores disponíveis
  const funcionariosProdutores = useMemo(() => {
    return funcionarios.filter((funcionario) => funcionario.tipo === "producao" && funcionario.ativo)
  }, [funcionarios])

  // Cálculos
  const subtotal = useMemo(() => items.reduce((acc, item) => acc + item.subtotal, 0), [items])
  const valorDesconto = useMemo(() => Math.min(Number.parseFloat(desconto) || 0, subtotal), [desconto, subtotal])
  const valorFrete = useMemo(() => Math.max(0, Number.parseFloat(frete) || 0), [frete])
  const total = useMemo(() => Math.max(0, subtotal - valorDesconto + valorFrete), [subtotal, valorDesconto, valorFrete])

  // Focus inicial
  useEffect(() => {
    if (!disabled && clienteIdRef.current) {
      clienteIdRef.current.focus()
    }
  }, [disabled])

  // Buscar cliente por ID
  const handleClienteIdChange = (value: string) => {
    setClienteIdInput(value)

    if (value.trim()) {
      const id = Number.parseInt(value)
      const cliente = clientes.find((c) => c.id === id || c.customId === value)

      if (cliente) {
        setClienteId(cliente.id)
        setErrors((prev) => ({ ...prev, cliente: "" }))
      } else {
        setClienteId(null)
      }
    } else {
      setClienteId(null)
    }
  }

  // Buscar funcionário por ID
  const handleFuncionarioIdChange = (value: string) => {
    setFuncionarioIdInput(value)

    if (value.trim()) {
      const id = Number.parseInt(value)
      const funcionario = funcionariosVendedores.find((f) => f.id === id || f.customId === value)

      if (funcionario) {
        setFuncionarioId(funcionario.id)
        setResponsavelVenda(funcionario.nome)
        setErrors((prev) => ({ ...prev, funcionario: "" }))
      } else {
        setFuncionarioId(null)
        setResponsavelVenda("")
      }
    } else {
      setFuncionarioId(null)
      setResponsavelVenda("")
    }
  }

  // Buscar produtor por ID
  const handleProdutorIdChange = (value: string) => {
    setProdutorIdInput(value)

    if (value.trim()) {
      const id = Number.parseInt(value)
      const produtor = funcionariosProdutores.find((f) => f.id === id || f.customId === value)

      if (produtor) {
        setProdutorId(produtor.id)
        setResponsavelProduto(produtor.nome)
        setErrors((prev) => ({ ...prev, produtor: "" }))
      } else {
        setProdutorId(null)
        setResponsavelProduto("")
      }
    } else {
      setProdutorId(null)
      setResponsavelProduto("")
    }
  }

  // Adicionar produto por ID
  const [produtoIdInput, setProdutoIdInput] = useState("")
  const [quantidadeInput, setQuantidadeInput] = useState("1")

  const handleAddProdutoById = () => {
    if (!produtoIdInput.trim()) return

    const id = Number.parseInt(produtoIdInput)
    const produto = produtosDisponiveis.find((p) => p.id === id || p.customId === produtoIdInput)

    if (!produto) {
      setErrors((prev) => ({ ...prev, produto: "Produto não encontrado" }))
      return
    }

    const quantidade = lerQuantidade(quantidadeInput)
    if (quantidade === null || quantidade <= 0) {
      setErrors((prev) => ({ ...prev, produto: "Quantidade inválida. Exemplo: 1,5" }))
      return
    }
    const quantidadeAtual = items.find((item) => item.produtoId === produto.id)?.quantidade || 0

    if (excedeEstoque(arredondarQuantidade(quantidadeAtual + quantidade), estoqueDisponivel(produto))) {
      setErrors((prev) => ({
        ...prev,
        produto: `Estoque insuficiente. Disponível: ${formatarQuantidade(estoqueDisponivel(produto) - quantidadeAtual)}`,
      }))
      return
    }

    const itemExistente = items.find((item) => item.produtoId === produto.id)

    if (itemExistente) {
      setItems((prev) =>
        prev.map((item) =>
          item.produtoId === produto.id
            ? {
                ...item,
                quantidade: arredondarQuantidade(item.quantidade + quantidade),
                subtotal: arredondarValor(arredondarQuantidade(item.quantidade + quantidade) * item.precoUnitario),
              }
            : item,
        ),
      )
    } else {
      const novoItem: ItemVenda = {
        produtoId: produto.id,
        produto,
        quantidade,
        precoUnitario: produto.preco,
        subtotal: arredondarValor(quantidade * produto.preco),
      }
      setItems((prev) => [...prev, novoItem])
    }

    // Limpar campos
    setProdutoIdInput("")
    setQuantidadeInput("1")
    setErrors((prev) => ({ ...prev, produto: "" }))

    // Focus no próximo produto
    if (produtoIdRef.current) {
      produtoIdRef.current.focus()
    }
  }

  // Remover item
  const handleRemoveItem = (produtoId: number) => {
    setItems((prev) => prev.filter((item) => item.produtoId !== produtoId))
  }

  // Texto que o usuário está digitando em cada quantidade (permite "0," e "1," no meio da digitação)
  const [rascunhosQuantidade, setRascunhosQuantidade] = useState<Record<number, string>>({})

  // Alterar quantidade
  const handleQuantidadeChange = (produtoId: number, texto: string) => {
    setRascunhosQuantidade((prev) => ({ ...prev, [produtoId]: texto }))

    const produto = produtos.find((p) => p.id === produtoId)
    if (!produto) return

    const quantidade = lerQuantidade(texto)

    if (quantidade === null || quantidade <= 0) {
      setErrors((prev) => ({ ...prev, [`item_${produtoId}`]: "Informe uma quantidade válida (ex.: 1,5)" }))
      return
    }

    if (excedeEstoque(quantidade, estoqueDisponivel(produto))) {
      setErrors((prev) => ({
        ...prev,
        [`item_${produtoId}`]: `Máximo: ${formatarQuantidade(estoqueDisponivel(produto))}`,
      }))
      return
    }

    setItems((prev) =>
      prev.map((item) =>
        item.produtoId === produtoId
          ? {
              ...item,
              quantidade,
              subtotal: arredondarValor(quantidade * item.precoUnitario),
            }
          : item,
      ),
    )

    setErrors((prev) => ({ ...prev, [`item_${produtoId}`]: "" }))
  }

  // Ao sair do campo, volta para a última quantidade válida
  const handleQuantidadeBlur = (produtoId: number) => {
    setRascunhosQuantidade((prev) => {
      const restante = { ...prev }
      delete restante[produtoId]
      return restante
    })
    setErrors((prev) => ({ ...prev, [`item_${produtoId}`]: "" }))
  }

  // Alterar preço unitário
  const handlePrecoUnitarioChange = (produtoId: number, novoPreco: string) => {
    const preco = Number.parseFloat(novoPreco) || 0

    if (preco < 0) {
      setErrors((prev) => ({
        ...prev,
        [`preco_${produtoId}`]: "Preço não pode ser negativo",
      }))
      return
    }

    setItems((prev) =>
      prev.map((item) =>
        item.produtoId === produtoId
          ? {
              ...item,
              precoUnitario: preco,
              subtotal: arredondarValor(item.quantidade * preco),
            }
          : item,
      ),
    )

    setErrors((prev) => ({ ...prev, [`preco_${produtoId}`]: "" }))
  }

  // Validação
  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!clienteId) newErrors.cliente = "Selecione um cliente"
    if (items.length === 0) newErrors.items = "Adicione pelo menos um produto"

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  // Gerar PDF da OS
  const handleGeneratePDF = async () => {
    if (!completedVenda) {
      console.error("❌ Dados da venda não disponíveis para PDF")
      return
    }

    try {
      console.log("📄 Iniciando geração de PDF da OS #" + completedVenda.id)

      // Preparar dados da venda no formato esperado pelo OSManager
      const vendaData = {
        id: completedVenda.id, // ✅ USAR O ID CORRETO DA VENDA
        data: completedVenda.data,
        cliente: completedVenda.cliente,
        items: completedVenda.items.map(
          (item: {
            produto: { unidadeMedida: any; tamanho: any; cor: any; espessura: any }
            quantidade: any
            preco: any
            subtotal: any
          }) => ({
            produto: item.produto,
            quantidade: item.quantidade,
            preco: item.preco,
            subtotal: item.subtotal,
            // Adicionar campos extras se existirem
            unidadeMedida: item.produto.unidadeMedida,
            tamanho: item.produto.tamanho,
            cor: item.produto.cor,
            espessura: item.produto.espessura,
          }),
        ),
        subtotal: completedVenda.subtotal,
        desconto: completedVenda.desconto || 0,
        frete: completedVenda.frete || 0,
        total: completedVenda.total,
        formaPagamento: completedVenda.formaPagamento,
        observacoes: completedVenda.observacoes,
        responsavelVenda: completedVenda.responsavelVenda,
        responsavelProduto: completedVenda.responsavelProduto,
      }

      console.log("📋 Dados preparados para PDF:", vendaData)

      // Chamar o OSManager via IPC
      // @ts-ignore
      const result = await window.electronAPI.generateOSPDF(vendaData)

      console.log("📄 Resultado da geração de PDF:", result)

      if (result.success) {
        console.log("✅ PDF gerado com sucesso:", result.filePath)

        // Mostrar toast de sucesso se disponível
        if (typeof window !== "undefined" && window.showToast) {
          window.showToast("✅ Sucesso", `PDF salvo em: ${result.fileName}`, "success")
        }

        return result
      } else {
        throw new Error(result.error || "Erro desconhecido ao gerar PDF")
      }
    } catch (error) {
      console.error("❌ Erro ao gerar PDF:", error)

      // Mostrar toast de erro se disponível
      if (typeof window !== "undefined" && window.showToast) {
        const errorMessage =
          error instanceof Error ? error.message : typeof error === "string" ? error : "Erro desconhecido"
        window.showToast("❌ Erro", `Erro ao gerar PDF: ${errorMessage}`, "error")
      }

      throw error
    }
  }

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (disabled || !validateForm() || isSubmitting) return

    setIsSubmitting(true)

    if (vendaEmEdicao) {
      try {
        if (!onUpdate) throw new Error("Edição de vendas indisponível")
        await onUpdate(vendaEmEdicao.id, {
          clienteId: clienteId!,
          items: items.map((item) => ({
            produtoId: item.produtoId,
            quantidade: item.quantidade,
            preco: item.precoUnitario,
          })),
          total,
          desconto: valorDesconto,
          frete: valorFrete,
          formaPagamento: formaPagamento || undefined,
          observacoes: observacoes.trim() || undefined,
          responsavelVenda: responsavelVenda.trim() || undefined,
          responsavelProduto: responsavelProduto.trim() || undefined,
        })
        onVendaCompleted?.()
      } catch (error: any) {
        console.error("Erro ao editar venda:", error)
        setErrors((prev) => ({ ...prev, submit: error?.message || "Erro ao salvar a venda" }))
        setIsSubmitting(false)
      }
      return
    }

    try {
      console.log("🚀 Iniciando submissão da venda...")

      // ✅ AGUARDAR O RESULTADO DO ONSUBMIT PARA OBTER O ID CORRETO
      const result = await onSubmit({
        clienteId: clienteId!,
        items: items.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          preco: item.precoUnitario,
        })),
        total,
        desconto: valorDesconto > 0 ? valorDesconto : undefined,
        frete: valorFrete > 0 ? valorFrete : undefined,
        formaPagamento: formaPagamento || undefined,
        observacoes: observacoes.trim() || undefined,
        responsavelVenda: responsavelVenda.trim() || undefined,
        responsavelProduto: responsavelProduto.trim() || undefined,
      })

      console.log("✅ Venda salva com sucesso, resultado:", result)

      // ✅ USAR O ID RETORNADO PELO BANCO DE DADOS
      const vendaId = result?.id || Date.now() // Fallback apenas se não vier ID

      console.log("🆔 ID da venda para usar:", vendaId)

      // Criar venda completa para o modal
      const vendaCompleta = {
        id: vendaId, // ✅ ID CORRETO DO BANCO
        cliente: clienteSelecionado!,
        items: items.map((item) => ({
          produto: item.produto,
          quantidade: item.quantidade,
          preco: item.precoUnitario,
          subtotal: item.subtotal,
        })),
        subtotal,
        desconto: valorDesconto > 0 ? valorDesconto : undefined,
        frete: valorFrete > 0 ? valorFrete : undefined,
        formaPagamento: formaPagamento || undefined,
        total,
        observacoes: observacoes.trim() || undefined,
        responsavelVenda: responsavelVenda.trim() || undefined,
        responsavelProduto: responsavelProduto.trim() || undefined,
        data: new Date().toISOString(),
      }

      console.log("📋 Venda completa criada:", vendaCompleta)

      setCompletedVenda(vendaCompleta)
      setShowSuccessModal(true)
    } catch (error) {
      console.error("Erro na venda:", error)
      setIsSubmitting(false)
    }
  }

  // Reset form
  const resetForm = () => {
    setClienteId(null)
    setClienteIdInput("")
    setFuncionarioId(null)
    setFuncionarioIdInput("")
    setProdutorId(null)
    setProdutorIdInput("")
    setItems([])
    setDesconto("0")
    setFrete("0")
    setFormaPagamento("pix")
    setObservacoes("")
    setResponsavelVenda("")
    setResponsavelProduto("")
    setProdutoIdInput("")
    setQuantidadeInput("1")
    setErrors({})
  }

  const handleCancel = () => {
    resetForm()
    onCancel?.()
  }

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false)
    setCompletedVenda(null)
    resetForm()
    setIsSubmitting(false)
    onVendaCompleted?.()
  }

  const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

  // Handle Enter key navigation
  const handleKeyPress = (e: React.KeyboardEvent, nextAction?: () => void) => {
    if (e.key === "Enter") {
      e.preventDefault()
      nextAction?.()
    }
  }

  // Filtrar clientes para o modal
  const filteredClientes = useMemo(() => {
    if (!clienteSearchTerm.trim()) return clientes
    const term = clienteSearchTerm.toLowerCase()
    return clientes.filter(
      (cliente) =>
        cliente.nome.toLowerCase().includes(term) ||
        cliente.id.toString().includes(term) ||
        (cliente.customId && cliente.customId.toLowerCase().includes(term)) ||
        (cliente.email && cliente.email.toLowerCase().includes(term)),
    )
  }, [clientes, clienteSearchTerm])

  // Filtrar produtos para o modal
  const filteredProdutos = useMemo(() => {
    if (!produtoSearchTerm.trim()) return produtosDisponiveis
    const term = produtoSearchTerm.toLowerCase()
    return produtosDisponiveis.filter(
      (produto) =>
        produto.nome.toLowerCase().includes(term) ||
        produto.id.toString().includes(term) ||
        (produto.customId && produto.customId.toLowerCase().includes(term)),
    )
  }, [produtosDisponiveis, produtoSearchTerm])

  // Filtrar funcionários para o modal
  const filteredFuncionarios = useMemo(() => {
    if (!funcionarioSearchTerm.trim()) return funcionariosVendedores
    const term = funcionarioSearchTerm.toLowerCase()
    return funcionariosVendedores.filter(
      (funcionario) =>
        funcionario.nome.toLowerCase().includes(term) ||
        funcionario.id.toString().includes(term) ||
        (funcionario.customId && funcionario.customId.toLowerCase().includes(term)),
    )
  }, [funcionariosVendedores, funcionarioSearchTerm])

  // Filtrar produtores para o modal
  const filteredProdutores = useMemo(() => {
    if (!produtorSearchTerm.trim()) return funcionariosProdutores
    const term = produtorSearchTerm.toLowerCase()
    return funcionariosProdutores.filter(
      (produtor) =>
        produtor.nome.toLowerCase().includes(term) ||
        produtor.id.toString().includes(term) ||
        (produtor.customId && produtor.customId.toLowerCase().includes(term)),
    )
  }, [funcionariosProdutores, produtorSearchTerm])

  // Selecionar cliente do modal
  const handleSelectCliente = (cliente: Cliente) => {
    setClienteId(cliente.id)
    setClienteIdInput(cliente.id.toString())
    setShowClienteModal(false)
    setClienteSearchTerm("")
    setErrors((prev) => ({ ...prev, cliente: "" }))
  }

  // Selecionar produto do modal
  const handleSelectProduto = (produto: Produto) => {
    setProdutoIdInput(produto.id.toString())
    setShowProdutoModal(false)
    setProdutoSearchTerm("")
    // Focus no campo quantidade após selecionar
    setTimeout(() => {
      const qtyInput = document.querySelector(".input-qty") as HTMLInputElement
      if (qtyInput) qtyInput.focus()
    }, 100)
  }

  // Selecionar funcionário do modal
  const handleSelectFuncionario = (funcionario: Funcionario) => {
    setFuncionarioId(funcionario.id)
    setFuncionarioIdInput(funcionario.id.toString())
    setResponsavelVenda(funcionario.nome)
    setShowFuncionarioModal(false)
    setFuncionarioSearchTerm("")
    setErrors((prev) => ({ ...prev, funcionario: "" }))
  }

  // Selecionar produtor do modal
  const handleSelectProdutor = (produtor: Funcionario) => {
    setProdutorId(produtor.id)
    setProdutorIdInput(produtor.id.toString())
    setResponsavelProduto(produtor.nome)
    setShowProdutorModal(false)
    setProdutorSearchTerm("")
    setErrors((prev) => ({ ...prev, produtor: "" }))
  }

  return (
    <div className="venda-form-classic">
      <div className="form-header-classic">
        <h2>{isEditing ? `EDITANDO VENDA #${vendaEmEdicao?.id} - ADELPLAST` : "NOVA VENDA - ADELPLAST"}</h2>
      </div>

      <form onSubmit={handleSubmit} className="form-classic">
        {/* Linha 1: Cliente */}
        <div className="form-row">
          <div className="form-group-inline">
            <label>Cliente ID:</label>
            <div className="input-with-search">
              <input
                ref={clienteIdRef}
                type="text"
                value={clienteIdInput}
                onChange={(e) => handleClienteIdChange(e.target.value)}
                className={`input-id ${errors.cliente ? "error" : ""}`}
                placeholder="Digite o ID"
                disabled={disabled || isSubmitting}
                onKeyPress={(e) => handleKeyPress(e, () => funcionarioIdRef.current?.focus())}
              />
              <button
                type="button"
                className="btn-search"
                onClick={() => setShowClienteModal(true)}
                disabled={disabled || isSubmitting}
                title="Buscar cliente"
                tabIndex={-1}
              >
                🔍
              </button>
            </div>
          </div>

          <div className="form-group-inline cliente-nome">
            <label>Nome:</label>
            <div className="cliente-display">
              {clienteSelecionado ? clienteSelecionado.nome : "Nenhum cliente selecionado"}
            </div>
          </div>

          <div className="form-group-inline">
            <label>Data:</label>
            <input
              type="date"
              defaultValue={
                vendaEmEdicao?.dataVenda && !Number.isNaN(new Date(vendaEmEdicao.dataVenda).getTime())
                  ? new Date(vendaEmEdicao.dataVenda).toISOString().split("T")[0]
                  : new Date().toISOString().split("T")[0]
              }
              className="input-date"
              disabled
            />
          </div>
        </div>

        {/* Linha 2: Forma de Pagamento */}
        <div className="form-row">
          <div className="form-group-inline">
            <label>Forma de Pgto:</label>
            <select
              value={formaPagamento}
              onChange={(e) => setFormaPagamento(e.target.value)}
              className="input-select"
              disabled={disabled || isSubmitting}
              tabIndex={-1}
            >
              <option value="pix">PIX</option>
              <option value="cartao">Cartão</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="cheque">Cheque</option>
              <option value="anotado">Anotado</option>
              {!["pix", "cartao", "dinheiro", "cheque", "anotado"].includes(formaPagamento) && (
                <option value={formaPagamento}>{formaPagamento}</option>
              )}
            </select>
          </div>
        </div>

        {/* Linha 3: Vendedor e Produtor lado a lado */}
        <div className="form-row vendedor-produtor-row">
          <div className="vendedor-section">
            <div className="form-group-inline">
              <label>Vendedor ID:</label>
              <div className="input-with-search">
                <input
                  ref={funcionarioIdRef}
                  type="text"
                  value={funcionarioIdInput}
                  onChange={(e) => handleFuncionarioIdChange(e.target.value)}
                  className={`input-id ${errors.funcionario ? "error" : ""}`}
                  placeholder="Digite o ID"
                  disabled={disabled || isSubmitting}
                  onKeyPress={(e) => handleKeyPress(e, () => produtorIdRef.current?.focus())}
                />
                <button
                  type="button"
                  className="btn-search"
                  onClick={() => setShowFuncionarioModal(true)}
                  disabled={disabled || isSubmitting}
                  title="Buscar vendedor"
                  tabIndex={-1}
                >
                  🔍
                </button>
              </div>
            </div>
            <div className="form-group-inline vendedor-nome">
              <label>Nome:</label>
              <div className="vendedor-display">
                {funcionarioSelecionado?.nome || responsavelVenda || "Nenhum vendedor selecionado"}
              </div>
            </div>
          </div>

          <div className="produtor-section">
            <div className="form-group-inline">
              <label>Produtor ID:</label>
              <div className="input-with-search">
                <input
                  ref={produtorIdRef}
                  type="text"
                  value={produtorIdInput}
                  onChange={(e) => handleProdutorIdChange(e.target.value)}
                  className={`input-id ${errors.produtor ? "error" : ""}`}
                  placeholder="Digite o ID"
                  disabled={disabled || isSubmitting}
                  onKeyPress={(e) => handleKeyPress(e, () => produtoIdRef.current?.focus())}
                />
                <button
                  type="button"
                  className="btn-search"
                  onClick={() => setShowProdutorModal(true)}
                  disabled={disabled || isSubmitting}
                  title="Buscar produtor"
                  tabIndex={-1}
                >
                  🔍
                </button>
              </div>
            </div>
            <div className="form-group-inline produtor-nome">
              <label>Nome:</label>
              <div className="produtor-display">
                {produtorSelecionado?.nome || responsavelProduto || "Nenhum produtor selecionado"}
              </div>
            </div>
          </div>
        </div>

        {/* Linha 4: Adicionar Produto */}
        <div className="form-row add-produto-row">
          <div className="form-group-inline">
            <label>Produto ID:</label>
            <div className="input-with-search">
              <input
                ref={produtoIdRef}
                type="text"
                value={produtoIdInput}
                onChange={(e) => setProdutoIdInput(e.target.value)}
                className={`input-id ${errors.produto ? "error" : ""}`}
                placeholder="ID do produto"
                disabled={disabled || isSubmitting}
                onKeyPress={(e) => handleKeyPress(e, handleAddProdutoById)}
              />
              <button
                type="button"
                className="btn-search"
                onClick={() => setShowProdutoModal(true)}
                disabled={disabled || isSubmitting}
                title="Buscar produto"
                tabIndex={-1}
              >
                🔍
              </button>
            </div>
          </div>

          <div className="form-group-inline">
            <label>Qtd:</label>
            <input
              type="text"
              inputMode="decimal"
              value={quantidadeInput}
              onChange={(e) => setQuantidadeInput(e.target.value)}
              className="input-qty"
              disabled={disabled || isSubmitting}
              onKeyPress={(e) => handleKeyPress(e, handleAddProdutoById)}
            />
          </div>

          <button
            type="button"
            onClick={handleAddProdutoById}
            className="btn-add-produto"
            disabled={disabled || isSubmitting || !produtoIdInput.trim()}
          >
            Adicionar
          </button>

          {errors.produto && <span className="error-inline">{errors.produto}</span>}
        </div>

        {/* Grid de Produtos */}
        <div className="produtos-grid-classic">
          <div className="grid-header">
            <div className="col-id">ID</div>
            <div className="col-produto">Produto</div>
            <div className="col-preco">Preço Unit.</div>
            <div className="col-qty">Qtd</div>
            <div className="col-total">Total</div>
            <div className="col-actions">Ações</div>
          </div>

          <div className="grid-body">
            {items.map((item) => (
              <div key={item.produtoId} className="grid-row">
                <div className="col-id">{item.produto.id}</div>
                <div className="col-produto">{item.produto.nome}</div>
                <div className="col-preco">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.precoUnitario}
                    onChange={(e) => handlePrecoUnitarioChange(item.produtoId, e.target.value)}
                    className={`preco-input ${errors[`preco_${item.produtoId}`] ? "error" : ""}`}
                    disabled={disabled || isSubmitting}
                  />
                  {errors[`preco_${item.produtoId}`] && (
                    <span className="error-preco">{errors[`preco_${item.produtoId}`]}</span>
                  )}
                </div>
                <div className="col-qty">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rascunhosQuantidade[item.produtoId] ?? formatarQuantidadeEditavel(item.quantidade)}
                    onChange={(e) => handleQuantidadeChange(item.produtoId, e.target.value)}
                    onBlur={() => handleQuantidadeBlur(item.produtoId)}
                    className={`qty-input ${errors[`item_${item.produtoId}`] ? "error" : ""}`}
                    disabled={disabled || isSubmitting}
                  />
                  {errors[`item_${item.produtoId}`] && (
                    <span className="error-qty">{errors[`item_${item.produtoId}`]}</span>
                  )}
                </div>
                <div className="col-total">{formatCurrency(item.subtotal)}</div>
                <div className="col-actions">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.produtoId)}
                    className="btn-remove"
                    disabled={disabled || isSubmitting}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}

            {items.length === 0 && <div className="grid-empty">Nenhum produto adicionado</div>}
          </div>
        </div>

        {errors.items && <div className="error-message">{errors.items}</div>}
        {errors.submit && <div className="error-message">{errors.submit}</div>}

        {/* Totais */}
        <div className="totais-section">
          <div className="totais-row">
            <div className="total-group">
              <label>Tot. Material:</label>
              <div className="total-value">{formatCurrency(subtotal)}</div>
            </div>

            <div className="total-group">
              <label>Total Desconto:</label>
              <input
                type="number"
                min="0"
                max={subtotal}
                step="0.01"
                value={desconto}
                onChange={(e) => setDesconto(e.target.value)}
                className="input-total"
                disabled={disabled || isSubmitting}
              />
            </div>

            <div className="total-group">
              <label>Valor do Frete:</label>
              <div className="total-value">{formatCurrency(valorFrete)}</div>
            </div>
          </div>

          <div className="totais-row">
            <div className="total-group">
              <label>Outras Despesas:</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={frete}
                onChange={(e) => setFrete(e.target.value)}
                className="input-total"
                disabled={disabled || isSubmitting}
              />
            </div>

            <div className="total-group">
              <label>Mão de Obra:</label>
              <div className="total-value">R$ 0,00</div>
            </div>

            <div className="total-group total-final">
              <label>Tot Pedido:</label>
              <div className="total-value-final">{formatCurrency(total)}</div>
            </div>
          </div>
        </div>

        {/* Observações */}
        <div className="obs-section">
          <div className="obs-group">
            <label>Obs Pedido:</label>
            <textarea
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="obs-textarea"
              placeholder="Observações sobre o pedido"
              rows={3}
              disabled={disabled || isSubmitting}
            />
          </div>
        </div>

        {/* Botões */}
        <div className="form-actions-classic">
          <button
            type="button"
            onClick={handleCancel}
            className="btn-classic btn-cancel"
            disabled={disabled || isSubmitting}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="btn-classic btn-submit"
            disabled={disabled || isSubmitting || items.length === 0 || !clienteId}
          >
            {isSubmitting
              ? isEditing
                ? "Salvando..."
                : "Finalizando..."
              : isEditing
                ? "Salvar Alterações"
                : "Finalizar Venda"}
          </button>
        </div>
      </form>

      {/* Modal de Sucesso */}
      {showSuccessModal && completedVenda && (
        <VendaSuccessModal
          isOpen={showSuccessModal}
          venda={completedVenda}
          onClose={handleCloseSuccessModal}
          onPrint={() => {}}
          onGeneratePDF={handleGeneratePDF}
        />
      )}

      {/* Recibo para Impressão */}
      {completedVenda && <VendaReceipt venda={completedVenda} />}

      {/* Modal de Seleção de Cliente */}
      {showClienteModal && (
        <div className="modal-overlay" onClick={() => setShowClienteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Selecionar Cliente</h3>
              <button className="modal-close" onClick={() => setShowClienteModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-search">
              <input
                type="text"
                placeholder="Buscar por nome, ID ou email..."
                value={clienteSearchTerm}
                onChange={(e) => setClienteSearchTerm(e.target.value)}
                className="modal-search-input"
                autoFocus
              />
            </div>
            <div className="modal-list">
              {filteredClientes.map((cliente) => (
                <div key={cliente.id} className="modal-item" onClick={() => handleSelectCliente(cliente)}>
                  <div className="modal-item-main">
                    <span className="modal-item-id">#{cliente.id}</span>
                    <span className="modal-item-name">{cliente.nome}</span>
                  </div>
                  {cliente.email && <div className="modal-item-sub">{cliente.email}</div>}
                </div>
              ))}
              {filteredClientes.length === 0 && <div className="modal-empty">Nenhum cliente encontrado</div>}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Produto */}
      {showProdutoModal && (
        <div className="modal-overlay" onClick={() => setShowProdutoModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Selecionar Produto</h3>
              <button className="modal-close" onClick={() => setShowProdutoModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-search">
              <input
                type="text"
                placeholder="Buscar por nome ou ID..."
                value={produtoSearchTerm}
                onChange={(e) => setProdutoSearchTerm(e.target.value)}
                className="modal-search-input"
                autoFocus
              />
            </div>
            <div className="modal-list">
              {filteredProdutos.map((produto) => (
                <div key={produto.id} className="modal-item" onClick={() => handleSelectProduto(produto)}>
                  <div className="modal-item-main">
                    <span className="modal-item-id">#{produto.id}</span>
                    <span className="modal-item-name">{produto.nome}</span>
                    <span className="modal-item-price">{formatCurrency(produto.preco)}</span>
                  </div>
                  <div className="modal-item-sub">
                    Estoque: {formatarQuantidade(produto.estoque)} {produto.unidadeMedida || "UN"}
                    {produto.cor && ` • ${produto.cor}`}
                    {produto.tamanho && ` • ${produto.tamanho}`}
                  </div>
                </div>
              ))}
              {filteredProdutos.length === 0 && <div className="modal-empty">Nenhum produto encontrado</div>}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Funcionário */}
      {showFuncionarioModal && (
        <div className="modal-overlay" onClick={() => setShowFuncionarioModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Selecionar Vendedor</h3>
              <button className="modal-close" onClick={() => setShowFuncionarioModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-search">
              <input
                type="text"
                placeholder="Buscar por nome ou ID..."
                value={funcionarioSearchTerm}
                onChange={(e) => setFuncionarioSearchTerm(e.target.value)}
                className="modal-search-input"
                autoFocus
              />
            </div>
            <div className="modal-list">
              {filteredFuncionarios.map((funcionario) => (
                <div key={funcionario.id} className="modal-item" onClick={() => handleSelectFuncionario(funcionario)}>
                  <div className="modal-item-main">
                    <span className="modal-item-id">#{funcionario.id}</span>
                    <span className="modal-item-name">{funcionario.nome}</span>
                    <span className="modal-item-type">Vendedor</span>
                  </div>
                  <div className="modal-item-sub">{funcionario.ativo ? "Ativo" : "Inativo"}</div>
                </div>
              ))}
              {filteredFuncionarios.length === 0 && <div className="modal-empty">Nenhum vendedor encontrado</div>}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Produtor */}
      {showProdutorModal && (
        <div className="modal-overlay" onClick={() => setShowProdutorModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Selecionar Produtor</h3>
              <button className="modal-close" onClick={() => setShowProdutorModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-search">
              <input
                type="text"
                placeholder="Buscar por nome ou ID..."
                value={produtorSearchTerm}
                onChange={(e) => setProdutorSearchTerm(e.target.value)}
                className="modal-search-input"
                autoFocus
              />
            </div>
            <div className="modal-list">
              {filteredProdutores.map((produtor) => (
                <div key={produtor.id} className="modal-item" onClick={() => handleSelectProdutor(produtor)}>
                  <div className="modal-item-main">
                    <span className="modal-item-id">#{produtor.id}</span>
                    <span className="modal-item-name">{produtor.nome}</span>
                    <span className="modal-item-type">Produtor</span>
                  </div>
                  <div className="modal-item-sub">{produtor.ativo ? "Ativo" : "Inativo"}</div>
                </div>
              ))}
              {filteredProdutores.length === 0 && <div className="modal-empty">Nenhum produtor encontrado</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
