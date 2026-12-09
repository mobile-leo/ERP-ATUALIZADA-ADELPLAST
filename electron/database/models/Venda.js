const database = require("../database")

// Quantidades aceitam até 3 casas decimais (ex.: 1,5 KG); valores em reais, 2 casas
const arredondarQuantidade = (valor) => Math.round(Number(valor) * 1000) / 1000
const arredondarValor = (valor) => Math.round(Number(valor) * 100) / 100
const TOLERANCIA_ESTOQUE = 0.0005

class Venda {
  // Buscar todas as vendas com dados relacionados
  static async findAll() {
    try {
      database.checkInitialized()

      const vendas = await database.all(`
        SELECT 
          v.id,
          v.cliente_id as clienteId,
          v.total,
          v.frete,
          v.desconto,
          v.forma_pagamento as formaPagamento,
          v.data_venda as dataVenda,
          v.observacoes,
          v.responsavel_venda as responsavelVenda,
          v.responsavel_produto as responsavelProduto,
          c.nome as clienteNome
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        ORDER BY v.data_venda DESC
      `)

      // Buscar itens de cada venda
      for (const venda of vendas) {
        const itens = await database.all(
          `
          SELECT 
            vi.quantidade,
            vi.preco_unitario as precoUnitario,
            vi.subtotal,
            p.nome as produtoNome,
            p.id as produtoId
          FROM vendas_itens vi
          LEFT JOIN produtos p ON vi.produto_id = p.id
          WHERE vi.venda_id = ?
        `,
          [venda.id],
        )

        venda.itens = itens
      }

      return vendas
    } catch (error) {
      console.error("❌ Error in Venda.findAll:", error)
      throw error
    }
  }

