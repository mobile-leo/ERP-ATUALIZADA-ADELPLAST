export interface SyncCounts {
  clientes?: number
  produtos?: number
  funcionarios?: number
  vendas?: number
  vendas_itens?: number
}

export interface SyncStatus {
  estado: string
  mensagem: string
  pendentes: number
  comErro: number
  ultimaSincronizacao: string | null
  ultimoErro: string | null
  conflito: boolean
  contagens: { local: SyncCounts; nuvem: SyncCounts }
}

export interface SyncConfig {
  enabled: boolean
  url: string
  anonKey: string
  email: string
  intervalSec: number
  hasPassword: boolean
}

export interface SyncConfigInput {
  enabled: boolean
  url: string
  anonKey: string
  email: string
  password: string
  intervalSec: number
}

export interface SyncResult {
  ok: boolean
  mensagem?: string
}

export interface SyncApi {
  getStatus: () => Promise<SyncStatus>
  getConfig: () => Promise<SyncConfig>
  saveConfig: (config: SyncConfigInput) => Promise<SyncResult>
  testConnection: (config: SyncConfigInput) => Promise<SyncResult>
  syncNow: () => Promise<SyncResult>
  pushAll: () => Promise<SyncResult>
  restoreFromCloud: () => Promise<SyncResult>
  overwriteCloud: () => Promise<SyncResult>
  onStatus: (callback: (status: SyncStatus) => void) => () => void
}

export function getSyncApi(): SyncApi | null {
  const electronWindow = window as unknown as { electronAPI?: { sync?: SyncApi } }
  return electronWindow.electronAPI?.sync ?? null
}

export type Tom = "ok" | "info" | "aviso" | "erro" | "neutro"

export const ESTADOS: Record<string, { rotulo: string; tom: Tom }> = {
  sincronizado: { rotulo: "Sincronizado", tom: "ok" },
  sincronizando: { rotulo: "Sincronizando", tom: "info" },
  conectando: { rotulo: "Conectando", tom: "info" },
  pendente: { rotulo: "Alterações pendentes", tom: "aviso" },
  offline: { rotulo: "Sem conexão", tom: "aviso" },
  erro: { rotulo: "Erro", tom: "erro" },
  conflito: { rotulo: "Ação necessária", tom: "erro" },
  desativado: { rotulo: "Desativada", tom: "neutro" },
  nao_configurado: { rotulo: "Não configurada", tom: "neutro" },
}

export const INTERVALOS: Array<{ valor: number; rotulo: string }> = [
  { valor: 30, rotulo: "A cada 30 segundos" },
  { valor: 60, rotulo: "A cada 1 minuto" },
  { valor: 120, rotulo: "A cada 2 minutos" },
  { valor: 300, rotulo: "A cada 5 minutos" },
  { valor: 900, rotulo: "A cada 15 minutos" },
]
