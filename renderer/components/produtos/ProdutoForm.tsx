"use client"
import type React from "react"
import { useState, useEffect, useRef } from "react"
import type { Produto } from "../common/types"
import { formatarQuantidadeEditavel, lerQuantidade } from "../common/quantidade"

interface ProdutoFormProps {
  onSubmit: (produto: Omit<Produto, "id"> & { customId?: string }) => void
  onCancel?: () => void
  editingProduto?: Produto | null
  disabled?: boolean
}

// Ícones SVG profissionais
const TagIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
)

const PackageIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)

const DollarSignIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
)

const BarChartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="20" x2="12" y2="10" />
    <line x1="18" y1="20" x2="18" y2="4" />
    <line x1="6" y1="20" x2="6" y2="16" />
  </svg>
)

const ScaleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M16 11V7a4 4 0 0 0-8 0v4" />
    <path d="M5 9h14l-1 8H6l-1-8z" />
  </svg>
)

const PaletteIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="13.5" cy="6.5" r=".5" />
    <circle cx="17.5" cy="10.5" r=".5" />
    <circle cx="8.5" cy="7.5" r=".5" />
    <circle cx="6.5" cy="12.5" r=".5" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
)

const RulerIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21.3 8.7l-9.6-9.6c-.4-.4-1-.4-1.4 0l-9.6 9.6c-.4.4-.4 1 0 1.4l9.6 9.6c.4.4 1 .4 1.4 0l9.6-9.6c.4-.4.4-1 0-1.4z" />
    <path d="M7.5 10.5L9 12l1.5-1.5" />
    <path d="M12 7.5L13.5 9 15 7.5" />
    <path d="M16.5 12L18 13.5l1.5-1.5" />
  </svg>
)

const LayersIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="12,2 2,7 12,12 22,7 12,2" />
    <polyline points="2,17 12,22 22,17" />
    <polyline points="2,12 12,17 22,12" />
  </svg>
)

const SaveIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17,21 17,13 7,13 7,21" />
    <polyline points="7,3 7,8 15,8" />
  </svg>
)

const XIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const LoaderIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    className="animate-spin"
  >
    <path d="M21 12a9 9 0 11-6.219-8.56" />
  </svg>
)

const initialForm = {
  customId: "",
  nome: "",
  preco: "0,00",
  estoque: "1000000",
  unidadeMedida: "KG",
  cor: "",
  tamanho: "",
  espessura: "",
}

const unidadesMedida = [
  { sigla: "UN", nome: "Unidade" },
  { sigla: "KG", nome: "Quilograma" },
  { sigla: "G", nome: "Grama" },
  { sigla: "L", nome: "Litro" },
  { sigla: "ML", nome: "Mililitro" },
  { sigla: "M", nome: "Metro" },
  { sigla: "CM", nome: "Centímetro" },
  { sigla: "M²", nome: "Metro Quadrado" },
  { sigla: "M³", nome: "Metro Cúbico" },
  { sigla: "CX", nome: "Caixa" },
  { sigla: "PC", nome: "Peça" },
  { sigla: "PAR", nome: "Par" },
  { sigla: "DZ", nome: "Dúzia" },
  { sigla: "PCT", nome: "Pacote" },
  { sigla: "FD", nome: "Fardo" },
  { sigla: "SC", nome: "Saco" },
  { sigla: "LT", nome: "Lata" },
  { sigla: "GL", nome: "Galão" },
  { sigla: "TB", nome: "Tubo" },
  { sigla: "RL", nome: "Rolo" },
]

const coresPredefinidas = [
  "Branco",
  "Preto",
  "Vermelho",
  "Azul",
  "Verde",
  "Amarelo",
  "Laranja",
  "Rosa",
  "Roxo",
  "Marrom",
  "Cinza",
  "Bege",
  "Dourado",
  "Prateado",
  "Transparente",
]

const tamanhosPredefinidos = [
  "5x5",
  "10x10",
  "15x15",
  "20x20",
  "25x25",
  "30x30",
  "40x40",
  "50x50",
  "60x60",
  "80x80",
  "100x100",
  "120x120",
  "150x150",
  "200x200",
]

