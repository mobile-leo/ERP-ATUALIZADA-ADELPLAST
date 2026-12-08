const { Notification } = require("electron")
const database = require("../database/database")
const fs = require("fs").promises
const path = require("path")

class BackupScheduler {
  constructor() {
    this.scheduledBackups = new Map()
    this.config = {
      autoBackup: true,
      backupTime: "16:50", // HH:MM format
      backupInterval: "weekly", // daily, weekly, monthly
      maxBackups: 10,
      notifySuccess: true,
      notifyErrors: true,
      retryAttempts: 3,
      retryDelay: 5 * 60 * 1000, // 5 minutos
      weeklyDay: 5, // 1 = Segunda-feira, 0 = Domingo
      monthlyDay: 1, // Dia do mês (1-28)
    }
    this.configPath = null
    this.isRunning = false
  }

  // Inicializar o agendador
  async initialize() {
    try {
      // Definir caminho do arquivo de configuração
      const { app } = require("electron")
      const userDataPath = app.getPath("userData")
      this.configPath = path.join(userDataPath, "backup-config.json")

      // Carregar configurações salvas
      await this.loadConfig()

      // Iniciar agendamento se habilitado
      if (this.config.autoBackup) {
        await this.startScheduler()
      }

      console.log("✅ Backup Scheduler initialized")
      console.log("📋 Config:", this.config)
    } catch (error) {
      console.error("❌ Error initializing BackupScheduler:", error)
    }
  }

  // Carregar configurações do arquivo
  async loadConfig() {
    try {
      const configData = await fs.readFile(this.configPath, "utf8")
      const savedConfig = JSON.parse(configData)

      // Mesclar com configurações padrão
      this.config = { ...this.config, ...savedConfig }
      console.log("📁 Backup config loaded from file")
    } catch (error) {
      // Arquivo não existe ou erro de leitura - usar configurações padrão
      console.log("📝 Using default backup config")
      await this.saveConfig()
    }
  }

  // Salvar configurações no arquivo
  async saveConfig() {
    try {
      await fs.writeFile(this.configPath, JSON.stringify(this.config, null, 2))
      console.log("💾 Backup config saved")
    } catch (error) {
      console.error("❌ Error saving backup config:", error)
    }
  }

  // Iniciar o agendador
  async startScheduler() {
    if (this.isRunning) {
      console.log("⚠️ Backup scheduler already running")
      return
    }

    this.isRunning = true
    console.log("🚀 Starting backup scheduler...")

    // Agendar próximo backup
    await this.scheduleNextBackup()

    // Verificar backups perdidos (se o app ficou fechado)
    await this.checkMissedBackups()
  }

  // Parar o agendador
  stopScheduler() {
    this.isRunning = false

    // Cancelar todos os timeouts agendados
    for (const [id, timeoutId] of this.scheduledBackups) {
      clearTimeout(timeoutId)
      console.log(`🗑️ Cancelled scheduled backup: ${id}`)
    }

    this.scheduledBackups.clear()
    console.log("⏹️ Backup scheduler stopped")
  }

  // Agendar próximo backup
  async scheduleNextBackup() {
    const nextBackupTime = this.calculateNextBackupTime()
    const now = new Date()
    const msUntilBackup = nextBackupTime.getTime() - now.getTime()

    if (msUntilBackup <= 0) {
      // Se o tempo já passou, executar imediatamente
      await this.executeScheduledBackup()
      return
    }

    const backupId = `auto-${Date.now()}`

    const timeoutId = setTimeout(async () => {
      await this.executeScheduledBackup()
    }, msUntilBackup)

    this.scheduledBackups.set(backupId, timeoutId)

    console.log(`⏰ Next backup scheduled for: ${nextBackupTime.toLocaleString("pt-BR")}`)
    console.log(`⏱️ Time until backup: ${this.formatDuration(msUntilBackup)}`)
  }

