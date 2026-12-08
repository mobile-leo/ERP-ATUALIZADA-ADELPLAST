// Tabelas sincronizadas com o Supabase, na ordem de dependência (pais antes dos filhos).
const TABELAS_SINCRONIZADAS = ["clientes", "produtos", "funcionarios", "vendas", "vendas_itens"]

const UPSERT_NA_FILA = (operacao) => `ON CONFLICT(tabela, registro_id) DO UPDATE SET
      operacao = '${operacao}', rev = rev + 1, tentativas = 0, ultimo_erro = NULL, atualizado_em = CURRENT_TIMESTAMP`

// Cria a fila (outbox) e os gatilhos que registram toda alteração feita nas tabelas.
// Os models não precisam ser alterados: qualquer INSERT/UPDATE/DELETE cai na fila automaticamente.
async function garantirEsquemaDeSincronizacao(database) {
  await database.run(`CREATE TABLE IF NOT EXISTS sync_state (
    chave TEXT PRIMARY KEY,
    valor TEXT
  )`)

  await database.run(`CREATE TABLE IF NOT EXISTS sync_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tabela TEXT NOT NULL,
    registro_id INTEGER NOT NULL,
    operacao TEXT NOT NULL CHECK(operacao IN ('upsert', 'delete')),
    rev INTEGER NOT NULL DEFAULT 0,
    tentativas INTEGER NOT NULL DEFAULT 0,
    ultimo_erro TEXT,
    atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tabela, registro_id)
  )`)

  for (const tabela of TABELAS_SINCRONIZADAS) {
    await database.run(`CREATE TRIGGER IF NOT EXISTS sync_outbox_${tabela}_insert
      AFTER INSERT ON ${tabela}
      BEGIN
        INSERT INTO sync_outbox (tabela, registro_id, operacao) VALUES ('${tabela}', NEW.id, 'upsert')
        ${UPSERT_NA_FILA("upsert")};
      END`)

    await database.run(`CREATE TRIGGER IF NOT EXISTS sync_outbox_${tabela}_update
      AFTER UPDATE ON ${tabela}
      BEGIN
        INSERT INTO sync_outbox (tabela, registro_id, operacao) VALUES ('${tabela}', NEW.id, 'upsert')
        ${UPSERT_NA_FILA("upsert")};
      END`)

    await database.run(`CREATE TRIGGER IF NOT EXISTS sync_outbox_${tabela}_delete
      AFTER DELETE ON ${tabela}
      BEGIN
        INSERT INTO sync_outbox (tabela, registro_id, operacao) VALUES ('${tabela}', OLD.id, 'delete')
        ${UPSERT_NA_FILA("delete")};
      END`)
  }
}

module.exports = { TABELAS_SINCRONIZADAS, garantirEsquemaDeSincronizacao }