  // Buscar vendas com paginação
  static async findWithPagination(page = 1, limit = 25, search = "") {
    try {
      database.checkInitialized()

      const offset = (page - 1) * limit
      let whereClause = ""
      let params = []

      if (search && search.trim()) {
        const searchTerm = `%${search.trim()}%`
        whereClause = `
          WHERE (
            CAST(v.id AS TEXT) LIKE ? 
            OR c.nome LIKE ? 
            OR v.responsavel_venda LIKE ? 
            OR v.responsavel_produto LIKE ? 
            OR v.observacoes LIKE ?
            OR CAST(v.total AS TEXT) LIKE ?
          )
        `
        params = [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm]
      }

      // Query para contar total de registros
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM vendas v 
        LEFT JOIN clientes c ON v.cliente_id = c.id
        ${whereClause}
      `

      // Query para buscar dados paginados
      const dataQuery = `
        SELECT 
          v.id,
          v.cliente_id as clienteId,
          v.total,
          v.frete,
          v.desconto,
          v.forma_pagamento as formaPagamento,
          v.data_venda as dataVenda,
          v.observacoes,
          v.responsavel_venda as responsavelVenda,
          v.responsavel_produto as responsavelProduto,
          c.nome as clienteNome
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        ${whereClause}
        ORDER BY v.data_venda DESC 
        LIMIT ? OFFSET ?
      `

      const countResult = await database.get(countQuery, params)
      const total = countResult.total

      const dataParams = [...params, limit, offset]
      const vendas = await database.all(dataQuery, dataParams)

      // Buscar itens de cada venda
      for (const venda of vendas) {
        const itens = await database.all(
          `
          SELECT 
            vi.quantidade,
            vi.preco_unitario as precoUnitario,
            vi.subtotal,
            p.nome as produtoNome,
            p.id as produtoId
          FROM vendas_itens vi
          LEFT JOIN produtos p ON vi.produto_id = p.id
          WHERE vi.venda_id = ?
        `,
          [venda.id],
        )

        venda.itens = itens || []
      }

      const pages = Math.ceil(total / limit)

      return {
        data: vendas,
        pagination: {
          page: Number.parseInt(page),
          limit: Number.parseInt(limit),
          total: total,
          pages: pages,
        },
      }
    } catch (error) {
      console.error("❌ Error in Venda.findWithPagination:", error)
      throw error
    }
  }

  // Buscar venda por ID
  static async findById(id) {
    try {
      database.checkInitialized()

      const venda = await database.get(
        `
        SELECT 
          v.id,
          v.cliente_id as clienteId,
          v.total,
          v.frete,
          v.desconto,
          v.forma_pagamento as formaPagamento,
          v.data_venda as dataVenda,
          v.observacoes,
          v.responsavel_venda as responsavelVenda,
          v.responsavel_produto as responsavelProduto,
          c.nome as clienteNome
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.id = ?
      `,
        [id],
      )

      if (venda) {
        // Buscar itens da venda
        const itens = await database.all(
          `
          SELECT 
            vi.quantidade,
            vi.preco_unitario as precoUnitario,
            vi.subtotal,
            p.nome as produtoNome,
            p.id as produtoId
          FROM vendas_itens vi
          LEFT JOIN produtos p ON vi.produto_id = p.id
          WHERE vi.venda_id = ?
        `,
          [id],
        )

        venda.itens = itens
      }

      return venda
    } catch (error) {
      console.error("❌ Error in Venda.findById:", error)
      throw error
    }
  }

  // Criar nova venda
  static async create(vendaData) {
    try {
      database.checkInitialized()

      const {
        clienteId,
        items,
        total,
        desconto,
        observacoes,
        responsavelVenda,
        responsavelProduto,
        frete,
        formaPagamento,
      } = vendaData

      // Validar dados
      const validation = this.validate(vendaData)
      if (!validation.isValid) {
        throw new Error(validation.errors.join(", "))
      }

      // Normalizar quantidades (até 3 casas decimais)
      for (const item of items) {
        item.quantidade = arredondarQuantidade(item.quantidade)
      }

      // Verificar se cliente existe
      const cliente = await database.get("SELECT id, nome FROM clientes WHERE id = ? AND ativo = 1", [clienteId])
      if (!cliente) {
        throw new Error("Cliente não encontrado")
      }

      // Verificar estoque dos produtos
      for (const item of items) {
        const produto = await database.get("SELECT id, nome, estoque FROM produtos WHERE id = ? AND ativo = 1", [
          item.produtoId,
        ])
        if (!produto) {
          throw new Error(`Produto ID ${item.produtoId} não encontrado`)
        }

        if (produto.estoque + TOLERANCIA_ESTOQUE < item.quantidade) {
          throw new Error(`Estoque insuficiente para ${produto.nome}. Disponível: ${produto.estoque}`)
        }
      }

      // Executar transação
      const result = await database.transaction(async () => {
        // Criar venda
        const vendaResult = await database.run(
          `INSERT INTO vendas (cliente_id, total, frete, desconto, forma_pagamento, observacoes, responsavel_venda, responsavel_produto) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            clienteId,
            total,
            frete || 0,
            desconto || 0,
            formaPagamento || null,
            observacoes || null,
            responsavelVenda || null,
            responsavelProduto || null,
          ],
        )

        const vendaId = vendaResult.id

        // Adicionar itens da venda
        for (const item of items) {
          await database.run(
            `INSERT INTO vendas_itens (venda_id, produto_id, quantidade, preco_unitario, subtotal) 
             VALUES (?, ?, ?, ?, ?)`,
            [vendaId, item.produtoId, item.quantidade, item.preco, arredondarValor(item.quantidade * item.preco)],
          )

          // Atualizar estoque
          await database.run("UPDATE produtos SET estoque = MAX(0, ROUND(estoque - ?, 3)) WHERE id = ?", [
            item.quantidade,
            item.produtoId,
          ])
        }

