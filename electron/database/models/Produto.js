const database = require("../database")

class Produto {
  // Verificar se uma coluna existe na tabela
  static async columnExists(columnName) {
    try {
      const tableInfo = await database.all("PRAGMA table_info(produtos)")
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
      const tableInfo = await database.all("PRAGMA table_info(produtos)")
      return tableInfo.map((col) => col.name)
    } catch (error) {
      console.error("❌ Erro ao obter colunas:", error)
      return [
        "id",
        "custom_id",
        "nome",
        "preco",
        "estoque",
        "unidade_medida",
        "data_cadastro",
        "data_atualizacao",
        "ativo",
      ]
    }
  }

  // Construir SELECT dinâmico
  static async buildSelectQuery() {
    const availableColumns = await this.getAvailableColumns()

    let selectColumns = `id, custom_id as customId, nome, preco, estoque, unidade_medida as unidadeMedida,
                       data_cadastro as dataCadastro, data_atualizacao as dataAtualizacao`

    // Adicionar colunas opcionais se existirem
    if (availableColumns.includes("cor")) {
      selectColumns += ", cor"
    }
    if (availableColumns.includes("tamanho")) {
      selectColumns += ", tamanho"
    }
    if (availableColumns.includes("espessura")) {
      selectColumns += ", espessura"
    }

    return selectColumns
  }

  // Normalizar resultado para garantir propriedades esperadas
  static normalizeResult(row) {
    if (!row) return row

    return {
      ...row,
      cor: row.cor || null,
      tamanho: row.tamanho || null,
      espessura: row.espessura || null,
    }
  }

  // Criar produto
  static async create(produtoData) {
    database.checkInitialized()

    try {
      let { customId, nome, preco, estoque, unidadeMedida, cor, tamanho, espessura } = produtoData

      // Gerar ID aleatório se não fornecido
      if (!customId || !customId.trim()) {
        customId = Math.floor(Math.random() * 1000000).toString()
      }

      // Usar unidade padrão se não fornecida
      if (!unidadeMedida || !unidadeMedida.trim()) {
        unidadeMedida = "KG"
      }

      // Valores padrão para novos campos
      cor = cor && cor.trim() ? cor.trim() : null
      tamanho = tamanho && tamanho.trim() ? tamanho.trim() : null
      espessura = espessura && espessura.trim() ? espessura.trim() : null

      // Verificar se já existe produto ativo com mesmo customId
      const existingCustomId = await database.get("SELECT id, nome FROM produtos WHERE custom_id = ? AND ativo = 1", [
        customId,
      ])

      if (existingCustomId) {
        // Se o ID gerado automaticamente já existe, gerar outro
        if (!produtoData.customId || !produtoData.customId.trim()) {
          customId = Math.floor(Math.random() * 1000000).toString()
        } else {
          throw new Error(`ID "${customId}" já está em uso pelo produto: ${existingCustomId.nome}`)
        }
      }

      // Verificar quais colunas existem na tabela
      const availableColumns = await this.getAvailableColumns()

      // Construir query de inserção baseada nas colunas disponíveis
      let insertColumns = "custom_id, nome, preco, estoque, unidade_medida"
      let insertValues = "?, ?, ?, ?, ?"
      const insertParams = [customId, nome, preco, estoque, unidadeMedida]

      // Adicionar colunas opcionais se existirem
      if (availableColumns.includes("cor")) {
        insertColumns += ", cor"
        insertValues += ", ?"
        insertParams.push(cor)
      }
      if (availableColumns.includes("tamanho")) {
        insertColumns += ", tamanho"
        insertValues += ", ?"
        insertParams.push(tamanho)
      }
      if (availableColumns.includes("espessura")) {
        insertColumns += ", espessura"
        insertValues += ", ?"
        insertParams.push(espessura)
      }

      const result = await database.run(
        `INSERT INTO produtos (${insertColumns}) VALUES (${insertValues})`,
        insertParams,
      )

      return await this.findById(result.id)
    } catch (error) {
      console.error("❌ Erro ao criar produto:", error.message)
      throw error
    }
  }

  // Buscar todos os produtos
  static async findAll() {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE ativo = 1 
         ORDER BY nome ASC`,
      )

      // Normalizar todos os resultados
      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar produtos:", error)
      throw error
    }
  }

  // Buscar produto por ID
  static async findById(id) {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const row = await database.get(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE id = ? AND ativo = 1`,
        [id],
      )