const espessurasPredefinidas = [
  "0.2mm",
  "0.5mm",
  "1mm",
  "1.5mm",
  "2mm",
  "2.5mm",
  "3mm",
  "4mm",
  "5mm",
  "6mm",
  "8mm",
  "10mm",
  "12mm",
  "15mm",
  "20mm",
  "25mm",
  "30mm",
]

export function ProdutoForm({ onSubmit, onCancel, editingProduto, disabled = false }: ProdutoFormProps) {
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const formRef = useRef<HTMLFormElement>(null)
  const firstInputRef = useRef<HTMLInputElement>(null)
  const isUserTypingRef = useRef(false)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Formatação de moeda otimizada
  const formatCurrency = (value: number | string) => {
    const numValue = typeof value === "string" ? Number.parseFloat(value) || 0 : value
    return numValue.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }

  const parseCurrency = (value: string) => {
    return Number.parseFloat(value.replace(/\./g, "").replace(",", ".")) || 0
  }

  const formatPriceInput = (value: string) => {
    const numbers = value.replace(/\D/g, "")
    if (!numbers) return "0,00"

    const cents = Number.parseInt(numbers)
    const reais = cents / 100
    return formatCurrency(reais)
  }

  const resetForm = () => {
    if (isUserTypingRef.current) return

    setForm({ ...initialForm })
    setErrors({})
    setIsSubmitting(false)
    isUserTypingRef.current = false
  }

  useEffect(() => {
    if (disabled) {
      resetForm()
      return
    }

    if (editingProduto) {
      setForm({
        customId: editingProduto.customId || "",
        nome: editingProduto.nome,
        preco: formatCurrency(editingProduto.preco),
        estoque: formatarQuantidadeEditavel(editingProduto.estoque),
        unidadeMedida: editingProduto.unidadeMedida || "KG",
        cor: editingProduto.cor || "",
        tamanho: editingProduto.tamanho || "",
        espessura: editingProduto.espessura || "",
      })
      setErrors({})
      setIsSubmitting(false)
      isUserTypingRef.current = false
    } else if (!isUserTypingRef.current) {
      resetForm()
    }

    const focusTimeout = setTimeout(() => {
      if (!disabled && !isUserTypingRef.current && firstInputRef.current) {
        firstInputRef.current.focus()
      }
    }, 100)

    return () => {
      clearTimeout(focusTimeout)
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [editingProduto, disabled])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (disabled || isSubmitting) return

    isUserTypingRef.current = true

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    typingTimeoutRef.current = setTimeout(() => {
      isUserTypingRef.current = false
    }, 3000)

    const { name, value } = e.target
    let formattedValue = value

    switch (name) {
      case "preco":
        formattedValue = formatPriceInput(value)
        break
      case "estoque":
        formattedValue = value.replace(/[^\d.,]/g, "")
        break
      case "nome":
        formattedValue = value.replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, "")
        break
      case "customId":
        formattedValue = value.replace(/\D/g, "")
        break
      case "cor":
        formattedValue = value.replace(/[^a-zA-ZÀ-ÿ\s]/g, "")
        break
      case "tamanho":
        formattedValue = value.replace(/[^a-zA-Z0-9x\s]/g, "")
        break
      case "espessura":
        // Permitir letras, números, pontos decimais e espaços
        formattedValue = value.replace(/[^a-zA-Z0-9.\s]/g, "")
        break
    }

    setForm((prev) => ({ ...prev, [name]: formattedValue }))

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }))
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (form.customId.trim() && !/^\d+$/.test(form.customId.trim())) {
      newErrors.customId = "ID deve conter apenas números"
    }

    if (!form.nome.trim()) {
      newErrors.nome = "Nome é obrigatório"
    } else if (form.nome.trim().length < 2) {
      newErrors.nome = "Nome deve ter pelo menos 2 caracteres"
    }

    if (!form.preco.trim()) {
      newErrors.preco = "Preço é obrigatório"
    } else {
      const preco = parseCurrency(form.preco)
      if (isNaN(preco) || preco < 0) {
        newErrors.preco = "Preço deve ser um valor válido maior ou igual a zero"
      }
    }

    if (!form.estoque.trim()) {
      newErrors.estoque = "Estoque é obrigatório"
    } else {
      const estoque = lerQuantidade(form.estoque)
      if (estoque === null) {
        newErrors.estoque = "Estoque deve ser um número válido maior ou igual a zero (até 3 casas decimais)"
      }
    }

    // Validações opcionais para novos campos
    if (form.cor.trim() && form.cor.trim().length > 50) {
      newErrors.cor = "Cor deve ter no máximo 50 caracteres"
    }

    if (form.tamanho.trim() && form.tamanho.trim().length > 20) {
      newErrors.tamanho = "Tamanho deve ter no máximo 20 caracteres"
    }

    if (form.espessura.trim() && form.espessura.trim().length > 20) {
      newErrors.espessura = "Espessura deve ter no máximo 20 caracteres"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (disabled || !validateForm() || isSubmitting) return

    setIsSubmitting(true)
    isUserTypingRef.current = false

    try {
      const preco = parseCurrency(form.preco)
      const estoque = lerQuantidade(form.estoque) ?? 0
      const customId = form.customId.trim() || Math.floor(Math.random() * 1000000).toString()
      const unidadeMedida = form.unidadeMedida.trim() || "KG"
      const cor = form.cor.trim() || undefined
      const tamanho = form.tamanho.trim() || undefined
      const espessura = form.espessura.trim() || undefined

      await onSubmit({
        customId,
        nome: form.nome.trim(),
        preco,
        estoque,
        unidadeMedida,
        cor,
        tamanho,
        espessura,
      })
    } catch (error) {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    isUserTypingRef.current = false
    resetForm()
    onCancel?.()
  }

  return (
    <div className="produto-form-container">
      <div className="form-header">
        <div className="form-header-icon">
          <PackageIcon />
        </div>
        <div className="form-header-content">
          <h2 className="form-title">{editingProduto ? "Editar Produto" : "Novo Produto"}</h2>
          <p className="form-subtitle">
            {editingProduto ? "Atualize as informações do produto" : "Preencha os dados para cadastrar um novo produto"}
          </p>
        </div>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} className="produto-form">
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="customId" className="form-label">
              <TagIcon />
              ID do Produto
            </label>
            <input
              ref={firstInputRef}
              type="text"
              id="customId"
              name="customId"
              value={form.customId}
              onChange={handleInputChange}
              className={`form-input ${errors.customId ? "error" : ""}`}
              placeholder="Ex: 12345 (opcional - será gerado automaticamente)"
              disabled={disabled || isSubmitting}
              autoComplete="off"
            />
            {errors.customId && <span className="error-message">{errors.customId}</span>}
            <span className="field-hint">Use apenas números ou deixe vazio para gerar automaticamente</span>
          </div>

          <div className="form-group">
            <label htmlFor="nome" className="form-label">
              <PackageIcon />
              Nome do Produto *
            </label>
            <input
              type="text"
              id="nome"
              name="nome"
              value={form.nome}
              onChange={handleInputChange}
              className={`form-input ${errors.nome ? "error" : ""}`}
              placeholder="Digite o nome do produto"
              maxLength={100}
              disabled={disabled || isSubmitting}
              autoComplete="off"
              required
            />
            {errors.nome && <span className="error-message">{errors.nome}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="preco" className="form-label">
              <DollarSignIcon />
              Preço *
            </label>
            <div className="input-with-prefix">
              <span className="input-prefix">R$</span>
              <input
                type="text"
                id="preco"
                name="preco"
                value={form.preco}
                onChange={handleInputChange}
                className={`form-input with-prefix ${errors.preco ? "error" : ""}`}
                placeholder="0,00"
                disabled={disabled || isSubmitting}
                autoComplete="off"
                required
              />
            </div>
            {errors.preco && <span className="error-message">{errors.preco}</span>}
            <span className="field-hint">Digite apenas números, a formatação é automática</span>
          </div>

          <div className="form-group">
            <label htmlFor="estoque" className="form-label">
              <BarChartIcon />
              Estoque 
            </label>
            <input
              type="text"
              id="estoque"
              name="estoque"
              value={form.estoque}
              onChange={handleInputChange}
              className={`form-input ${errors.estoque ? "error" : ""}`}
              placeholder="Quantidade em estoque"
              disabled={disabled || isSubmitting}
              autoComplete="off"
              required
            />
            {errors.estoque && <span className="error-message">{errors.estoque}</span>}
            <span className="field-hint">Padrão: 100.000.000 unidades</span>
          </div>

          <div className="form-group">
            <label htmlFor="unidadeMedida" className="form-label">
              <ScaleIcon />
              Unidade de Medida
            </label>
            <select
              id="unidadeMedida"
              name="unidadeMedida"
              value={form.unidadeMedida}
              onChange={handleInputChange}
              className={`form-select ${errors.unidadeMedida ? "error" : ""}`}
              disabled={disabled || isSubmitting}
            >
              {unidadesMedida.map((unidade) => (
                <option key={unidade.sigla} value={unidade.sigla}>
                  {unidade.sigla} ({unidade.nome})
                </option>
              ))}
            </select>
            {errors.unidadeMedida && <span className="error-message">{errors.unidadeMedida}</span>}
            <span className="field-hint">Padrão: KG</span>
          </div>

          <div className="form-group">
            <label htmlFor="cor" className="form-label">
              <PaletteIcon />
              Cor
            </label>
            <input
              type="text"
              id="cor"
              name="cor"
              value={form.cor}
              onChange={handleInputChange}
              className={`form-input ${errors.cor ? "error" : ""}`}
              placeholder="Ex: Azul, Vermelho, etc."
              maxLength={50}
              disabled={disabled || isSubmitting}
              autoComplete="off"
              list="cores-predefinidas"
            />
            <datalist id="cores-predefinidas">
              {coresPredefinidas.map((cor) => (
                <option key={cor} value={cor} />
              ))}
            </datalist>
            {errors.cor && <span className="error-message">{errors.cor}</span>}
            <span className="field-hint">Campo opcional - máximo 50 caracteres</span>
          </div>

          <div className="form-group">
            <label htmlFor="tamanho" className="form-label">
              <RulerIcon />
              Tamanho
            </label>
            <input
              type="text"
              id="tamanho"
              name="tamanho"
              value={form.tamanho}
              onChange={handleInputChange}
              className={`form-input ${errors.tamanho ? "error" : ""}`}
              placeholder="Ex: 10x10, 20x30, etc."
              maxLength={20}
              disabled={disabled || isSubmitting}
              autoComplete="off"
              list="tamanhos-predefinidos"
            />
            <datalist id="tamanhos-predefinidas">
              {tamanhosPredefinidos.map((tamanho) => (
                <option key={tamanho} value={tamanho} />
              ))}
            </datalist>
            {errors.tamanho && <span className="error-message">{errors.tamanho}</span>}
            <span className="field-hint">Campo opcional - Ex: 5x5, 10x10, etc.</span>
          </div>

          <div className="form-group">
            <label htmlFor="espessura" className="form-label">
              <LayersIcon />
              Espessura
            </label>
            <input
              type="text"
              id="espessura"
              name="espessura"
              value={form.espessura}
              onChange={handleInputChange}
              className={`form-input ${errors.espessura ? "error" : ""}`}
              placeholder="Ex: 0.2mm, 1mm, 2.5mm, etc."
              maxLength={20}
              disabled={disabled || isSubmitting}
              autoComplete="off"
              list="espessuras-predefinidas"
            />
            <datalist id="espessuras-predefinidas">
              {espessurasPredefinidas.map((espessura) => (
                <option key={espessura} value={espessura} />
              ))}
            </datalist>
            {errors.espessura && <span className="error-message">{errors.espessura}</span>}
            <span className="field-hint">Campo opcional - Ex: 0.2mm, 1mm, 2.5mm, etc.</span>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" onClick={handleCancel} className="btn-cancel" disabled={disabled || isSubmitting}>
            <XIcon />
            Cancelar
          </button>
          <button type="submit" className="btn-submit" disabled={disabled || isSubmitting}>
            {isSubmitting ? (
              <>
                <LoaderIcon />
                {editingProduto ? "Atualizando..." : "Salvando..."}
              </>
            ) : (
              <>
                <SaveIcon />
                {editingProduto ? "Atualizar Produto" : "Salvar Produto"}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