  // Calcular próximo horário de backup
  calculateNextBackupTime() {
    const now = new Date()

    // Validar formato do horário
    if (!this.validateTimeFormat(this.config.backupTime)) {
      console.warn(`⚠️ Invalid backup time format: ${this.config.backupTime}, using default 02:00`)
      this.config.backupTime = "02:00"
    }

    const [hours, minutes] = this.config.backupTime.split(":").map(Number)

    const nextBackup = new Date()
    nextBackup.setHours(hours, minutes, 0, 0)

    switch (this.config.backupInterval) {
      case "daily":
        // Se o horário já passou hoje, agendar para amanhã
        if (nextBackup <= now) {
          nextBackup.setDate(nextBackup.getDate() + 1)
        }
        break

      case "weekly":
        // Encontrar próximo dia da semana especificado
        const targetWeekday = this.config.weeklyDay || 1 // Default: Segunda-feira
        const currentWeekday = nextBackup.getDay()

        let daysUntilTarget = (targetWeekday - currentWeekday + 7) % 7

        // Se é o mesmo dia da semana mas o horário já passou
        if (daysUntilTarget === 0 && nextBackup <= now) {
          daysUntilTarget = 7
        }

        nextBackup.setDate(nextBackup.getDate() + daysUntilTarget)
        break

      case "monthly":
        // Encontrar próximo dia do mês especificado
        const targetDay = Math.min(this.config.monthlyDay || 1, 28) // Máximo dia 28 para evitar problemas

        nextBackup.setDate(targetDay)

        // Se o dia já passou neste mês ou é hoje mas o horário passou
        if (nextBackup <= now) {
          // Ir para o próximo mês
          nextBackup.setMonth(nextBackup.getMonth() + 1)
          nextBackup.setDate(targetDay)
        }
        break

      default:
        // Fallback para diário
        if (nextBackup <= now) {
          nextBackup.setDate(nextBackup.getDate() + 1)
        }
    }

    return nextBackup
  }

