"use client"

import type { Cliente, Produto } from "../common/types"
import { formatarQuantidade as formatarQtd } from "../common/quantidade"

interface OSPrintGeneratorProps {
  venda: {
    id: number
    cliente: Cliente
    items: { produto: Produto; quantidade: number; preco: number; subtotal: number }[]
    subtotal: number
    desconto?: number
    frete?: number
    total: number
    formaPagamento: string
    observacoes?: string
    data: string
    responsavelVenda?: string
  }
}

export class OSPrintGenerator {
  static generateHTML(venda: OSPrintGeneratorProps["venda"]): string {
    const formatDate = (dateString: string) => {
      return new Date(dateString).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    }

    const formatFormaPagamento = (forma: string): string => {
      const formas: Record<string, string> = {
        pix: "PIX",
        cartao: "Cartão",
        dinheiro: "À Vista",
        cheque: "Cheque",
        anotado: "Anotado",
      }
      return formas[forma] || forma
    }

    // Soma das quantidades por unidade de medida (ex.: "120 KG" ou "120 KG + 10 UN")
    const totaisPorUnidade = new Map<string, number>()
    for (const item of venda.items) {
      const unidade = String(item.produto.unidadeMedida || "UN").toUpperCase()
      totaisPorUnidade.set(unidade, (totaisPorUnidade.get(unidade) || 0) + Number(item.quantidade || 0))
    }
    const totalUnidades = Array.from(totaisPorUnidade.entries())
      .map(([unidade, qtd]) => `${formatarQtd(qtd)} ${unidade}`)
      .join(" + ")

    // Função para gerar uma via da OS
    const generateVia = (isCliente = false) => `
    <div class="os-via">
      <!-- Cabeçalho -->
      <div class="os-header">
        <div class="header-left">
          <img src="https://i.imgur.com/BrIvLHs.png" alt="ADELPLAST" class="logo">
          <div class="empresa-info">
            <div class="empresa-nome">ADELPLAST</div>
            <div class="empresa-desc">INDUSTRIA E COMERCIO DE EMBALAGENS, SACOLAS E SACOS EM GERAL</div>
          </div>
        </div>
        <div class="header-right">
          <div class="pedido-info">
            <div class="pedido-numero">Pedido nº ${String(venda.id).padStart(6, "0")}</div>
            <div class="data">Data: ${formatDate(venda.data)}</div>
          </div>
        </div>
      </div>

      <!-- Contatos -->
      <div class="contatos">
        Fone: (62)3299-8490 | Celular: (62)99548-2311 | Email: adelplast-@hotmail.com
      </div>

      <!-- Cliente -->
      <div class="cliente-info">
        <div class="cliente-linha">
          <span class="label">Cliente:</span> ${(venda.cliente as any).id ? String((venda.cliente as any).id).padStart(6, "0") + " - " : ""}${venda.cliente.nome}
          <span class="label ml">Fone:</span> ${venda.cliente.telefone || ""}
        </div>
        <div class="cliente-linha">
          <span class="label">CPF/CNPJ:</span> ${(venda.cliente as any).cnpj || (venda.cliente as any).cpf || ""}
          <span class="label ml">Pgto:</span> ${formatFormaPagamento(venda.formaPagamento)}
        </div>
        <div class="cliente-linha">
          <span class="label">Endereço:</span> ${(venda.cliente as any).endereco || ""}
        </div>
        <div class="cliente-linha">
          <span class="label">Chave PIX:</span> 42.530.892/0001-82 - Naiara Gomes Roque Ltda
        </div>
      </div>

      <!-- Produtos -->
      <table class="produtos-table">
        <thead>
          <tr>
            <th>Código</th>
            <th>Descrição</th>
            <th>Un</th>
            <th>Qtde</th>
            <th>Preço</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${venda.items
            .map(
              (item) => `
            <tr>
              <td class="codigo">${String((item.produto as any).id || "000000").padStart(6, "0")}</td>
              <td class="descricao">
                <div class="produto-nome">${item.produto.nome}</div>
                <div class="produto-detalhes">
                  ${item.produto.cor ? `Cor: ${item.produto.cor}` : ""}
                  ${item.produto.cor && (item.produto.tamanho || item.produto.espessura) ? " • " : ""}
                  ${item.produto.tamanho ? `Tam: ${item.produto.tamanho}` : ""}
                  ${item.produto.tamanho && item.produto.espessura ? " • " : ""}
                  ${item.produto.espessura ? `Esp: ${item.produto.espessura}` : ""}
                </div>
              </td>
              <td class="unidade">${item.produto.unidadeMedida || "UN"}</td>
              <td class="quantidade">${formatarQtd(item.quantidade)}</td>
              <td class="preco">R$ ${item.preco.toFixed(2).replace(".", ",")}</td>
              <td class="total">R$ ${item.subtotal.toFixed(2).replace(".", ",")}</td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>

      <!-- Totais -->
      <div class="totais">
        <div class="totais-grid">
          <div class="total-item">Total Produto: <span>R$ ${venda.subtotal.toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Desconto: <span>R$ ${(venda.desconto || 0).toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Frete: <span>R$ ${(venda.frete || 0).toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Total Unidades: <span>${totalUnidades}</span></div>
          <div class="total-final">TOTAL GERAL: <span>R$ ${venda.total.toFixed(2).replace(".", ",")}</span></div>
        </div>
      </div>

      <!-- Assinaturas -->
      <div class="assinaturas">
        <div class="assinatura">
          <div class="linha"></div>
          <div class="texto">Vendedor: ${venda.responsavelVenda || ""}</div>
        </div>
        <div class="assinatura">
          <div class="linha"></div>
          <div class="texto">Cliente: ${venda.cliente.nome}</div>
        </div>
      </div>
    </div>
  `

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OS #${venda.id} - ${venda.cliente.nome}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        @page {
            size: A4;
            margin: 0;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 10px;
            line-height: 1.2;
            color: #333;
            background: #fff;
        }

        .os-container {
            width: 100%;
            height: 100vh;
            display: flex;
            flex-direction: column;
        }

        .os-via {
            flex: 1;
            border: 2px solid #2c5aa0;
            margin: 2mm;
            padding: 3mm;
            position: relative;
            page-break-inside: avoid;
            background: #fff;
            border-radius: 6px;
            box-shadow: 0 1px 4px rgba(44, 90, 160, 0.1);
            max-height: 48vh;
        }

        /* Cabeçalho */
        .os-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 5px;
            padding-bottom: 5px;
            border-bottom: 2px solid #2c5aa0;
            background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
            margin: -3mm -3mm 5px -3mm;
            padding: 5px 3mm;
            border-radius: 4px 4px 0 0;
        }

        .header-left {
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .logo {
            width: 58px;
            height: 58px;
            object-fit: contain;
        }

        .empresa-nome {
            font-size: 15px;
            font-weight: bold;
            color: #2c5aa0;
            margin-bottom: 2px;
        }

        .empresa-desc {
            font-size: 8px;
            color: #666;
            max-width: 200px;
            line-height: 1.1;
        }

        .pedido-info {
            text-align: right;
        }

        .pedido-numero {
            font-size: 13px;
            font-weight: bold;
            color: #2c5aa0;
            background: white;
            padding: 4px 6px;
            border-radius: 4px;
            border: 1px solid #2c5aa0;
        }

        .data {
            font-size: 9px;
            margin-top: 3px;
            color: #666;
        }

        /* Contatos */
        .contatos {
            font-size: 8px;
            text-align: center;
            margin-bottom: 5px;
            padding: 3px;
            background: #f8f9fa;
            border-radius: 3px;
            color: #555;
        }

        /* Cliente */
        .cliente-info {
            margin-bottom: 5px;
            font-size: 9px;
            background: #f8f9fa;
            padding: 5px;
            border-radius: 4px;
            border-left: 3px solid #2c5aa0;
        }

        .cliente-linha {
            margin-bottom: 2px;
            display: flex;
            align-items: center;
        }

        .cliente-linha:last-child {
            margin-bottom: 0;
        }

        .label {
            font-weight: 600;
            margin-right: 4px;
            color: #2c5aa0;
            min-width: 60px;
        }

        .ml {
            margin-left: 15px;
        }

        /* Tabela */
        .produtos-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 5px;
            font-size: 9px;
            border-radius: 4px;
            overflow: hidden;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .produtos-table th {
            background: linear-gradient(135deg, #2c5aa0 0%, #1e3d6f 100%);
            color: white;
            padding: 3px 3px;
            text-align: center;
            font-weight: bold;
            font-size: 9px;
        }

        .produtos-table td {
            padding: 2px 3px;
            border-bottom: 1px solid #e9ecef;
            background: #fff;
            vertical-align: middle;
        }

        .produtos-table tbody tr:nth-child(even) {
            background: #f8f9fa;
        }

        .produtos-table tbody tr:hover {
            background: #e3f2fd;
        }

        .codigo { 
            width: 46px; 
            text-align: center; 
            font-weight: bold;
            color: #2c5aa0;
        }
        
        .descricao { 
            width: auto; 
        }
        
        .produto-nome {
            font-weight: 600;
            margin-bottom: 1px;
            font-size: 11px;
        }
        
        .produto-detalhes {
            font-size: 7px;
            color: #666;
            font-style: italic;
        }
        
        .unidade { 
            width: 28px; 
            text-align: center; 
        }
        
        .quantidade { 
            width: 40px; 
            text-align: right; 
            font-weight: 600;
            font-size: 11px;
            white-space: nowrap;
        }
        
        .preco { 
            width: 62px; 
            text-align: right; 
            font-size: 11px;
            font-weight: 600;
            white-space: nowrap;
        }
        
        .total { 
            width: 72px; 
            text-align: right; 
            font-weight: bold;
            font-size: 11px;
            color: #2c5aa0;
            white-space: nowrap;
        }

        /* Totais */
        .totais {
            margin-bottom: 6px;
        }

        .totais-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 4px;
            font-size: 10px;
        }

        .total-item {
            display: flex;
            justify-content: space-between;
            padding: 3px 6px;
            background: #f8f9fa;
            border-radius: 3px;
            border-left: 2px solid #dee2e6;
        }

        .total-item span {
            font-weight: bold;
            color: #2c5aa0;
        }

        .total-final {
            grid-column: span 2;
            display: flex;
            justify-content: space-between;
            text-align: center;
            font-weight: bold;
            font-size: 13px;
            background: linear-gradient(135deg, #2c5aa0 0%, #1e3d6f 100%);
            color: white;
            padding: 5px;
            margin-top: 2px;
            border-radius: 4px;
        }

        .total-final span {
            color: white;
            font-weight: bold;
        }

        /* Assinaturas */
        .assinaturas {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            margin-top: 6px;
        }

        .assinatura {
            flex: 1;
            text-align: center;
        }

        .linha {
            border-top: 1px solid #2c5aa0;
            margin-bottom: 3px;
        }

        .texto {
            font-size: 8px;
            color: #666;
            font-weight: 500;
        }

        /* Impressão */
        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            
            .os-via {
                page-break-inside: avoid;
                box-shadow: none;
            }
        }

        /* Responsividade */
        @media screen and (max-width: 768px) {
            .os-header {
                flex-direction: column;
                gap: 8px;
            }
            
            .header-left {
                flex-direction: column;
                text-align: center;
            }
            
            .totais-grid {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
    <div class="os-container">
        ${generateVia(false)}
        ${generateVia(true)}
    </div>
</body>
</html>`
  }

  static async printOS(venda: OSPrintGeneratorProps["venda"]): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log("🖨️ Preparando impressão da OS...")

        // Gerar o HTML da OS
        const osHTML = this.generateHTML(venda)

        // Criar uma janela invisível para impressão
        const printWindow = window.open("", "_blank", "width=1,height=1,left=-1000,top=-1000")

        if (!printWindow) {
          throw new Error("Não foi possível abrir a janela de impressão")
        }

        // Escrever o HTML na nova janela
        printWindow.document.write(osHTML)
        printWindow.document.close()

        // Aguardar o carregamento completo
        printWindow.onload = () => {
          console.log("✅ Janela de impressão carregada")

          setTimeout(() => {
            console.log("🖨️ Iniciando impressão...")

            // Chamar o print da nova janela
            printWindow.print()

            // Fechar a janela após a impressão
            printWindow.onafterprint = () => {
              printWindow.close()
              resolve()
            }

            // Fallback para fechar a janela caso onafterprint não funcione
            setTimeout(() => {
              if (!printWindow.closed) {
                printWindow.close()
              }
              resolve()
            }, 2000)
          }, 1000) // Tempo maior para carregar a logo
        }

        // Tratar erro de carregamento
        printWindow.onerror = (error) => {
          console.error("❌ Erro ao carregar janelas de impressão:", error)
          printWindow.close()
          reject(new Error("Erro ao carregar janela de impressão"))
        }
      } catch (error) {
        console.error("❌ Erro ao preparar impressão:", error)
        reject(error)
      }
    })
  }
}