        return vendaId
      })

      // Buscar venda criada com todos os dados
      const novaVenda = await this.findById(result)
      return novaVenda
    } catch (error) {
      console.error("❌ Error in Venda.create:", error)
      throw error
    }
  }

  // Editar venda existente (cliente, itens, valores, responsáveis) ajustando o estoque pela diferença
  static async update(id, vendaData) {
    try {
      database.checkInitialized()

      const vendaAtual = await database.get("SELECT id FROM vendas WHERE id = ?", [id])
      if (!vendaAtual) {
        throw new Error("Venda não encontrada")
      }

      const items = Array.isArray(vendaData.items) ? vendaData.items : []
      const frete = Math.max(0, Number(vendaData.frete) || 0)
      const subtotal = items.reduce(
        (acc, item) => acc + arredondarValor((Number(item.quantidade) || 0) * (Number(item.preco) || 0)),
        0,
      )
      const desconto = Math.min(Math.max(0, Number(vendaData.desconto) || 0), subtotal)
      const total = Math.round((subtotal - desconto + frete) * 100) / 100

      const dadosValidados = { ...vendaData, items, total, frete, desconto }
      const validation = this.validate(dadosValidados)
      if (!validation.isValid) {
        throw new Error(validation.errors.join(", "))
      }

      const cliente = await database.get("SELECT id FROM clientes WHERE id = ? AND ativo = 1", [vendaData.clienteId])
      if (!cliente) {
        throw new Error("Cliente não encontrado")
      }

      // Agrupar itens repetidos do mesmo produto
      const novosPorProduto = new Map()
      for (const item of items) {
        const produtoId = Number(item.produtoId)
        const existente = novosPorProduto.get(produtoId)
        if (existente) {
          existente.quantidade = arredondarQuantidade(existente.quantidade + Number(item.quantidade))
        } else {
          novosPorProduto.set(produtoId, {
            produtoId,
            quantidade: arredondarQuantidade(item.quantidade),
            preco: Number(item.preco),
          })
        }
      }

      await database.transaction(async () => {
        const itensAntigos = await database.all("SELECT produto_id, quantidade FROM vendas_itens WHERE venda_id = ?", [
          id,
        ])

        const quantidadeAntiga = new Map()
        for (const item of itensAntigos) {
          quantidadeAntiga.set(
            item.produto_id,
            arredondarQuantidade((quantidadeAntiga.get(item.produto_id) || 0) + item.quantidade),
          )
        }

        const produtosEnvolvidos = new Set([...quantidadeAntiga.keys(), ...novosPorProduto.keys()])

        // Diferença de estoque por produto: positivo = devolve ao estoque, negativo = retira do estoque
        for (const produtoId of produtosEnvolvidos) {
          const antiga = quantidadeAntiga.get(produtoId) || 0
          const nova = novosPorProduto.get(produtoId)?.quantidade || 0
          const diferenca = arredondarQuantidade(antiga - nova)
          if (diferenca === 0) continue

          const produto = await database.get("SELECT id, nome, estoque, ativo FROM produtos WHERE id = ?", [produtoId])
          if (!produto) {
            throw new Error(`Produto ID ${produtoId} não encontrado`)
          }
          if (diferenca < 0) {
            if (antiga === 0 && !produto.ativo) {
              throw new Error(`Produto ${produto.nome} está inativo`)
            }
            if (produto.estoque + TOLERANCIA_ESTOQUE < -diferenca) {
              throw new Error(`Estoque insuficiente para ${produto.nome}. Disponível: ${produto.estoque + antiga}`)
            }
          }

          await database.run("UPDATE produtos SET estoque = MAX(0, ROUND(estoque + ?, 3)) WHERE id = ?", [
            diferenca,
            produtoId,
          ])
        }

        await database.run("DELETE FROM vendas_itens WHERE venda_id = ?", [id])

        for (const item of novosPorProduto.values()) {
          await database.run(
            `INSERT INTO vendas_itens (venda_id, produto_id, quantidade, preco_unitario, subtotal)
             VALUES (?, ?, ?, ?, ?)`,
            [id, item.produtoId, item.quantidade, item.preco, arredondarValor(item.quantidade * item.preco)],
          )
        }

        await database.run(
          `UPDATE vendas SET
             cliente_id = ?, total = ?, frete = ?, desconto = ?, forma_pagamento = ?,
             observacoes = ?, responsavel_venda = ?, responsavel_produto = ?
           WHERE id = ?`,
          [
            vendaData.clienteId,
            total,
            frete,
            desconto,
            vendaData.formaPagamento || null,
            vendaData.observacoes || null,
            vendaData.responsavelVenda || null,
            vendaData.responsavelProduto || null,
            id,
          ],
        )
      })

      return await this.findById(id)
    } catch (error) {
      console.error("❌ Error in Venda.update:", error)
      throw error
    }
  }

  // Deletar venda
  static async delete(id) {
    try {
      database.checkInitialized()

      // Buscar venda e seus itens
      const venda = await database.get("SELECT * FROM vendas WHERE id = ?", [id])
      if (!venda) {
        throw new Error("Venda não encontrada")
      }

      const itens = await database.all("SELECT * FROM vendas_itens WHERE venda_id = ?", [id])

      // Executar transação para reverter estoque e deletar venda
      await database.transaction(async () => {
        // Reverter estoque
        for (const item of itens) {
          await database.run("UPDATE produtos SET estoque = ROUND(estoque + ?, 3) WHERE id = ?", [
            item.quantidade,
            item.produto_id,
          ])
        }

        // Deletar itens da venda
        await database.run("DELETE FROM vendas_itens WHERE venda_id = ?", [id])

        // Deletar venda
        await database.run("DELETE FROM vendas WHERE id = ?", [id])
      })

      return true
    } catch (error) {
      console.error("❌ Error in Venda.delete:", error)
      throw error
    }
  }

  // Validar dados da venda
  static validate(vendaData) {
    const errors = []

    // Validar cliente
    if (!vendaData.clienteId) {
      errors.push("Cliente é obrigatório")
    }

    // Validar itens
    if (!vendaData.items || !Array.isArray(vendaData.items) || vendaData.items.length === 0) {
      errors.push("Pelo menos um item é obrigatório")
    } else {
      // Validar cada item
      for (let i = 0; i < vendaData.items.length; i++) {
        const item = vendaData.items[i]

        if (!item.produtoId) {
          errors.push(`Item ${i + 1}: Produto é obrigatório`)
        }

        if (!Number.isFinite(Number(item.quantidade)) || arredondarQuantidade(item.quantidade) <= 0) {
          errors.push(`Item ${i + 1}: Quantidade deve ser maior que zero`)
        }

        if (!item.preco || item.preco <= 0) {
          errors.push(`Item ${i + 1}: Preço deve ser maior que zero`)
        }
      }
    }

    // Validar total
    if (!vendaData.total || vendaData.total <= 0) {
      errors.push("Total deve ser maior que zero")
    }

    // Validar campos opcionais de texto (tamanho máximo)
    if (vendaData.observacoes && vendaData.observacoes.length > 500) {
      errors.push("Observações deve ter no máximo 500 caracteres")
    }

    if (vendaData.responsavelVenda && vendaData.responsavelVenda.length > 100) {
      errors.push("Responsável pela venda deve ter no máximo 100 caracteres")
    }

    if (vendaData.responsavelProduto && vendaData.responsavelProduto.length > 100) {
      errors.push("Responsável pelo produto deve ter no máximo 100 caracteres")
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }

  // Buscar vendas por cliente
  static async findByCliente(clienteId) {
    try {
      database.checkInitialized()

      const vendas = await database.all(
        `
        SELECT 
          v.id,
          v.cliente_id as clienteId,
          v.total,
          v.frete,
          v.desconto,
          v.forma_pagamento as formaPagamento,
          v.data_venda as dataVenda,
          v.observacoes,
          v.responsavel_venda as responsavelVenda,
          v.responsavel_produto as responsavelProduto,
          c.nome as clienteNome
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE v.cliente_id = ?
        ORDER BY v.data_venda DESC
      `,
        [clienteId],
      )

      // Buscar itens de cada venda
      for (const venda of vendas) {
        const itens = await database.all(
          `
          SELECT 
            vi.quantidade,
            vi.preco_unitario as precoUnitario,
            vi.subtotal,
            p.nome as produtoNome,
            p.id as produtoId
          FROM vendas_itens vi
          LEFT JOIN produtos p ON vi.produto_id = p.id
          WHERE vi.venda_id = ?
        `,
          [venda.id],
        )

        venda.itens = itens
      }

      return vendas
    } catch (error) {
      console.error("❌ Error in Venda.findByCliente:", error)
      throw error
    }
  }

  // Buscar vendas por período
  static async findByPeriod(dataInicio, dataFim) {
    try {
      database.checkInitialized()

      const vendas = await database.all(
        `
        SELECT 
          v.id,
          v.cliente_id as clienteId,
          v.total,
          v.frete,
          v.desconto,
          v.forma_pagamento as formaPagamento,
          v.data_venda as dataVenda,
          v.observacoes,
          v.responsavel_venda as responsavelVenda,
          v.responsavel_produto as responsavelProduto,
          c.nome as clienteNome
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        WHERE DATE(v.data_venda) BETWEEN DATE(?) AND DATE(?)
        ORDER BY v.data_venda DESC
      `,
        [dataInicio, dataFim],
      )

      // Buscar itens de cada venda
      for (const venda of vendas) {
        const itens = await database.all(
          `
          SELECT 
            vi.quantidade,
            vi.preco_unitario as precoUnitario,
            vi.subtotal,
            p.nome as produtoNome,
            p.id as produtoId
          FROM vendas_itens vi
          LEFT JOIN produtos p ON vi.produto_id = p.id
          WHERE vi.venda_id = ?
        `,
          [venda.id],
        )

        venda.itens = itens
      }

      return vendas
    } catch (error) {
      console.error("❌ Error in Venda.findByPeriod:", error)
      throw error
    }
  }

  // Obter estatísticas de vendas
  static async getStats() {
    try {
      database.checkInitialized()

      const stats = {}

      // Total de vendas
      const totalVendas = await database.get("SELECT COUNT(*) as count FROM vendas")
      stats.totalVendas = totalVendas.count

      // Valor total vendido
      const valorTotal = await database.get("SELECT SUM(total) as total FROM vendas")
      stats.valorTotal = valorTotal.total || 0

      // Vendas hoje
      const vendasHoje = await database.get(`
        SELECT COUNT(*) as count, SUM(total) as total 
        FROM vendas 
        WHERE DATE(data_venda) = DATE('now')
      `)
      stats.vendasHoje = vendasHoje.count
      stats.valorHoje = vendasHoje.total || 0

      // Vendas este mês
      const vendasMes = await database.get(`
        SELECT COUNT(*) as count, SUM(total) as total 
        FROM vendas 
        WHERE strftime('%Y-%m', data_venda) = strftime('%Y-%m', 'now')
      `)
      stats.vendasMes = vendasMes.count
      stats.valorMes = vendasMes.total || 0

      // Produto mais vendido
      const produtoMaisVendido = await database.get(`
        SELECT 
          p.nome,
          SUM(vi.quantidade) as totalQuantidade
        FROM vendas_itens vi
        LEFT JOIN produtos p ON vi.produto_id = p.id
        GROUP BY vi.produto_id, p.nome
        ORDER BY totalQuantidade DESC
        LIMIT 1
      `)
      stats.produtoMaisVendido = produtoMaisVendido

      // Cliente com mais compras
      const clienteMaisCompras = await database.get(`
        SELECT 
          c.nome,
          COUNT(v.id) as totalCompras,
          SUM(v.total) as valorTotal
        FROM vendas v
        LEFT JOIN clientes c ON v.cliente_id = c.id
        GROUP BY v.cliente_id, c.nome
        ORDER BY totalCompras DESC
        LIMIT 1
      `)
      stats.clienteMaisCompras = clienteMaisCompras

      return stats
    } catch (error) {
      console.error("❌ Error in Venda.getStats:", error)
      throw error
    }
  }
}

module.exports = Venda