  // Executar backup agendado
  async executeScheduledBackup() {
    const currentTime = new Date().toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    })

    console.log(`🔄 Executing scheduled backup at ${currentTime}...`)

    let attempt = 0
    let success = false

    while (attempt < this.config.retryAttempts && !success) {
      attempt++

      try {
        console.log(`📦 Backup attempt ${attempt}/${this.config.retryAttempts}`)

        const result = await database.createBackup("automatico")

        if (result.skipped) {
          // Banco sem registros: não é falha, e repetir não adianta
          console.log(`ℹ️ Scheduled backup skipped: ${result.error}`)
          success = true
        } else if (result.success) {
          success = true
          console.log(`✅ Scheduled backup completed successfully: ${result.file}`)

          // Notificar sucesso com horário e frequência
          if (this.config.notifySuccess) {
            const intervalText = this.getIntervalDisplayText()
            this.showNotification(
              "✅ Backup Automático Concluído",
              `Backup ${intervalText} criado às ${currentTime}\nArquivo: ${result.file}\nTamanho: ${(result.size / 1024).toFixed(2)} KB`,
              "info",
            )
          }

          // Limpar backups antigos
          await database.cleanOldBackups(this.config.maxBackups)
        } else {
          throw new Error(result.error)
        }
      } catch (error) {
        console.error(`❌ Backup attempt ${attempt} failed:`, error.message)

        // Se não é a última tentativa, aguardar antes de tentar novamente
        if (attempt < this.config.retryAttempts) {
          console.log(`⏳ Waiting ${this.config.retryDelay / 1000}s before retry...`)
          await this.sleep(this.config.retryDelay)
        } else {
          // Última tentativa falhou - notificar erro
          console.error("❌ All backup attempts failed")

          if (this.config.notifyErrors) {
            const intervalText = this.getIntervalDisplayText()
            this.showNotification(
              "❌ Erro no Backup Automático",
              `Falha no backup ${intervalText} às ${currentTime}\nTentativas: ${this.config.retryAttempts}\nErro: ${error.message}`,
              "error",
            )
          }
        }
      }
    }

    // Agendar próximo backup
    if (this.isRunning) {
      await this.scheduleNextBackup()
    }
  }

  // Verificar backups perdidos
  async checkMissedBackups() {
    try {
      const stats = await database.getStats()

      if (!stats.lastBackup) {
        console.log("📝 No previous backups found")
        return
      }

      const lastBackupDate = new Date(stats.lastBackup.data_backup)
      const now = new Date()
      const hoursSinceLastBackup = (now - lastBackupDate) / (1000 * 60 * 60)

      // Definir limite baseado na frequência
      let hoursLimit = 25 // Default para diário

      switch (this.config.backupInterval) {
        case "weekly":
          hoursLimit = 7 * 24 + 1 // 7 dias + 1 hora
          break
        case "monthly":
          hoursLimit = 31 * 24 + 1 // 31 dias + 1 hora
          break
        default:
          hoursLimit = 25 // 1 dia + 1 hora
      }

      // Se passou do limite, criar um backup agora
      if (hoursSinceLastBackup > hoursLimit) {
        console.log(`⚠️ Last backup was ${hoursSinceLastBackup.toFixed(1)} hours ago - creating backup now`)

        const result = await database.createBackup("recuperacao")

        if (result.success) {
          console.log("✅ Recovery backup created successfully")

          if (this.config.notifySuccess) {
            this.showNotification(
              "Backup de Recuperação",
              "Backup criado para recuperar período sem backups automáticos",
              "info",
            )
          }
        }
      }
    } catch (error) {
      console.error("❌ Error checking missed backups:", error)
    }
  }

  // Mostrar notificação
  showNotification(title, body, type = "info") {
    try {
      const notification = new Notification({
        title,
        body,
        icon: this.getNotificationIcon(type),
        silent: false,
      })

      notification.show()

      // Log da notificação
      console.log(`🔔 Notification: ${title} - ${body}`)
    } catch (error) {
      console.error("❌ Error showing notification:", error)
    }
  }

  // Obter ícone da notificação
  getNotificationIcon(type) {
    // Retornar caminho do ícone baseado no tipo
    // Por enquanto retorna undefined (usa ícone padrão)
    return undefined
  }

  // Utilitários

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  formatDuration(ms) {
    const days = Math.floor(ms / (1000 * 60 * 60 * 24))
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60))

    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`
    }
    return `${hours}h ${minutes}m`
  }

  // Obter texto de exibição do intervalo
  getIntervalDisplayText() {
    switch (this.config.backupInterval) {
      case "daily":
        return "diário"
      case "weekly":
        const weekdays = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
        return `semanal (${weekdays[this.config.weeklyDay || 1]})`
      case "monthly":
        return `mensal (dia ${this.config.monthlyDay || 1})`
      default:
        return "automático"
    }
  }

  // Métodos de configuração

  async updateConfig(newConfig) {
    const oldConfig = { ...this.config }
    this.config = { ...this.config, ...newConfig }

    await this.saveConfig()

    // Reiniciar scheduler se configurações relevantes mudaram
    if (
      oldConfig.autoBackup !== this.config.autoBackup ||
      oldConfig.backupTime !== this.config.backupTime ||
      oldConfig.backupInterval !== this.config.backupInterval ||
      oldConfig.weeklyDay !== this.config.weeklyDay ||
      oldConfig.monthlyDay !== this.config.monthlyDay
    ) {
      this.stopScheduler()

      if (this.config.autoBackup) {
        await this.startScheduler()
      }
    }

    console.log("✅ Backup config updated")
  }

  // Obter status do agendador
  getStatus() {
    const nextBackup = this.calculateNextBackupTime()
    const now = new Date()

    return {
      isRunning: this.isRunning,
      config: this.config,
      nextBackupTime: nextBackup,
      timeUntilNextBackup: nextBackup.getTime() - now.getTime(),
      scheduledBackupsCount: this.scheduledBackups.size,
      intervalDisplayText: this.getIntervalDisplayText(),
    }
  }

  // Forçar backup manual
  async forceBackup() {
    console.log("🔧 Forcing manual backup...")
    return await this.executeScheduledBackup()
  }

  // Cleanup ao sair
  async cleanup() {
    this.stopScheduler()
    await this.saveConfig()
    console.log("🧹 BackupScheduler cleanup completed")
  }

  // Validar formato de horário
  validateTimeFormat(timeString) {
    if (!timeString || typeof timeString !== "string") {
      return false
    }

    const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5]?[0-9])$/
    if (!timeRegex.test(timeString)) {
      return false
    }

    const [hours, minutes] = timeString.split(":").map(Number)
    return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59
  }

  // Formatar horário para exibição
  formatTimeForDisplay(timeString) {
    if (!this.validateTimeFormat(timeString)) {
      return "Horário inválido"
    }

    const [hours, minutes] = timeString.split(":").map(Number)
    const period = hours >= 12 ? "PM" : "AM"
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours

    return `${displayHours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")} ${period} (${timeString})`
  }
}

module.exports = BackupScheduler
