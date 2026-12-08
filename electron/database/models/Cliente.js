const database = require("../database")

class Cliente {
  // Verificar se uma coluna existe na tabela
  static async columnExists(columnName) {
    try {
      const tableInfo = await database.all("PRAGMA table_info(clientes)")
      const existingColumns = tableInfo.map((col) => col.name)
      return existingColumns.includes(columnName)
    } catch (error) {
      console.error("❌ Erro ao verificar colunas:", error)
      return false
    }
  }

  // Obter colunas disponíveis
  static async getAvailableColumns() {
    try {
      const tableInfo = await database.all("PRAGMA table_info(clientes)")
      return tableInfo.map((col) => col.name)
    } catch (error) {
      console.error("❌ Erro ao obter colunas:", error)
      return ["id", "nome", "telefone", "email", "cnpj", "endereco", "data_cadastro", "data_atualizacao", "ativo"]
    }
  }

  // Construir SELECT dinâmico
  static async buildSelectQuery() {
    const availableColumns = await this.getAvailableColumns()

    let selectColumns = `id, nome, telefone, email, cnpj, 
                       data_cadastro as dataCadastro, data_atualizacao as dataAtualizacao`

    // Adicionar coluna endereco se existir
    if (availableColumns.includes("endereco")) {
      selectColumns += ", endereco"
    }

    return selectColumns
  }

  // Normalizar resultado para garantir propriedades esperadas
  static normalizeResult(row) {
    if (!row) return row

    return {
      ...row,
      endereco: row.endereco || null,
    }
  }

  // Criar cliente
  static async create(clienteData) {
    database.checkInitialized()

    try {
      let { nome, telefone, email, cnpj, endereco } = clienteData

      // Normalizar campos vazios para null
      telefone = telefone && telefone.trim() ? telefone.trim() : null
      email = email && email.trim() ? email.trim() : null
      cnpj = cnpj && cnpj.trim() ? cnpj.trim() : null
      endereco = endereco && endereco.trim() ? endereco.trim() : null

      // Verificar se já existe cliente ativo com mesmo email
      if (email) {
        const existingEmail = await database.get("SELECT id, nome FROM clientes WHERE email = ? AND ativo = 1", [email])
        if (existingEmail) {
          throw new Error(`Email "${email}" já está em uso pelo cliente: ${existingEmail.nome}`)
        }
      }

      // Verificar se já existe cliente ativo com mesmo CNPJ
      if (cnpj) {
        const existingCNPJ = await database.get("SELECT id, nome FROM clientes WHERE cnpj = ? AND ativo = 1", [cnpj])
        if (existingCNPJ) {
          throw new Error(`CNPJ "${cnpj}" já está em uso pelo cliente: ${existingCNPJ.nome}`)
        }
      }

      // Verificar quais colunas existem na tabela
      const availableColumns = await this.getAvailableColumns()

      // Construir query de inserção baseada nas colunas disponíveis
      let insertColumns = "nome, telefone, email, cnpj"
      let insertValues = "?, ?, ?, ?"
      const insertParams = [nome, telefone, email, cnpj]

      // Adicionar coluna endereco se existir
      if (availableColumns.includes("endereco")) {
        insertColumns += ", endereco"
        insertValues += ", ?"
        insertParams.push(endereco)
      }

      const result = await database.run(
        `INSERT INTO clientes (${insertColumns}) VALUES (${insertValues})`,
        insertParams,
      )

      return await this.findById(result.id)
    } catch (error) {
      console.error("❌ Erro ao criar cliente:", error.message)
      throw error
    }
  }