      return this.normalizeResult(row)
    } catch (error) {
      console.error("❌ Erro ao buscar produto por ID:", error)
      throw error
    }
  }

  // Buscar produto por customId
  static async findByCustomId(customId) {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const row = await database.get(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE custom_id = ? AND ativo = 1`,
        [customId],
      )

      return this.normalizeResult(row)
    } catch (error) {
      console.error("❌ Erro ao buscar produto por customId:", error)
      throw error
    }
  }

  // Atualizar produto
  static async update(id, produtoData) {
    database.checkInitialized()

    try {
      let { customId, nome, preco, estoque, unidadeMedida, cor, tamanho, espessura } = produtoData

      // Usar unidade padrão se não fornecida
      if (!unidadeMedida || !unidadeMedida.trim()) {
        unidadeMedida = "KG"
      }

      // Se customId não foi fornecido, manter o atual
      if (!customId || !customId.trim()) {
        const currentProduct = await this.findById(id)
        customId = currentProduct?.customId || Math.floor(Math.random() * 1000000).toString()
      }

      // Tratar novos campos
      cor = cor && cor.trim() ? cor.trim() : null
      tamanho = tamanho && tamanho.trim() ? tamanho.trim() : null
      espessura = espessura && espessura.trim() ? espessura.trim() : null

      // Verificar se já existe outro produto ativo com mesmo customId
      const existingCustomId = await database.get(
        "SELECT id, nome FROM produtos WHERE custom_id = ? AND ativo = 1 AND id != ?",
        [customId, id],
      )

      if (existingCustomId) {
        throw new Error(`ID "${customId}" já está em uso pelo produto: ${existingCustomId.nome}`)
      }

      // Verificar quais colunas existem na tabela
      const availableColumns = await this.getAvailableColumns()

      // Construir query de atualização baseada nas colunas disponíveis
      let updateSet = "custom_id = ?, nome = ?, preco = ?, estoque = ?, unidade_medida = ?"
      const updateParams = [customId, nome, preco, estoque, unidadeMedida]

      // Adicionar colunas opcionais se existirem
      if (availableColumns.includes("cor")) {
        updateSet += ", cor = ?"
        updateParams.push(cor)
      }
      if (availableColumns.includes("tamanho")) {
        updateSet += ", tamanho = ?"
        updateParams.push(tamanho)
      }
      if (availableColumns.includes("espessura")) {
        updateSet += ", espessura = ?"
        updateParams.push(espessura)
      }

      // Adicionar ID no final dos parâmetros
      updateParams.push(id)

      await database.run(`UPDATE produtos SET ${updateSet} WHERE id = ? AND ativo = 1`, updateParams)

      return await this.findById(id)
    } catch (error) {
      console.error("❌ Erro ao atualizar produto:", error.message)
      throw error
    }
  }

  // Deletar produto (soft delete)
  static async delete(id) {
    database.checkInitialized()

    const result = await database.run("UPDATE produtos SET ativo = 0 WHERE id = ? AND ativo = 1", [id])

    return result.changes > 0
  }

  // Buscar produtos com estoque baixo
  static async findLowStock(threshold = 10) {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE ativo = 1 AND estoque <= ?
         ORDER BY estoque ASC`,
        [threshold],
      )

      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar produtos com estoque baixo:", error)
      return []
    }
  }

  // Buscar produtos por unidade de medida
  static async findByUnidade(unidadeMedida) {
    database.checkInitialized()

    try {
      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE ativo = 1 AND unidade_medida = ?
         ORDER BY nome ASC`,
        [unidadeMedida],
      )

      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar produtos por unidade:", error)
      return []
    }
  }

  // Buscar produtos por cor
  static async findByCor(cor) {
    database.checkInitialized()

    try {
      const hasCorColumn = await this.columnExists("cor")
      if (!hasCorColumn) {
        return []
      }

      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE ativo = 1 AND cor = ?
         ORDER BY nome ASC`,
        [cor],
      )

      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar produtos por cor:", error)
      return []
    }
  }

  // Buscar produtos por tamanho
  static async findByTamanho(tamanho) {
    database.checkInitialized()

    try {
      const hasTamanhoColumn = await this.columnExists("tamanho")
      if (!hasTamanhoColumn) {
        return []
      }

      const selectColumns = await this.buildSelectQuery()

      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         WHERE ativo = 1 AND tamanho = ?
         ORDER BY nome ASC`,
        [tamanho],
      )

      return rows.map((row) => this.normalizeResult(row))
    } catch (error) {
      console.error("❌ Erro ao buscar produtos por tamanho:", error)
      return []
    }
  }

  // Atualizar estoque
  static async updateStock(id, novoEstoque) {
    database.checkInitialized()

    await database.run("UPDATE produtos SET estoque = ? WHERE id = ? AND ativo = 1", [novoEstoque, id])

    return await this.findById(id)
  }

  // Buscar produtos com paginação
  static async findWithPagination(page = 1, limit = 10, search = "", unidadeMedida = "", cor = "", tamanho = "") {
    database.checkInitialized()

    try {
      const offset = (page - 1) * limit
      let whereClause = "WHERE ativo = 1"
      const params = []

      if (search) {
        whereClause += " AND (nome LIKE ? OR custom_id LIKE ?)"
        const searchTerm = `%${search}%`
        params.push(searchTerm, searchTerm)
      }

      if (unidadeMedida) {
        whereClause += " AND unidade_medida = ?"
        params.push(unidadeMedida)
      }

      // Só adicionar filtros de cor e tamanho se as colunas existirem
      const hasCorColumn = await this.columnExists("cor")
      const hasTamanhoColumn = await this.columnExists("tamanho")

      if (cor && hasCorColumn) {
        whereClause += " AND cor = ?"
        params.push(cor)
      }

      if (tamanho && hasTamanhoColumn) {
        whereClause += " AND tamanho = ?"
        params.push(tamanho)
      }

      const selectColumns = await this.buildSelectQuery()

      // Buscar registros
      const rows = await database.all(
        `SELECT ${selectColumns}
         FROM produtos 
         ${whereClause}
         ORDER BY nome ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      )

      // Contar total
      const countResult = await database.get(`SELECT COUNT(*) as total FROM produtos ${whereClause}`, params)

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
      console.error("❌ Erro na paginação de produtos:", error)
      return {
        data: [],
        pagination: { page, limit, total: 0, pages: 0 },
      }
    }
  }

  // Obter unidades de medida únicas
  static async getUnidades() {
    database.checkInitialized()

    try {
      const rows = await database.all(
        `SELECT DISTINCT unidade_medida 
         FROM produtos 
         WHERE ativo = 1 AND unidade_medida IS NOT NULL
         ORDER BY unidade_medida ASC`,
      )

      return rows.map((row) => row.unidade_medida)
    } catch (error) {
      console.error("❌ Erro ao obter unidades:", error)
      return []
    }
  }

  // Obter cores únicas
  static async getCores() {
    database.checkInitialized()

    try {
      const hasCorColumn = await this.columnExists("cor")
      if (!hasCorColumn) {
        return []
      }

      const rows = await database.all(
        `SELECT DISTINCT cor 
         FROM produtos 
         WHERE ativo = 1 AND cor IS NOT NULL
         ORDER BY cor ASC`,
      )

      return rows.map((row) => row.cor)
    } catch (error) {
      console.error("❌ Erro ao obter cores:", error)
      return []
    }
  }

  // Obter tamanhos únicos
  static async getTamanhos() {
    database.checkInitialized()

    try {
      const hasTamanhoColumn = await this.columnExists("tamanho")
      if (!hasTamanhoColumn) {
        return []
      }

      const rows = await database.all(
        `SELECT DISTINCT tamanho 
         FROM produtos 
         WHERE ativo = 1 AND tamanho IS NOT NULL
         ORDER BY tamanho ASC`,
      )

      return rows.map((row) => row.tamanho)
    } catch (error) {
      console.error("❌ Erro ao obter tamanhos:", error)
      return []
    }
  }

  // Obter espessuras únicas
  static async getEspessuras() {
    database.checkInitialized()

    try {
      const hasEspessuraColumn = await this.columnExists("espessura")
      if (!hasEspessuraColumn) {
        return []
      }

      const rows = await database.all(
        `SELECT DISTINCT espessura 
         FROM produtos 
         WHERE ativo = 1 AND espessura IS NOT NULL
         ORDER BY espessura ASC`,
      )

      return rows.map((row) => row.espessura)
    } catch (error) {
      console.error("❌ Erro ao obter espessuras:", error)
      return []
    }
  }

  // Validar dados do produto
  static validate(produtoData) {
    const errors = []
    const { customId, nome, preco, estoque, unidadeMedida, cor, tamanho, espessura } = produtoData

    // customId é opcional, mas se fornecido deve ser válido
    if (customId && (customId.trim().length < 1 || !/^\d+$/.test(customId.trim()))) {
      errors.push("ID deve conter apenas números")
    }

    if (!nome || nome.trim().length < 2) {
      errors.push("Nome deve ter pelo menos 2 caracteres")
    }

    if (preco === undefined || preco === null || isNaN(preco) || Number.parseFloat(preco) < 0) {
      errors.push("Preço deve ser um valor válido maior ou igual a zero")
    }

    if (estoque === undefined || estoque === null || isNaN(estoque) || Number.parseInt(estoque) < 0) {
      errors.push("Estoque deve ser um número válido maior ou igual a zero")
    }

    // Validações opcionais para novos campos
    if (cor && cor.trim().length > 50) {
      errors.push("Cor deve ter no máximo 50 caracteres")
    }

    if (tamanho && tamanho.trim().length > 20) {
      errors.push("Tamanho deve ter no máximo 20 caracteres")
    }

    if (espessura && espessura.trim().length > 20) {
      errors.push("Espessura deve ter no máximo 20 caracteres")
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }
}

module.exports = Produto
