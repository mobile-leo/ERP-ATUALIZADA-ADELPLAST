import type React from "react"
import { Sidebar } from "./Sidebar"

interface LayoutProps {
  currentPage: string
  onPageChange: (page: string) => void
  children: React.ReactNode
}

export function Layout({ currentPage, onPageChange, children }: LayoutProps) {
  return (
    <div className="app-container">
      <Sidebar currentPage={currentPage} onPageChange={onPageChange} />
      <main className="main-content">{children}</main>
    </div>
  )
}
