const database = require("../database")

class Funcionario {
  // Buscar todos os funcionários ativos
  static async findAll() {
    try {
      database.checkInitialized()
      const funcionarios = await database.all(`
        SELECT * FROM funcionarios 
        WHERE ativo = 1 
        ORDER BY tipo, nome
      `)
      return funcionarios
    } catch (error) {
      console.error("❌ Error finding funcionarios:", error)
      throw error
    }
  }

  // Buscar funcionários por tipo
  static async findByTipo(tipo) {
    try {
      database.checkInitialized()
      const funcionarios = await database.all(
        `
        SELECT * FROM funcionarios 
        WHERE ativo = 1 AND tipo = ? 
        ORDER BY nome
      `,
        [tipo],
      )
      return funcionarios
    } catch (error) {
      console.error("❌ Error finding funcionarios by tipo:", error)
      throw error
    }
  }

  // Buscar funcionário por ID
  static async findById(id) {
    try {
      database.checkInitialized()
      const funcionario = await database.get(
        `
        SELECT * FROM funcionarios 
        WHERE id = ? AND ativo = 1
      `,
        [id],
      )
      return funcionario
    } catch (error) {
      console.error("❌ Error finding funcionario by ID:", error)
      throw error
    }
  }

  // Criar novo funcionário
  static async create(funcionarioData) {
    try {
      database.checkInitialized()

      // Validar dados
      const validation = this.validate(funcionarioData)
      if (!validation.isValid) {
        throw new Error(validation.errors.join(", "))
      }

      const { nome, tipo } = funcionarioData

      const result = await database.run(
        `
        INSERT INTO funcionarios (nome, tipo) 
        VALUES (?, ?)
      `,
        [nome, tipo],
      )

      // Buscar o funcionário criado
      const novoFuncionario = await this.findById(result.id)
      return novoFuncionario
    } catch (error) {
      console.error("❌ Error creating funcionario:", error)
      throw error
    }
  }

  // Atualizar funcionário
  static async update(id, funcionarioData) {
    try {
      database.checkInitialized()

      // Validar dados
      const validation = this.validate(funcionarioData)
      if (!validation.isValid) {
        throw new Error(validation.errors.join(", "))
      }

      const { nome, tipo } = funcionarioData

      await database.run(
        `
        UPDATE funcionarios 
        SET nome = ?, tipo = ?
        WHERE id = ? AND ativo = 1
      `,
        [nome, tipo, id],
      )

      // Buscar o funcionário atualizado
      const funcionarioAtualizado = await this.findById(id)
      return funcionarioAtualizado
    } catch (error) {
      console.error("❌ Error updating funcionario:", error)
      throw error
    }
  }

  // Deletar funcionário (soft delete)
  static async delete(id) {
    try {
      database.checkInitialized()

      const result = await database.run(
        `
        UPDATE funcionarios 
        SET ativo = 0 
        WHERE id = ? AND ativo = 1
      `,
        [id],
      )

      return result.changes > 0
    } catch (error) {
      console.error("❌ Error deleting funcionario:", error)
      throw error
    }
  }

  // Validar dados do funcionário
  static validate(funcionarioData) {
    const errors = []

    // Validar nome
    if (!funcionarioData.nome || funcionarioData.nome.trim().length === 0) {
      errors.push("Nome é obrigatório")
    } else if (funcionarioData.nome.trim().length < 2) {
      errors.push("Nome deve ter pelo menos 2 caracteres")
    } else if (funcionarioData.nome.trim().length > 100) {
      errors.push("Nome deve ter no máximo 100 caracteres")
    }

    // Validar tipo
    if (!funcionarioData.tipo || funcionarioData.tipo.trim().length === 0) {
      errors.push("Tipo é obrigatório")
    } else if (!["vendedor", "producao"].includes(funcionarioData.tipo)) {
      errors.push("Tipo deve ser 'vendedor' ou 'producao'")
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }

  // Obter estatísticas
  static async getStats() {
    try {
      database.checkInitialized()

      const stats = {}

      // Total de funcionários
      const total = await database.get("SELECT COUNT(*) as count FROM funcionarios WHERE ativo = 1")
      stats.total = total.count

      // Por tipo
      const vendedores = await database.get(
        "SELECT COUNT(*) as count FROM funcionarios WHERE ativo = 1 AND tipo = 'vendedor'",
      )
      stats.vendedores = vendedores.count

      const producao = await database.get(
        "SELECT COUNT(*) as count FROM funcionarios WHERE ativo = 1 AND tipo = 'producao'",
      )
      stats.producao = producao.count

      return stats
    } catch (error) {
      console.error("❌ Error getting funcionario stats:", error)
      return {}
    }
  }
}

module.exports = Funcionario
