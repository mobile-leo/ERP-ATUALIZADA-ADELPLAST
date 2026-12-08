// Colunas enviadas à nuvem e seus tipos. Deve refletir SUPABASESQLS/01_tabelas.sql.
// Só colunas listadas aqui são enviadas, então uma coluna nova no SQLite não quebra a sincronização.
const COLUNAS = {
  clientes: {
    id: "int",
    nome: "text",
    telefone: "text",
    email: "text",
    cnpj: "text",
    endereco: "text",
    data_cadastro: "text",
    data_atualizacao: "text",
    ativo: "bool",
  },
  produtos: {
    id: "int",
    custom_id: "text",
    nome: "text",
    preco: "real",
    estoque: "int",
    unidade_medida: "text",
    cor: "text",
    tamanho: "text",
    espessura: "text",
    data_cadastro: "text",
    data_atualizacao: "text",
    ativo: "bool",
  },
  funcionarios: {
    id: "int",
    nome: "text",
    tipo: "text",
    data_cadastro: "text",
    data_atualizacao: "text",
    ativo: "bool",
  },
  vendas: {
    id: "int",
    cliente_id: "int",
    total: "real",
    data_venda: "text",
    observacoes: "text",
    status: "text",
    responsavel_venda: "text",
    responsavel_produto: "text",
    frete: "real",
    desconto: "real",
    forma_pagamento: "text",
  },
  vendas_itens: {
    id: "int",
    venda_id: "int",
    produto_id: "int",
    quantidade: "int",
    preco_unitario: "real",
    subtotal: "real",
  },
}

// SQLite -> Supabase
function linhaParaNuvem(tabela, linha, userId) {
  const saida = { user_id: userId }

  for (const [coluna, tipo] of Object.entries(COLUNAS[tabela])) {
    const valor = linha[coluna]

    if (tipo === "bool") {
      saida[coluna] = valor === null || valor === undefined ? true : Number(valor) !== 0
    } else if (valor === null || valor === undefined) {
      saida[coluna] = null
    } else if (tipo === "int") {
      saida[coluna] = Math.trunc(Number(valor))
    } else if (tipo === "real") {
      saida[coluna] = Number(valor)
    } else {
      saida[coluna] = String(valor)
    }
  }

  return saida
}

// Supabase -> SQLite
function linhaDaNuvem(tabela, linha) {
  const saida = {}

  for (const [coluna, tipo] of Object.entries(COLUNAS[tabela])) {
    const valor = linha[coluna]

    if (tipo === "bool") {
      saida[coluna] = valor === false || valor === 0 ? 0 : 1
    } else {
      saida[coluna] = valor === undefined ? null : valor
    }
  }

  return saida
}

module.exports = { COLUNAS, linhaParaNuvem, linhaDaNuvem }
