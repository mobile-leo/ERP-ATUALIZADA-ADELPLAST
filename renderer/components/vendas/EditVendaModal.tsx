"use client"
import type React from "react"
import { useEffect, useMemo, useState } from "react"
import type { Cliente, Funcionario, Produto, Venda } from "../common/types"
import "./EditVendaModal.css"

export interface VendaEditPayload {
  clienteId: number
  items: { produtoId: number; quantidade: number; preco: number }[]
  total: number
  desconto: number
  frete: number
  formaPagamento?: string
  observacoes?: string
  responsavelVenda?: string
  responsavelProduto?: string
}

interface EditVendaModalProps {
  venda: Venda
  clientes: Cliente[]
  produtos: Produto[]
  onSave: (id: number, payload: VendaEditPayload) => Promise<unknown>
  onClose: () => void
}

interface ItemEditavel {
  produtoId: number
  produtoNome: string
  quantidade: string
  preco: string
}

const FORMAS_PAGAMENTO = [
  { value: "pix", label: "PIX" },
  { value: "cartao", label: "Cartão" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cheque", label: "Cheque" },
  { value: "anotado", label: "Anotado" },
]

const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

const toNumber = (value: string) => Number.parseFloat(value.replace(",", ".")) || 0

export function EditVendaModal({ venda, clientes, produtos, onSave, onClose }: EditVendaModalProps) {
  const [clienteId, setClienteId] = useState<number>(venda.clienteId || 0)
  const [itens, setItens] = useState<ItemEditavel[]>(() =>
    (venda.itens || []).map((item) => ({
      produtoId: item.produtoId,
      produtoNome: item.produtoNome || "Produto",
      quantidade: String(item.quantidade),
      preco: String(item.precoUnitario),
    })),
  )
  const [desconto, setDesconto] = useState(String(venda.desconto || 0))
  const [frete, setFrete] = useState(String(venda.frete || 0))
  const [formaPagamento, setFormaPagamento] = useState(venda.formaPagamento || "")
  const [observacoes, setObservacoes] = useState(venda.observacoes || "")
  const [responsavelVenda, setResponsavelVenda] = useState(venda.responsavelVenda || "")
  const [responsavelProduto, setResponsavelProduto] = useState(venda.responsavelProduto || "")
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])

  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState("")
  const [quantidadeNova, setQuantidadeNova] = useState("1")

  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const carregar = async () => {
      try {
        // @ts-ignore
        const dados = await window.electronAPI?.funcionarios?.getAll()
        if (Array.isArray(dados)) setFuncionarios(dados)
      } catch (error) {
        console.error("Erro ao carregar funcionários:", error)
      }
    }
    carregar()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !salvando) onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [onClose, salvando])

  // Quantidade que a venda já reserva de cada produto no estoque
  const quantidadeOriginal = useMemo(() => {
    const mapa = new Map<number, number>()
    for (const item of venda.itens || []) {
      mapa.set(item.produtoId, (mapa.get(item.produtoId) || 0) + item.quantidade)
    }
    return mapa
  }, [venda.itens])

  const estoqueDisponivel = (produtoId: number) => {
    const produto = produtos.find((p) => p.id === produtoId)
    return (produto?.estoque || 0) + (quantidadeOriginal.get(produtoId) || 0)
  }

  const produtosParaAdicionar = useMemo(() => {
    const termo = buscaProduto.trim().toLowerCase()
    return produtos
      .filter((p) => (p.estoque || 0) + (quantidadeOriginal.get(p.id) || 0) > 0)
      .filter(
        (p) =>
          !termo ||
          p.nome.toLowerCase().includes(termo) ||
          String(p.id).includes(termo) ||
          (p.customId && p.customId.toLowerCase().includes(termo)),
      )
  }, [produtos, buscaProduto, quantidadeOriginal])

  const subtotal = itens.reduce((acc, item) => acc + toNumber(item.quantidade) * toNumber(item.preco), 0)
  const valorDesconto = Math.min(Math.max(0, toNumber(desconto)), subtotal)
  const valorFrete = Math.max(0, toNumber(frete))
  const total = Math.max(0, subtotal - valorDesconto + valorFrete)

  const vendedores = funcionarios.filter((f) => f.tipo === "vendedor" && f.ativo)
  const produtores = funcionarios.filter((f) => f.tipo === "producao" && f.ativo)

  const opcoesResponsavel = (lista: Funcionario[], atual: string) => {
    const nomes = lista.map((f) => f.nome)
    return atual && !nomes.includes(atual) ? [atual, ...nomes] : nomes
  }

  const atualizarItem = (produtoId: number, campo: "quantidade" | "preco", valor: string) => {
    setItens((prev) => prev.map((item) => (item.produtoId === produtoId ? { ...item, [campo]: valor } : item)))
    setErro(null)
  }

  const removerItem = (produtoId: number) => {
    setItens((prev) => prev.filter((item) => item.produtoId !== produtoId))
    setErro(null)
  }

  const adicionarProduto = () => {
    const produto = produtos.find((p) => p.id === Number(produtoSelecionadoId))
    if (!produto) {
      setErro("Selecione um produto para adicionar")
      return
    }

    const quantidade = Number.parseInt(quantidadeNova) || 0
    if (quantidade <= 0) {
      setErro("Informe uma quantidade maior que zero")
      return
    }

    const existente = itens.find((item) => item.produtoId === produto.id)
    const quantidadeFinal = (existente ? Number.parseInt(existente.quantidade) || 0 : 0) + quantidade
    const disponivel = estoqueDisponivel(produto.id)
    if (quantidadeFinal > disponivel) {
      setErro(`Estoque insuficiente para ${produto.nome}. Disponível: ${disponivel}`)
      return
    }

    if (existente) {
      atualizarItem(produto.id, "quantidade", String(quantidadeFinal))
    } else {
      setItens((prev) => [
        ...prev,
        {
          produtoId: produto.id,
          produtoNome: produto.nome,
          quantidade: String(quantidade),
          preco: String(produto.preco),
        },
      ])
    }

    setProdutoSelecionadoId("")
    setBuscaProduto("")
    setQuantidadeNova("1")
    setErro(null)
  }

  const validar = (): string | null => {
    if (!clienteId) return "Selecione um cliente"
    if (itens.length === 0) return "A venda precisa ter pelo menos um produto"

    for (const item of itens) {
      const quantidade = Number.parseInt(item.quantidade) || 0
      const preco = toNumber(item.preco)
      if (quantidade <= 0) return `Informe uma quantidade válida para ${item.produtoNome}`
      if (preco <= 0) return `Informe um preço válido para ${item.produtoNome}`
      const disponivel = estoqueDisponivel(item.produtoId)
      if (quantidade > disponivel) {
        return `Estoque insuficiente para ${item.produtoNome}. Disponível: ${disponivel}`
      }
    }

    if (total <= 0) return "O total da venda deve ser maior que zero"
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (salvando) return

    const mensagem = validar()
    if (mensagem) {
      setErro(mensagem)
      return
    }

    setSalvando(true)
    setErro(null)

    try {
      await onSave(venda.id, {
        clienteId,
        items: itens.map((item) => ({
          produtoId: item.produtoId,
          quantidade: Number.parseInt(item.quantidade),
          preco: toNumber(item.preco),
        })),
        total,
        desconto: valorDesconto,
        frete: valorFrete,
        formaPagamento: formaPagamento || undefined,
        observacoes: observacoes.trim() || undefined,
        responsavelVenda: responsavelVenda.trim() || undefined,
        responsavelProduto: responsavelProduto.trim() || undefined,
      })
      onClose()
    } catch (error: any) {
      setErro(error?.message || "Erro ao salvar a venda")
      setSalvando(false)
    }
  }

  return (
    <div className="evm-overlay" onMouseDown={(e) => e.target === e.currentTarget && !salvando && onClose()}>
      <div className="evm-dialog" role="dialog" aria-modal="true" aria-labelledby="evm-title">
        <header className="evm-header">
          <div>
            <h3 id="evm-title">Editar Venda #{venda.id}</h3>
            <p>As alterações nos itens ajustam o estoque automaticamente.</p>
          </div>
          <button type="button" className="evm-close" onClick={onClose} disabled={salvando} aria-label="Fechar">
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit} className="evm-form">
          <div className="evm-body">
            <section className="evm-section">
              <label className="evm-field">
                <span>Cliente</span>
                <select value={clienteId || ""} onChange={(e) => setClienteId(Number(e.target.value))}>
                  <option value="">Selecione o cliente</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            <section className="evm-section">
              <h4>Produtos da venda</h4>

              {itens.length === 0 ? (
                <p className="evm-empty">Nenhum produto na venda. Adicione pelo menos um abaixo.</p>
              ) : (
                <div className="evm-table-wrap">
                  <table className="evm-table">
                    <thead>
                      <tr>
                        <th>Produto</th>
                        <th>Qtd.</th>
                        <th>Preço unit.</th>
                        <th>Subtotal</th>
                        <th aria-label="Ações" />
                      </tr>
                    </thead>
                    <tbody>
                      {itens.map((item) => (
                        <tr key={item.produtoId}>
                          <td className="evm-product-name">
                            {item.produtoNome}
                            <small>Disponível: {estoqueDisponivel(item.produtoId)}</small>
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              step={1}
                              value={item.quantidade}
                              onChange={(e) => atualizarItem(item.produtoId, "quantidade", e.target.value)}
                              aria-label={`Quantidade de ${item.produtoNome}`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.preco}
                              onChange={(e) => atualizarItem(item.produtoId, "preco", e.target.value)}
                              aria-label={`Preço unitário de ${item.produtoNome}`}
                            />
                          </td>
                          <td className="evm-subtotal">
                            {formatCurrency(toNumber(item.quantidade) * toNumber(item.preco))}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="evm-remove"
                              onClick={() => removerItem(item.produtoId)}
                              title="Remover item"
                              aria-label={`Remover ${item.produtoNome}`}
                            >
                              Remover
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="evm-add">
                <input
                  type="text"
                  placeholder="Buscar produto por nome ou código"
                  value={buscaProduto}
                  onChange={(e) => setBuscaProduto(e.target.value)}
                  aria-label="Buscar produto"
                />
                <select
                  value={produtoSelecionadoId}
                  onChange={(e) => setProdutoSelecionadoId(e.target.value)}
                  aria-label="Produto a adicionar"
                >
                  <option value="">
                    {produtosParaAdicionar.length === 0 ? "Nenhum produto encontrado" : "Selecione o produto"}
                  </option>
                  {produtosParaAdicionar.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.customId ? `${p.customId} - ` : ""}
                      {p.nome} ({formatCurrency(p.preco)}) - Disp.: {estoqueDisponivel(p.id)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={quantidadeNova}
                  onChange={(e) => setQuantidadeNova(e.target.value)}
                  className="evm-add-qty"
                  aria-label="Quantidade a adicionar"
                />
                <button type="button" className="evm-btn evm-btn-secondary" onClick={adicionarProduto}>
                  Adicionar
                </button>
              </div>
            </section>

            <section className="evm-section evm-grid">
              <label className="evm-field">
                <span>Forma de pagamento</span>
                <select value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)}>
                  <option value="">Não informado</option>
                  {FORMAS_PAGAMENTO.map((forma) => (
                    <option key={forma.value} value={forma.value}>
                      {forma.label}
                    </option>
                  ))}
                  {formaPagamento && !FORMAS_PAGAMENTO.some((f) => f.value === formaPagamento) && (
                    <option value={formaPagamento}>{formaPagamento}</option>
                  )}
                </select>
              </label>

              <label className="evm-field">
                <span>Desconto (R$)</span>
                <input type="number" min={0} step="0.01" value={desconto} onChange={(e) => setDesconto(e.target.value)} />
              </label>

              <label className="evm-field">
                <span>Frete (R$)</span>
                <input type="number" min={0} step="0.01" value={frete} onChange={(e) => setFrete(e.target.value)} />
              </label>

              <label className="evm-field">
                <span>Responsável pela venda</span>
                <select value={responsavelVenda} onChange={(e) => setResponsavelVenda(e.target.value)}>
                  <option value="">Não informado</option>
                  {opcoesResponsavel(vendedores, venda.responsavelVenda || "").map((nome) => (
                    <option key={nome} value={nome}>
                      {nome}
                    </option>
                  ))}
                </select>
              </label>

              <label className="evm-field">
                <span>Responsável pelo produto</span>
                <select value={responsavelProduto} onChange={(e) => setResponsavelProduto(e.target.value)}>
                  <option value="">Não informado</option>
                  {opcoesResponsavel(produtores, venda.responsavelProduto || "").map((nome) => (
                    <option key={nome} value={nome}>
                      {nome}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            <section className="evm-section">
              <label className="evm-field">
                <span>Observações</span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </label>
            </section>
          </div>

          <footer className="evm-footer">
            <div className="evm-totals">
              <span>Subtotal: {formatCurrency(subtotal)}</span>
              {valorDesconto > 0 && <span>Desconto: - {formatCurrency(valorDesconto)}</span>}
              {valorFrete > 0 && <span>Frete: + {formatCurrency(valorFrete)}</span>}
              <strong>Total: {formatCurrency(total)}</strong>
            </div>

            {erro && (
              <p className="evm-error" role="alert">
                {erro}
              </p>
            )}

            <div className="evm-actions">
              <button type="button" className="evm-btn evm-btn-ghost" onClick={onClose} disabled={salvando}>
                Cancelar
              </button>
              <button type="submit" className="evm-btn evm-btn-primary" disabled={salvando}>
                {salvando ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  )
}
