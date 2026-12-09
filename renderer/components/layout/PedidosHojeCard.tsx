"use client"

import { useCallback, useEffect, useState } from "react"
import "./PedidosHojeCard.css"

interface PedidoAgendado {
  id: string
  titulo: string
  valor: number
}

interface LembretesApi {
  getConfig: () => Promise<{ configurado: boolean; intervaloSeg: number }>
  listarHoje: () => Promise<{ ok: boolean; configurado: boolean; pedidos: PedidoAgendado[]; mensagem?: string }>
  marcarRealizados: (ids: string[]) => Promise<{ ok: boolean; atualizados?: number; mensagem?: string }>
}

const MAX_NOMES_VISIVEIS = 3

const obterApi = () => (window as unknown as { electronAPI?: { lembretes?: LembretesApi } }).electronAPI?.lembretes

const formatarMoeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

export function PedidosHojeCard() {
  const [pedidos, setPedidos] = useState<PedidoAgendado[]>([])
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const resposta = await obterApi()?.listarHoje()
      if (resposta?.ok) {
        setPedidos(resposta.pedidos)
      }
    } catch (error) {
      console.error("Não foi possível carregar os pedidos de hoje:", error)
    }
  }, [])

  useEffect(() => {
    let temporizador: ReturnType<typeof setInterval> | undefined
    let cancelado = false

    const iniciar = async () => {
      const config = await obterApi()?.getConfig()
      if (cancelado || !config?.configurado) return

      await carregar()
      if (cancelado) return
      temporizador = setInterval(carregar, Math.max(30, config.intervaloSeg) * 1000)
    }

    iniciar().catch((error) => console.error("Falha ao iniciar lembretes:", error))

    return () => {
      cancelado = true
      if (temporizador) clearInterval(temporizador)
    }
  }, [carregar])

  const handleConcluir = async () => {
    setSalvando(true)
    try {
      const resposta = await obterApi()?.marcarRealizados(pedidos.map((pedido) => pedido.id))
      if (!resposta?.ok) {
        window.showToast?.("Pedidos de hoje", resposta?.mensagem || "Não foi possível atualizar os pedidos", "error")
      }
    } finally {
      setSalvando(false)
      await carregar()
    }
  }

  if (pedidos.length === 0) return null

  const total = pedidos.reduce((soma, pedido) => soma + pedido.valor, 0)
  const visiveis = pedidos.slice(0, MAX_NOMES_VISIVEIS)
  const ocultos = pedidos.length - visiveis.length

  return (
    <section className="pedidos-hoje" aria-label="Pedidos de hoje">
      <header className="pedidos-hoje-header">
        <span className="pedidos-hoje-icone" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div>
          <div className="pedidos-hoje-titulo">Pedidos de Hoje</div>
          <div className="pedidos-hoje-subtitulo">
            {pedidos.length} {pedidos.length === 1 ? "pedido agendado" : "pedidos agendados"}
          </div>
        </div>
      </header>

      <div className="pedidos-hoje-resumo">
        <div>
          <strong>{pedidos.length}</strong>
          <span>Pendentes</span>
        </div>
        <div>
          <strong>{formatarMoeda(total)}</strong>
          <span>Valor total</span>
        </div>
      </div>

      <ul className="pedidos-hoje-lista">
        {visiveis.map((pedido) => (
          <li key={pedido.id}>
            <span className="pedidos-hoje-nome" title={pedido.titulo}>
              {pedido.titulo || "Sem título"}
            </span>
            <span className="pedidos-hoje-selo">Pendente</span>
          </li>
        ))}
        {ocultos > 0 && <li className="pedidos-hoje-mais">+{ocultos} outros</li>}
      </ul>

      <button type="button" className="pedidos-hoje-botao" onClick={handleConcluir} disabled={salvando}>
        {salvando ? "Salvando..." : "Já realizei os pedidos"}
      </button>
    </section>
  )
}