  // Buscar todos os clientes
  static async findAll() {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM clientes 
         WHERE ativo = 1 
         ORDER BY nome ASC`,
      )

      // Normalizar todos os resultados
      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar clientes:", error)
      throw error
    }
  }

  // Buscar cliente por ID
  static async findById(id) {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const row = await database.get(
        `SELECT ${selectColumns}
         FROM clientes 
         WHERE id = ? AND ativo = 1`,
        [id],
      )

      return this.normalizeResult(row)
    } catch (error) {
      console.error("❌ Erro ao buscar cliente por ID:", error)
      throw error
    }
  }

  // Atualizar cliente
  static async update(id, clienteData) {
    database.checkInitialized()

    try {
      let { nome, telefone, email, cnpj, endereco } = clienteData

      // Normalizar campos vazios para null
      telefone = telefone && telefone.trim() ? telefone.trim() : null
      email = email && email.trim() ? email.trim() : null
      cnpj = cnpj && cnpj.trim() ? cnpj.trim() : null
      endereco = endereco && endereco.trim() ? endereco.trim() : null

      // Verificar se já existe outro cliente ativo com mesmo email
      if (email) {
        const existingEmail = await database.get(
          "SELECT id, nome FROM clientes WHERE email = ? AND ativo = 1 AND id != ?",
          [email, id],
        )
        if (existingEmail) {
          throw new Error(`Email "${email}" já está em uso pelo cliente: ${existingEmail.nome}`)
        }
      }

      // Verificar se já existe outro cliente ativo com mesmo CNPJ
      if (cnpj) {
        const existingCNPJ = await database.get(
          "SELECT id, nome FROM clientes WHERE cnpj = ? AND ativo = 1 AND id != ?",
          [cnpj, id],
        )
        if (existingCNPJ) {
          throw new Error(`CNPJ "${cnpj}" já está em uso pelo cliente: ${existingCNPJ.nome}`)
        }
      }

      // Verificar quais colunas existem na tabela
      const availableColumns = await this.getAvailableColumns()

      // Construir query de atualização baseada nas colunas disponíveis
      let updateSet = "nome = ?, telefone = ?, email = ?, cnpj = ?"
      const updateParams = [nome, telefone, email, cnpj]

      // Adicionar coluna endereco se existir
      if (availableColumns.includes("endereco")) {
        updateSet += ", endereco = ?"
        updateParams.push(endereco)
      }

      // Adicionar ID no final dos parâmetros
      updateParams.push(id)

      await database.run(`UPDATE clientes SET ${updateSet} WHERE id = ? AND ativo = 1`, updateParams)

      return await this.findById(id)
    } catch (error) {
      console.error("❌ Erro ao atualizar cliente:", error.message)
      throw error
    }
  }

  // Deletar cliente (soft delete)
  static async delete(id) {
    database.checkInitialized()

    const result = await database.run("UPDATE clientes SET ativo = 0 WHERE id = ? AND ativo = 1", [id])

    return result.changes > 0
  }

  // Buscar clientes com paginação
  static async findWithPagination(page = 1, limit = 10, search = "") {
    database.checkInitialized()

    try {
      const offset = (page - 1) * limit
      let whereClause = "WHERE ativo = 1"
      const params = []

      if (search) {
        whereClause += " AND (nome LIKE ? OR email LIKE ? OR cnpj LIKE ? OR telefone LIKE ?"
        const searchTerm = `%${search}%`
        params.push(searchTerm, searchTerm, searchTerm, searchTerm)

        // Adicionar busca por endereço se a coluna existir
        const hasEnderecoColumn = await this.columnExists("endereco")
        if (hasEnderecoColumn) {
          whereClause += " OR endereco LIKE ?"
          params.push(searchTerm)
        }

        whereClause += ")"
      }

      const selectColumns = await this.buildSelectQuery()

      // Buscar registros
      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM clientes 
         ${whereClause}
         ORDER BY nome ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      )

      // Contar total
      const countResult = await database.get(`SELECT COUNT(*) as total FROM clientes ${whereClause}`, params)

      return {
        data: rows.map((row) => this.normalizeResult(row)),
        pagination: {
          page,
          limit,
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit),
        },
      }
    } catch (error) {
      console.error("❌ Erro na paginação de clientes:", error)
      return {
        data: [],
        pagination: { page, limit, total: 0, pages: 0 },
      }
    }
  }

  // Validar dados do cliente
  static validate(clienteData) {
    const errors = []
    const { nome, telefone, email, cnpj, endereco } = clienteData

    if (!nome || nome.trim().length < 2) {
      errors.push("Nome deve ter pelo menos 2 caracteres")
    }

    if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.push("Email deve ter um formato válido")
    }

    if (cnpj && cnpj.trim() && !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$|^\d{14}$/.test(cnpj.trim())) {
      errors.push("CNPJ deve ter um formato válido (XX.XXX.XXX/XXXX-XX ou 14 dígitos)")
    }

    if (telefone && telefone.trim() && telefone.trim().length < 10) {
      errors.push("Telefone deve ter pelo menos 10 dígitos")
    }

    if (endereco && endereco.trim() && endereco.trim().length > 200) {
      errors.push("Endereço deve ter no máximo 200 caracteres")
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }
}

module.exports = Cliente
