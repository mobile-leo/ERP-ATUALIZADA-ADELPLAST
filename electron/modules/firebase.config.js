// Configuração do Firebase usada pelo card "Pedidos de Hoje" da sidebar.
// Edite SOMENTE este arquivo. Valores em Configurações do projeto > Geral, no console do Firebase.
module.exports = {
  // Cole a chave real (começa com "AIza..."). Não use process.env: o app instalado não lê variáveis do v0.
  apiKey: "",
  projectId: "adelson-notifications",
  // Nome da coleção, exatamente como está no Firestore (diferencia maiúsculas de minúsculas)
  colecao: "Contas",
  // Opcional: mostrar só os lembretes de um usuário (campo userId). Deixe vazio para mostrar todos.
  userId: "",
  // Tempo entre atualizações automáticas do card, em segundos
  intervaloSeg: 300,
}
