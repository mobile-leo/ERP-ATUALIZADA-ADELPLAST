"use client"

import { ESTADOS, type SyncCounts, type SyncStatus } from "./syncTypes"

interface SyncStatusCardProps {
  status: SyncStatus | null
  ocupado: boolean
  podeSincronizar: boolean
  onSincronizarAgora: () => void
}

const LINHAS: Array<{ chave: keyof SyncCounts; rotulo: string }> = [
  { chave: "clientes", rotulo: "Clientes" },
  { chave: "produtos", rotulo: "Produtos" },
  { chave: "funcionarios", rotulo: "Funcionários" },
  { chave: "vendas", rotulo: "Vendas" },
  { chave: "vendas_itens", rotulo: "Itens de venda" },
]

function formatarData(iso: string | null) {
  if (!iso) return "Ainda não sincronizou"
  const data = new Date(iso)
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleString("pt-BR")
}

export function SyncStatusCard({ status, ocupado, podeSincronizar, onSincronizarAgora }: SyncStatusCardProps) {
  const info = status ? (ESTADOS[status.estado] ?? { rotulo: status.estado, tom: "neutro" as const }) : null
  const temContagem = status && Object.keys(status.contagens.local).length > 0

  return (
    <section className="sync-card" aria-labelledby="sync-status-titulo">
      <div className="sync-card-header">
        <h2 id="sync-status-titulo">Situação</h2>
        <button
          type="button"
          className="sync-btn sync-btn-primary"
          onClick={onSincronizarAgora}
          disabled={ocupado || !podeSincronizar}
        >
          Sincronizar agora
        </button>
      </div>

      {!status || !info ? (
        <p className="sync-muted">Carregando...</p>
      ) : (
        <>
          <div className="sync-status-line" role="status" aria-live="polite">
            <span className={`sync-badge sync-badge-${info.tom}`}>{info.rotulo}</span>
            <span className="sync-status-message">{status.mensagem}</span>
          </div>

          <dl className="sync-facts">
            <div>
              <dt>Última sincronização</dt>
              <dd>{formatarData(status.ultimaSincronizacao)}</dd>
            </div>
            <div>
              <dt>Alterações aguardando envio</dt>
              <dd>{status.pendentes}</dd>
            </div>
            {status.comErro > 0 && (
              <div>
                <dt>Registros com erro</dt>
                <dd className="sync-text-danger">{status.comErro}</dd>
              </div>
            )}
          </dl>

          {status.ultimoErro && <p className="sync-error-box">{status.ultimoErro}</p>}

          {temContagem && (
            <table className="sync-table">
              <caption className="sr-only">Quantidade de registros neste computador e na nuvem</caption>
              <thead>
                <tr>
                  <th scope="col">Registros</th>
                  <th scope="col">Neste computador</th>
                  <th scope="col">Na nuvem</th>
                </tr>
              </thead>
              <tbody>
                {LINHAS.map(({ chave, rotulo }) => {
                  const local = status.contagens.local[chave] ?? 0
                  const nuvem = status.contagens.nuvem[chave]
                  const diferente = nuvem !== undefined && nuvem !== local
                  return (
                    <tr key={chave} className={diferente ? "sync-row-diff" : undefined}>
                      <th scope="row">{rotulo}</th>
                      <td>{local}</td>
                      <td>{nuvem ?? "—"}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  )
}
