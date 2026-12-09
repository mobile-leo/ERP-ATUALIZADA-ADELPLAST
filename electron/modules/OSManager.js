const { dialog, BrowserWindow } = require("electron")
const fs = require("fs").promises
const path = require("path")
const os = require("os")
const logoPath = path.join(__dirname, "..", "logo-adelplast.png")
const logoUrl = `file://${logoPath.replace(/\\/g, "/")}`

class OSManager {
  constructor() {
    this.templatesPath = path.join(__dirname, "../templates")
    this.outputPath = path.join(os.homedir(), "Documents", "SISTEMA_ERP", "OS")
    this.ensureDirectories()
  }

  // Garantir que os diretórios existam
  async ensureDirectories() {
    try {
      await fs.mkdir(this.outputPath, { recursive: true })
      await fs.mkdir(this.templatesPath, { recursive: true })
      console.log("✅ Diretórios criados:", this.outputPath)
    } catch (error) {
      console.error("❌ Erro ao criar diretórios:", error)
    }
  }

  // Gerar HTML da OS com layout moderno e duas vias
  generateOSHTML(vendaData) {
    console.log("📄 Gerando HTML moderno com duas vias para OS:", vendaData.id)

    // ✅ VALIDAR E PROCESSAR O ID CORRETAMENTE
    const vendaId = typeof vendaData.id === "number" ? vendaData.id : Number.parseInt(String(vendaData.id), 10)

    if (isNaN(vendaId) || vendaId <= 0) {
      console.error("❌ ID da venda inválido:", vendaData.id)
      throw new Error(`ID da venda inválido: ${vendaData.id}`)
    }

    console.log("✅ ID processado corretamente:", vendaId)

    const formatCurrency = (value) => {
      return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      })
    }

    const formatDate = (dateString) => {
      return new Date(dateString).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    }

    const formatFormaPagamento = (forma) => {
      const formas = {
        pix: "PIX",
        cartao: "Cartão",
        dinheiro: "À Vista",
        cheque: "Cheque",
        anotado: "Anotado",
      }
      return formas[forma] || forma
    }

    // Quantidades com até 3 casas decimais e vírgula (ex.: 1,5)
    const formatarQtd = (valor) =>
      (Math.round(Number(valor) * 1000) / 1000).toLocaleString("pt-BR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 3,
        useGrouping: false,
      })

    // Soma das quantidades por unidade de medida (ex.: "120 KG" ou "120 KG + 10 UN")
    const totaisPorUnidade = new Map()
    for (const item of vendaData.items) {
      const unidade = String(item.produto.unidadeMedida || "UN").toUpperCase()
      totaisPorUnidade.set(unidade, (totaisPorUnidade.get(unidade) || 0) + Number(item.quantidade || 0))
    }
    const totalUnidades = [...totaisPorUnidade.entries()]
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
            <div class="pedido-numero">Pedido nº ${String(vendaId).padStart(6, "0")}</div>
            <div class="data">Data: ${formatDate(vendaData.data)}</div>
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
          <span class="label">Cliente:</span> ${vendaData.cliente.id ? String(vendaData.cliente.id).padStart(6, "0") + " - " : ""}${vendaData.cliente.nome}
          <span class="label ml">Fone:</span> ${vendaData.cliente.telefone || ""}
        </div>
        <div class="cliente-linha">
          <span class="label">CPF/CNPJ:</span> ${vendaData.cliente.cnpj || vendaData.cliente.cpf || ""}
          <span class="label ml">Pgto:</span> ${formatFormaPagamento(vendaData.formaPagamento)}
        </div>
        <div class="cliente-linha">
          <span class="label">Endereço:</span> ${vendaData.cliente.endereco || ""}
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
          ${vendaData.items
            .map(
              (item) => `
            <tr>
              <td class="codigo">${String(item.produto.id || 0).padStart(6, "0")}</td>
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
          <div class="total-item">Total Produto: <span>R$ ${vendaData.subtotal.toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Desconto: <span>R$ ${(vendaData.desconto || 0).toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Frete: <span>R$ ${(vendaData.frete || 0).toFixed(2).replace(".", ",")}</span></div>
          <div class="total-item">Total Unidades: <span>${totalUnidades}</span></div>
          <div class="total-final">TOTAL GERAL: <span>R$ ${vendaData.total.toFixed(2).replace(".", ",")}</span></div>
        </div>
      </div>

      <!-- Assinaturas -->
      <div class="assinaturas">
        <div class="assinatura">
          <div class="linha"></div>
          <div class="texto">Vendedor: ${vendaData.responsavelVenda || ""}</div>
        </div>
        <div class="assinatura">
          <div class="linha"></div>
          <div class="texto">Cliente: ${vendaData.cliente.nome}</div>
        </div>
      </div>
    </div>
  `

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OS #${vendaId} - ${vendaData.cliente.nome}</title>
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

    return html
  }

  // Imprimir OS
  async printOS(mainWindow, vendaData) {
    try {
      console.log("🖨️ Iniciando impressão da OS #" + vendaData.id)
      const html = this.generateOSHTML(vendaData)

      // Criar janela temporária para impressão
      const printWindow = new BrowserWindow({
        width: 800,
        height: 600,
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      })

      // Carregar HTML na janela
      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

      // Aguardar carregamento
      await new Promise((resolve) => {
        printWindow.webContents.once("did-finish-load", resolve)
      })

      // Configurações de impressão
      const printOptions = {
        silent: false,
        printBackground: true,
        color: true,
        margin: {
          marginType: "custom",
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
        },
        landscape: false,
        pagesPerSheet: 1,
        collate: false,
        copies: 1,
        pageSize: "A4",
      }

      // Imprimir
      await printWindow.webContents.print(printOptions)

      // Fechar janela temporária
      printWindow.close()

      console.log("✅ OS impressa com sucesso")
      return { success: true }
    } catch (error) {
      console.error("❌ Erro na impressão:", error)
      return { success: false, error: error.message }
    }
  }

  // Gerar PDF da OS
  async generatePDF(mainWindow, vendaData) {
    let pdfWindow = null
    try {
      console.log("📄 Iniciando geração de PDF da OS #" + vendaData.id)

      // Garantir que o diretório existe
      await this.ensureDirectories()

      // ✅ PROCESSAR ID CORRETAMENTE PARA O NOME DO ARQUIVO
      const vendaId = typeof vendaData.id === "number" ? vendaData.id : Number.parseInt(String(vendaData.id), 10)

      if (isNaN(vendaId) || vendaId <= 0) {
        throw new Error(`ID da venda inválido: ${vendaData.id}`)
      }

      // Nome do arquivo padrão
      const defaultFileName = `OS_${vendaId}_${vendaData.cliente.nome.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`
      const defaultPath = path.join(this.outputPath, defaultFileName)

      console.log("📁 Caminho padrão:", defaultPath)

      // Solicitar local para salvar
      const result = await dialog.showSaveDialog(mainWindow, {
        title: "Salvar Ordem de Serviço",
        defaultPath: defaultPath,
        filters: [
          { name: "PDF Files", extensions: ["pdf"] },
          { name: "All Files", extensions: ["*"] },
        ],
        properties: ["createDirectory"],
      })

      console.log("💾 Resultado do diálogo:", result)

      if (result.canceled) {
        console.log("❌ Operação cancelada pelo usuário")
        return { success: false, error: "Operação cancelada pelo usuário" }
      }

      if (!result.filePath) {
        console.log("❌ Caminho do arquivo não fornecido")
        return { success: false, error: "Caminho do arquivo não fornecido" }
      }

      const html = this.generateOSHTML(vendaData)
      console.log("📝 HTML gerado, tamanho:", html.length)

      // Criar janela temporária para gerar PDF
      pdfWindow = new BrowserWindow({
        width: 800,
        height: 1200,
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          webSecurity: false,
        },
      })

      console.log("🪟 Janela PDF criada")

      // Carregar HTML
      await pdfWindow.loadURL("about:blank")
      console.log("📄 Página em branco carregada")

      // Inserir HTML diretamente
      await pdfWindow.webContents.executeJavaScript(`
        document.open();
        document.write(\`${html.replace(/`/g, "\\`").replace(/\$/g, "\\$")}\`);
        document.close();
      `)

      console.log("📄 HTML inserido via JavaScript")

      // Aguardar renderização
      await new Promise((resolve) => setTimeout(resolve, 3000))
      console.log("⏱️ Aguardou 3 segundos para renderização")

      console.log("🔄 Gerando PDF...")

      // Gerar PDF
      const pdfData = await pdfWindow.webContents.printToPDF({
        printBackground: true,
        landscape: false,
        format: "A4",
        margin: {
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
        },
        preferCSSPageSize: true,
        displayHeaderFooter: false,
      })

      console.log("📄 PDF gerado, tamanho:", pdfData.length, "bytes")

      if (pdfData.length === 0) {
        throw new Error("PDF gerado está vazio")
      }

      // Garantir que o diretório do arquivo existe
      const fileDir = path.dirname(result.filePath)
      await fs.mkdir(fileDir, { recursive: true })

      // Salvar arquivo
      await fs.writeFile(result.filePath, pdfData)
      console.log("💾 Arquivo salvo em:", result.filePath)

      // Verificar se o arquivo foi realmente criado
      try {
        const stats = await fs.stat(result.filePath)
        console.log("✅ Arquivo verificado, tamanho:", stats.size, "bytes")
        if (stats.size === 0) {
          throw new Error("Arquivo PDF salvo está vazio")
        }
      } catch (statError) {
        console.error("❌ Erro ao verificar arquivos:", statError)
        throw new Error("Arquivo não foi criado corretamente")
      }

      // Fechar janela temporária
      if (pdfWindow) {
        pdfWindow.close()
        pdfWindow = null
      }

      console.log("✅ PDF gerado com sucesso:", result.filePath)
      return {
        success: true,
        filePath: result.filePath,
        fileName: path.basename(result.filePath),
      }
    } catch (error) {
      console.error("❌ Erro ao gerar PDF:", error)
      // Fechar janela em caso de erro
      if (pdfWindow) {
        try {
          pdfWindow.close()
        } catch (closeError) {
          console.error("❌ Erro ao fechar janela:", closeError)
        }
      }

      return { success: false, error: error.message }
    }
  }

  // Listar OSs salvas
  async listSavedOS() {
    try {
      await this.ensureDirectories()
      const files = await fs.readdir(this.outputPath)
      const osFiles = []

      for (const file of files) {
        if (file.startsWith("OS_") && file.endsWith(".pdf")) {
          try {
            const filePath = path.join(this.outputPath, file)
            const stats = await fs.stat(filePath)
            osFiles.push({
              name: file,
              path: filePath,
              created: stats.birthtime.toISOString(),
              size: stats.size,
            })
          } catch (statError) {
            console.error("❌ Erro ao obter stats do arquivo:", file, statError)
          }
        }
      }

      // Ordenar por data de criação (mais recente primeiro)
      osFiles.sort((a, b) => new Date(b.created) - new Date(a.created))

      return osFiles
    } catch (error) {
      console.error("❌ Erro ao listar OSs:", error)
      return []
    }
  }

  // Abrir pasta de OSs
  async openOSFolder() {
    const { shell } = require("electron")
    try {
      await this.ensureDirectories()
      await shell.openPath(this.outputPath)
      return { success: true }
    } catch (error) {
      console.error("❌ Erro ao abrir pasta:", error)
      return { success: false, error: error.message }
    }
  }

  // Verificar se um arquivo PDF existe
  async checkPDFExists(filePath) {
    try {
      const stats = await fs.stat(filePath)
      return { exists: true, size: stats.size }
    } catch (error) {
      return { exists: false }
    }
  }
}

module.exports = OSManager
