import type { Produto } from "../common/types"
import { formatarQuantidade } from "../common/quantidade"

interface NotificationPanelProps {
  produtosBaixoEstoque: Produto[]
}

export function NotificationPanel({ produtosBaixoEstoque }: NotificationPanelProps) {
  const notifications = [
    ...produtosBaixoEstoque.map((produto) => ({
      id: `stock-${produto.id}`,
      type: "warning" as const,
      title: "Estoque Baixo",
      message: `${produto.nome} - ${formatarQuantidade(produto.estoque)} unidades restantes`,
      time: "Agora",
    })),
    {
      id: "welcome",
      type: "info" as const,
      title: "Sistema Online",
      message: "Todos os sistemas funcionando normalmente",
      time: "2 min",
    },
  ]

  return (
    <div className="notification-panel">
      <div className="panel-header">
        <h3>Notificações</h3>
        <span className="notification-count">{notifications.length}</span>
      </div>

      <div className="notifications-list" style={{ overflow: "visible", maxHeight: "none" }}>
        {notifications.length === 0 ? (
          <div className="no-notifications">
            <div className="no-notifications-icon"></div>
            <p>Nenhuma notificação</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <div key={notification.id} className={`notification-item ${notification.type}`}>
              <div className={`notification-icon ${notification.type}`}></div>
              <div className="notification-content">
                <h4 className="notification-title">{notification.title}</h4>
                <p className="notification-message">{notification.message}</p>
              </div>
              <span className="notification-time">{notification.time}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
