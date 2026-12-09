"use client"

import "./Layout.css"
import { PedidosHojeCard } from "./PedidosHojeCard"

interface SidebarProps {
  currentPage: string
  onPageChange: (page: string) => void
}

export function Sidebar({ currentPage, onPageChange }: SidebarProps) {
  const navItems = [
    {
      id: "dashboard",
      label: "Estatísticas",
      icon: "dashboard",
    },
    {
      id: "clientes",
      label: "Clientes",
      icon: "clientes",
    },
    {
      id: "produtos",
      label: "Produtos",
      icon: "produtos",
    },
    {
      id: "vendas",
      label: "Vendas",
      icon: "vendas",
    },
    {
      id: "relatorios",
      label: "Relatórios",
      icon: "relatorios",
    },
    {
      id: "sync",
      label: "Nuvem",
      icon: "sync",
    },
  ]

  return (
    <aside className="sidebar">
      <div className="status-indicator" title="Sistema Online"></div>

      <div className="logo">
        <br />
        ADELPLAST
        <br />
        SISTEMA
        <div className="logo-description">Sacolas recuperadas</div>
      </div>

      <PedidosHojeCard />

      <nav className="nav-buttons">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`nav-button ${currentPage === item.id ? "active" : ""}`}
            onClick={() => onPageChange(item.id)}
          >
            <span className={`nav-button-icon ${item.icon}`}></span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-footer-text">v1.0.0 • Sistema ERP</div>
      </div>
    </aside>
  )
}
