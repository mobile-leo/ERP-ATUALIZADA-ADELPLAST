"use client"

import { useEffect, useState } from "react"
import { INTERVALOS, type SyncConfig, type SyncConfigInput } from "./syncTypes"

interface SyncConfigFormProps {
  config: SyncConfig | null
  ocupado: boolean
  onTestar: (config: SyncConfigInput) => void
  onSalvar: (config: SyncConfigInput) => void
}

const VAZIO: SyncConfigInput = {
  enabled: true,
  url: "",
  anonKey: "",
  email: "",
  password: "",
  intervalSec: 60,
}

export function SyncConfigForm({ config, ocupado, onTestar, onSalvar }: SyncConfigFormProps) {
  const [form, setForm] = useState<SyncConfigInput>(VAZIO)

  useEffect(() => {
    if (!config) return
    setForm({
      enabled: config.url ? config.enabled : true,
      url: config.url,
      anonKey: config.anonKey,
      email: config.email,
      password: "",
      intervalSec: config.intervalSec,
    })
  }, [config])

  const atualizar = <K extends keyof SyncConfigInput>(campo: K, valor: SyncConfigInput[K]) =>
    setForm((atual) => ({ ...atual, [campo]: valor }))

  const preenchido = form.url.trim() && form.anonKey.trim() && form.email.trim() && (form.password || config?.hasPassword)

  return (
    <section className="sync-card" aria-labelledby="sync-config-titulo">
      <div className="sync-card-header">
        <h2 id="sync-config-titulo">Conexão com o Supabase</h2>
      </div>

      <p className="sync-muted">
        No painel do Supabase, abra Project Settings &gt; API para copiar a URL do projeto e a chave anon (pública).
        O e-mail e a senha são do usuário criado em Authentication &gt; Users. Antes de usar, execute o arquivo
        SUPABASESQLS/00_INSTALAR_TUDO.sql no SQL Editor.
      </p>

      <form
        className="sync-form"
        onSubmit={(evento) => {
          evento.preventDefault()
          onSalvar(form)
        }}
      >
        <label className="sync-check">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => atualizar("enabled", e.target.checked)}
          />
          <span>Ativar sincronização automática</span>
        </label>

        <div className="sync-field">
          <label htmlFor="sync-url">URL do projeto</label>
          <input
            id="sync-url"
            type="url"
            inputMode="url"
            placeholder="https://xxxxxxxx.supabase.co"
            value={form.url}
            onChange={(e) => atualizar("url", e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div className="sync-field">
          <label htmlFor="sync-anon">Chave anon (pública)</label>
          <input
            id="sync-anon"
            type="text"
            placeholder="eyJhbGciOi... ou sb_publishable_..."
            value={form.anonKey}
            onChange={(e) => atualizar("anonKey", e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          <small>Nunca use a chave service_role neste campo.</small>
        </div>

        <div className="sync-field-row">
          <div className="sync-field">
            <label htmlFor="sync-email">E-mail do usuário</label>
            <input
              id="sync-email"
              type="email"
              value={form.email}
              onChange={(e) => atualizar("email", e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="sync-field">
            <label htmlFor="sync-senha">Senha</label>
            <input
              id="sync-senha"
              type="password"
              placeholder={config?.hasPassword ? "Senha salva (deixe em branco para manter)" : ""}
              value={form.password}
              onChange={(e) => atualizar("password", e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </div>

        <div className="sync-field sync-field-narrow">
          <label htmlFor="sync-intervalo">Frequência de envio</label>
          <select
            id="sync-intervalo"
            value={form.intervalSec}
            onChange={(e) => atualizar("intervalSec", Number(e.target.value))}
          >
            {INTERVALOS.map((item) => (
              <option key={item.valor} value={item.valor}>
                {item.rotulo}
              </option>
            ))}
          </select>
        </div>

        <div className="sync-actions">
          <button
            type="button"
            className="sync-btn sync-btn-secondary"
            onClick={() => onTestar(form)}
            disabled={ocupado || !preenchido}
          >
            Testar conexão
          </button>
          <button type="submit" className="sync-btn sync-btn-primary" disabled={ocupado || !preenchido}>
            Salvar e iniciar
          </button>
        </div>
      </form>
    </section>
  )
}
