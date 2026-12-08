"use client"

import { useCallback, useEffect, useState } from "react"
import { useToast } from "../common/ToastContext"
import { SyncStatusCard } from "./SyncStatusCard"
import { SyncConfigForm } from "./SyncConfigForm"
import { SyncAdvancedActions } from "./SyncAdvancedActions"
import { getSyncApi, type SyncConfig, type SyncConfigInput, type SyncResult, type SyncStatus } from "./syncTypes"
import "./Sync.css"

const ATUALIZACAO_DE_STATUS_MS = 15000

export function Sync() {
  const [api] = useState(getSyncApi)
  const { showToast } = useToast()
  const [status, setStatus] = useState<SyncStatus | null>(null)
  const [config, setConfig] = useState<SyncConfig | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!api) return

    let ativo = true
    const atualizarStatus = () => api.getStatus().then((s) => ativo && setStatus(s))

    atualizarStatus()
    api.getConfig().then((c) => ativo && setConfig(c))
    const cancelarAssinatura = api.onStatus((s) => setStatus(s))
    const intervalo = setInterval(atualizarStatus, ATUALIZACAO_DE_STATUS_MS)

    return () => {
      ativo = false
      cancelarAssinatura()
      clearInterval(intervalo)
    }
  }, [api])

  const executar = useCallback(
    async (acao: () => Promise<SyncResult>, mensagemDeSucesso: string) => {
      setOcupado(true)
      try {
        const resultado = await acao()
        if (resultado.ok) {
          showToast("Nuvem", resultado.mensagem || mensagemDeSucesso, "success")
        } else {
          showToast("Nuvem", resultado.mensagem || "Não foi possível concluir a operação.", "error")
        }
        return resultado
      } catch (error) {
        showToast("Nuvem", error instanceof Error ? error.message : "Erro inesperado.", "error")
        return { ok: false } as SyncResult
      } finally {
        setOcupado(false)
      }
    },
    [showToast],
  )

  if (!api) {
    return (
      <div className="sync-page">
        <header className="sync-header">
          <h1>Nuvem</h1>
          <p>A sincronização com a nuvem só está disponível no aplicativo instalado no computador.</p>
        </header>
      </div>
    )
  }

  const habilitado = Boolean(status && status.estado !== "desativado" && status.estado !== "nao_configurado")

  const salvar = async (novaConfig: SyncConfigInput) => {
    const resultado = await executar(() => api.saveConfig(novaConfig), "Configuração salva.")
    if (resultado.ok) {
      setConfig(await api.getConfig())
      setStatus(await api.getStatus())
    }
  }

  return (
    <div className="sync-page">
      <header className="sync-header">
        <h1>Nuvem</h1>
        <p>
          Uma cópia dos seus dados é enviada automaticamente para o Supabase. Se este computador perder os dados, eles
          podem ser restaurados da nuvem.
        </p>
      </header>

      {status?.conflito && (
        <div className="sync-alert" role="alert">
          <div>
            <strong>Os dados deste computador são diferentes dos que estão na nuvem.</strong>
            <p>
              A sincronização está pausada para não sobrescrever nada. Escolha abaixo, em &quot;Recuperação de
              dados&quot;, se quer restaurar da nuvem ou enviar os dados deste computador.
            </p>
          </div>
        </div>
      )}

      <SyncStatusCard
        status={status}
        ocupado={ocupado}
        podeSincronizar={habilitado && !status?.conflito}
        onSincronizarAgora={() => executar(() => api.syncNow(), "Sincronização concluída.")}
      />

      <SyncConfigForm
        config={config}
        ocupado={ocupado}
        onTestar={(dados) => executar(() => api.testConnection(dados), "Conexão estabelecida.")}
        onSalvar={salvar}
      />

      <SyncAdvancedActions
        ocupado={ocupado}
        habilitado={habilitado}
        conflito={Boolean(status?.conflito)}
        onReenviarTudo={() => executar(() => api.pushAll(), "Todos os registros foram reenviados.")}
        onRestaurar={() => executar(() => api.restoreFromCloud(), "Dados restaurados da nuvem.")}
        onSubstituirNuvem={() => executar(() => api.overwriteCloud(), "Nuvem atualizada com os dados deste computador.")}
      />
    </div>
  )
}
