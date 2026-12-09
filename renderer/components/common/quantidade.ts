// Quantidades podem ter até 3 casas decimais (ex.: 1,5 KG)
const CASAS_DECIMAIS = 3
const TOLERANCIA = 0.0005

export const arredondarQuantidade = (valor: number) => Math.round(valor * 1000) / 1000

export const arredondarValor = (valor: number) => Math.round(valor * 100) / 100

// Aceita "1,5" e "1.5". Retorna null enquanto o texto não é uma quantidade válida
export function lerQuantidade(texto: string): number | null {
  const normalizado = texto.trim().replace(",", ".")
  if (!/^(\d+\.?\d{0,3}|\.\d{1,3})$/.test(normalizado)) return null
  return arredondarQuantidade(Number(normalizado))
}

// 1.5 -> "1,5"; 10 -> "10"; 0.125 -> "0,125"
export function formatarQuantidade(valor: number): string {
  const arredondado = arredondarQuantidade(Number(valor) || 0)
  return arredondado.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: CASAS_DECIMAIS,
    useGrouping: false,
  })
}

export const excedeEstoque = (quantidade: number, disponivel: number) => quantidade > disponivel + TOLERANCIA

// Mesmo formato, sem separador de milhar: serve como valor editável de um campo de texto
export function formatarQuantidadeEditavel(valor: number): string {
  return arredondarQuantidade(Number(valor) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: CASAS_DECIMAIS,
    useGrouping: false,
  })
}
