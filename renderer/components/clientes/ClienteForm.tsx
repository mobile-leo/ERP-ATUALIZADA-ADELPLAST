"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import type { Cliente } from "../common/types"
import { EmailAutocomplete } from "./EmailAutocomplete"

interface ClienteFormProps {
  onSubmit: (cliente: Omit<Cliente, "id" | "dataCadastro">) => void
  onCancel?: () => void
  editingCliente?: Cliente | null
  disabled?: boolean
}

const initialForm = {
  nome: "",
  telefone: "",
  email: "",
  cnpj: "",
  endereco: "",
}

// Ícones SVG otimizados
const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

const PhoneIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
)

const MailIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
)

const BuildingIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
    <path d="M6 12h4v4H6z" />
    <path d="M14 12h4v4h-4z" />
  </svg>
)

const SaveIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17,21 17,13 7,13 7,21" />
    <polyline points="7,3 7,8 15,8" />
  </svg>
)

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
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

const MapPinIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)

// Funções de formatação otimizadas
const formatCNPJ = (value: string): string => {
  const numbers = value.replace(/\D/g, "")
  return numbers
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2")
    .slice(0, 18)
}

const formatPhone = (value: string): string => {
  const numbers = value.replace(/\D/g, "")
  return numbers
    .replace(/(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2")
    .slice(0, 15)
}

export function ClienteForm({ onSubmit, onCancel, editingCliente, disabled = false }: ClienteFormProps) {
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const formRef = useRef<HTMLFormElement>(null)
  const firstInputRef = useRef<HTMLInputElement>(null)
  const isUserTypingRef = useRef(false)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Reset otimizado
  const resetForm = () => {
    if (isUserTypingRef.current) return
    setForm({ ...initialForm })
    setErrors({})
    setIsSubmitting(false)
    isUserTypingRef.current = false
  }

  // Efeito principal otimizado
  useEffect(() => {
    if (disabled) {
      resetForm()
      return
    }

    if (editingCliente) {
      setForm({
        nome: editingCliente.nome ?? "",
        telefone: editingCliente.telefone ?? "",
        email: editingCliente.email ?? "",
        cnpj: editingCliente.cnpj ?? "",
        endereco: editingCliente.endereco ?? "",
      })
      setErrors({})
      setIsSubmitting(false)
      isUserTypingRef.current = false
    } else if (!isUserTypingRef.current) {
      resetForm()
    }

    // Auto-focus otimizado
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
  }, [editingCliente, disabled])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled || isSubmitting) return

    isUserTypingRef.current = true

    // Limpar timeout anterior
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Reset do typing após 5 segundos
    typingTimeoutRef.current = setTimeout(() => {
      isUserTypingRef.current = false
    }, 5000)

    const { name, value } = e.target
    let formattedValue = value

    // Formatação por campo
    switch (name) {
      case "cnpj":
        formattedValue = formatCNPJ(value)
        break
      case "telefone":
        formattedValue = formatPhone(value)
        break
      case "nome":
        formattedValue = value.replace(/[^a-zA-ZÀ-ÿ\s]/g, "")
        break
    }

    setForm((prev) => ({ ...prev, [name]: formattedValue }))

    // Limpar erro do campo
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }))
    }
  }

  const handleEmailChange = (value: string) => {
    if (disabled || isSubmitting) return

    isUserTypingRef.current = true

    // Limpar timeout anterior
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Reset do typing após 5 segundos
    typingTimeoutRef.current = setTimeout(() => {
      isUserTypingRef.current = false
    }, 5000)

    setForm((prev) => ({ ...prev, email: value }))

    // Limpar erro do campo
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: "" }))
    }
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!form.nome.trim()) {
      newErrors.nome = "Nome é obrigatório"
    }

    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) {
      newErrors.email = "Email inválido"
    }

    if (form.cnpj && !/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(form.cnpj)) {
      newErrors.cnpj = "CNPJ inválido"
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
      await onSubmit({
        nome: form.nome.trim(),
        telefone: form.telefone,
        email: form.email.toLowerCase().trim(),
        cnpj: form.cnpj,
        endereco: form.endereco.trim(),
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

  if (disabled) {
    return (
      <div className="cliente-form-container">
        <div className="form-header">
          <div className="form-header-icon">
            <LoaderIcon />
          </div>
          <h3 className="form-title">Processando...</h3>
          <p className="form-subtitle">Aguarde um momento</p>
        </div>
        <div style={{ textAlign: "center", padding: "40px" }}>
          <div className="loading-spinner" style={{ width: "32px", height: "32px", margin: "0 auto" }}></div>
        </div>
      </div>
    )
  }

  return (
    <div className="cliente-form-container">
      <div className="form-header">
        <div className="form-header-icon">{editingCliente ? <SaveIcon /> : <PlusIcon />}</div>
        <h3 className="form-title">{editingCliente ? "Editar Cliente" : "Novo Cliente"}</h3>
        <p className="form-subtitle">
          {editingCliente ? "Atualize as informações do cliente" : "Preencha os dados para cadastrar um novo cliente"}
        </p>
      </div>

      <form ref={formRef} className="cliente-form-modern" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">
              <span className="label-text">Nome Completo *</span>
              <span className="label-icon">
                <UserIcon />
              </span>
            </label>
            <input
              ref={firstInputRef}
              name="nome"
              type="text"
              placeholder="Digite o nome completo"
              value={form.nome}
              onChange={handleInputChange}
              className={`form-input ${errors.nome ? "error" : ""}`}
              maxLength={100}
              disabled={disabled || isSubmitting}
              autoComplete="off"
            />
            {errors.nome && <span className="error-message">{errors.nome}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              <span className="label-text">Telefone</span>
              <span className="label-icon">
                <PhoneIcon />
              </span>
            </label>
            <input
              name="telefone"
              type="tel"
              placeholder="(11) 99999-9999 (opcional)"
              value={form.telefone}
              onChange={handleInputChange}
              className={`form-input ${errors.telefone ? "error" : ""}`}
              disabled={disabled || isSubmitting}
              autoComplete="off"
            />
            {errors.telefone && <span className="error-message">{errors.telefone}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              <span className="label-text">Email</span>
              <span className="label-icon">
                <MailIcon />
              </span>
            </label>
            <EmailAutocomplete
              value={form.email}
              onChange={handleEmailChange}
              placeholder="cliente@exemplo.com (opcional)"
              className={`form-input ${errors.email ? "error" : ""}`}
              disabled={disabled || isSubmitting}
            />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              <span className="label-text">CNPJ</span>
              <span className="label-icon">
                <BuildingIcon />
              </span>
            </label>
            <input
              name="cnpj"
              type="text"
              placeholder="00.000.000/0000-00 (opcional)"
              value={form.cnpj}
              onChange={handleInputChange}
              className={`form-input ${errors.cnpj ? "error" : ""}`}
              disabled={disabled || isSubmitting}
              autoComplete="off"
            />
            {errors.cnpj && <span className="error-message">{errors.cnpj}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              <span className="label-text">Endereço</span>
              <span className="label-icon">
                <MapPinIcon />
              </span>
            </label>
            <input
              name="endereco"
              type="text"
              placeholder="Rua, número, bairro, cidade (opcional)"
              value={form.endereco}
              onChange={handleInputChange}
              className={`form-input ${errors.endereco ? "error" : ""}`}
              maxLength={200}
              disabled={disabled || isSubmitting}
              autoComplete="off"
            />
            {errors.endereco && <span className="error-message">{errors.endereco}</span>}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={disabled || isSubmitting}>
            {isSubmitting ? (
              <>
                <LoaderIcon />
                {editingCliente ? "Salvando..." : "Cadastrando..."}
              </>
            ) : (
              <>
                {editingCliente ? <SaveIcon /> : <PlusIcon />}
                {editingCliente ? "Salvar Alterações" : "Cadastrar Cliente"}
              </>
            )}
          </button>

          {editingCliente && (
            <button type="button" className="btn-secondary" onClick={handleCancel} disabled={disabled || isSubmitting}>
              <XIcon />
              Cancelar
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
