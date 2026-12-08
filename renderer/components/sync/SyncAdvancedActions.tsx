"use client"

interface SyncAdvancedActionsProps {
  ocupado: boolean
  habilitado: boolean
  conflito: boolean
  onReenviarTudo: () => void
  onRestaurar: () => void
  onSubstituirNuvem: () => void
}

export function SyncAdvancedActions({
  ocupado,
  habilitado,
  conflito,
  onReenviarTudo,
  onRestaurar,
  onSubstituirNuvem,
}: SyncAdvancedActionsProps) {
  return (
    <section className="sync-card" aria-labelledby="sync-avancado-titulo">
      <div className="sync-card-header">
        <h2 id="sync-avancado-titulo">Recuperação de dados</h2>
      </div>

      <ul className="sync-action-list">
        <li>
          <div>
            <strong>Restaurar da nuvem</strong>
            <p>
              Troca os dados deste computador pelos da nuvem. Use se o sistema abriu vazio ou com dados errados. Uma
              cópia do banco atual é guardada antes.
            </p>
          </div>
          <button
            type="button"
            className="sync-btn sync-btn-danger"
            onClick={onRestaurar}
            disabled={ocupado || !habilitado}
          >
            Restaurar da nuvem
          </button>
        </li>

        <li>
          <div>
            <strong>Enviar deste computador para a nuvem</strong>
            <p>
              Apaga a cópia da nuvem e a substitui pelos dados deste computador. Só use se tiver certeza de que os
              dados daqui estão corretos e completos.
            </p>
          </div>
          <button
            type="button"
            className="sync-btn sync-btn-danger"
            onClick={onSubstituirNuvem}
            disabled={ocupado || !habilitado}
          >
            Substituir a nuvem
          </button>
        </li>

        <li>
          <div>
            <strong>Reenviar tudo</strong>
            <p>Reenfileira todos os registros deste computador e envia novamente, sem apagar nada na nuvem.</p>
          </div>
          <button
            type="button"
            className="sync-btn sync-btn-secondary"
            onClick={onReenviarTudo}
            disabled={ocupado || !habilitado || conflito}
          >
            Reenviar tudo
          </button>
        </li>
      </ul>
    </section>
  )
}
