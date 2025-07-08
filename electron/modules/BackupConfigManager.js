const { dialog, BrowserWindow } = require("electron")

class BackupConfigManager {
  constructor(backupScheduler) {
    this.scheduler = backupScheduler
  }

  // Mostrar diálogo de configuração
  async showConfigDialog(mainWindow) {
    const status = this.scheduler.getStatus()
    const config = status.config

    // Formatar horário para exibição
    const timeDisplay = this.formatTimeDisplay(config.backupTime)
    const nextBackupFormatted = status.nextBackupTime.toLocaleString("pt-BR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })

    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Configurações de Backup Automático",
      message: "⚙️ Configurar Backup Automático",
      detail: `Configurações Atuais:

🔄 Backup Automático: ${config.autoBackup ? "✅ Ativado" : "❌ Desativado"}
⏰ Horário: ${timeDisplay}
📅 Frequência: ${this.getIntervalLabel(config.backupInterval)}
📦 Máximo de Backups: ${config.maxBackups}
🔔 Notificações: ${config.notifySuccess ? "✅" : "❌"}

Status: ${status.isRunning ? "🟢 Executando" : "🔴 Parado"}
Próximo Backup: ${nextBackupFormatted}

O que deseja fazer?`,
      buttons: [
        "Fechar",
        "⚙️ Alterar Configurações",
        "🔄 Ativar/Desativar",
        "📅 Alterar Frequência",
        "⏰ Alterar Horário",
        "🔧 Backup Agora",
      ],
      defaultId: 0,
    })

    switch (result.response) {
      case 1: // Alterar Configurações
        await this.showAdvancedConfig(mainWindow)
        break
      case 2: // Ativar/Desativar
        await this.toggleAutoBackup(mainWindow)
        break
      case 3: // Alterar Frequência
        await this.changeBackupInterval(mainWindow)
        break
      case 4: // Alterar Horário
        await this.changeBackupTime(mainWindow)
        break
      case 5: // Backup Agora
        await this.forceBackupNow(mainWindow)
        break
    }
  }

  // Alterar frequência do backup
  async changeBackupInterval(mainWindow) {
    const config = this.scheduler.getStatus().config

    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Frequência do Backup",
      message: "Escolha a frequência do backup automático:",
      detail: `Frequência atual: ${this.getIntervalLabel(config.backupInterval)}

📅 Diário: Backup todos os dias no horário configurado
📅 Semanal: Backup uma vez por semana
📅 Mensal: Backup uma vez por mês`,
      buttons: ["Cancelar", "📅 Diário", "📅 Semanal", "📅 Mensal"],
      defaultId: 1,
      cancelId: 0,
    })

    const intervals = ["", "daily", "weekly", "monthly"]

    if (result.response > 0) {
      const newInterval = intervals[result.response]

      // Se escolheu semanal, perguntar o dia da semana
      if (newInterval === "weekly") {
        await this.selectWeeklyDay(mainWindow, newInterval)
      }
      // Se escolheu mensal, perguntar o dia do mês
      else if (newInterval === "monthly") {
        await this.selectMonthlyDay(mainWindow, newInterval)
      }
      // Se escolheu diário, aplicar diretamente
      else {
        await this.scheduler.updateConfig({ backupInterval: newInterval })

        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Frequência Alterada",
          message: `Frequência do backup alterada para ${this.getIntervalLabel(newInterval)}`,
          detail: "O próximo backup será agendado conforme a nova frequência.",
          buttons: ["OK"],
        })
      }
    }
  }

  // Selecionar dia da semana para backup semanal
  async selectWeeklyDay(mainWindow, interval) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Dia da Semana",
      message: "Em qual dia da semana fazer o backup?",
      buttons: ["Cancelar", "🌙 Domingo", "📅 Segunda", "📅 Terça", "📅 Quarta", "📅 Quinta", "📅 Sexta", "📅 Sábado"],
      defaultId: 2, // Segunda-feira como padrão
      cancelId: 0,
    })

    if (result.response > 0) {
      const weeklyDay = result.response - 1 // 0 = Domingo, 1 = Segunda, etc.
      const dayNames = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]

      await this.scheduler.updateConfig({
        backupInterval: interval,
        weeklyDay: weeklyDay,
      })

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "✅ Backup Semanal Configurado",
        message: `Backup semanal configurado para ${dayNames[weeklyDay]}`,
        detail: "O backup será executado toda semana no dia e horário configurados.",
        buttons: ["OK"],
      })
    }
  }

  // Selecionar dia do mês para backup mensal
  async selectMonthlyDay(mainWindow, interval) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Dia do Mês",
      message: "Em qual dia do mês fazer o backup?",
      detail: "Escolha um dia entre 1 e 28 para evitar problemas com meses que têm menos dias.",
      buttons: [
        "Cancelar",
        "📅 Dia 1",
        "📅 Dia 5",
        "📅 Dia 10",
        "📅 Dia 15",
        "📅 Dia 20",
        "📅 Dia 25",
        "⚙️ Personalizado",
      ],
      defaultId: 1,
      cancelId: 0,
    })

    const days = [0, 1, 5, 10, 15, 20, 25]

    if (result.response > 0 && result.response < 7) {
      const monthlyDay = days[result.response]

      await this.scheduler.updateConfig({
        backupInterval: interval,
        monthlyDay: monthlyDay,
      })

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "✅ Backup Mensal Configurado",
        message: `Backup mensal configurado para o dia ${monthlyDay}`,
        detail: "O backup será executado todo mês no dia e horário configurados.",
        buttons: ["OK"],
      })
    } else if (result.response === 7) {
      // Dia personalizado
      const customDay = await this.showCustomDayInput(mainWindow)
      if (customDay && customDay >= 1 && customDay <= 28) {
        await this.scheduler.updateConfig({
          backupInterval: interval,
          monthlyDay: customDay,
        })

        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "✅ Backup Mensal Personalizado",
          message: `Backup mensal configurado para o dia ${customDay}`,
          detail: "O backup será executado todo mês no dia e horário configurados.",
          buttons: ["OK"],
        })
      }
    }
  }

  // Mostrar input para dia personalizado
  async showCustomDayInput(mainWindow) {
    return new Promise((resolve) => {
      const inputWindow = new BrowserWindow({
        width: 500,
        height: 400,
        parent: mainWindow,
        modal: true,
        show: false,
        resizable: false,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
        },
        title: "Dia Personalizado",
      })

      const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            padding: 30px;
            margin: 0;
            background: #f5f5f5;
          }
          .container {
            background: white;
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            text-align: center;
          }
          h3 { margin: 0 0 20px 0; color: #333; }
          .day-input {
            width: 80px;
            padding: 12px;
            font-size: 18px;
            border: 2px solid #ddd;
            border-radius: 8px;
            text-align: center;
            margin: 20px 0;
          }
          .day-input:focus {
            border-color: #007acc;
            outline: none;
          }
          .info {
            background: #f0f8ff;
            padding: 15px;
            border-radius: 8px;
            margin: 15px 0;
            font-size: 14px;
            color: #666;
          }
          .buttons { 
            display: flex;
            gap: 10px;
            justify-content: center;
            margin-top: 20px;
          }
          button { 
            padding: 10px 20px;
            border: none;
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
          }
          .cancel { background: #ddd; color: #666; }
          .ok { background: #007acc; color: white; }
          .error { color: #e74c3c; font-size: 12px; margin-top: 10px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h3>📅 Escolher Dia do Mês</h3>
          <p>Digite o dia do mês para o backup:</p>
          
          <input type="number" id="dayInput" class="day-input" min="1" max="28" placeholder="1" value="1">
          
          <div class="info">
            <strong>Dica:</strong> Use dias entre 1 e 28 para garantir que o backup funcione em todos os meses.
          </div>
          
          <div id="error" class="error" style="display: none;"></div>
          
          <div class="buttons">
            <button class="cancel" onclick="cancel()">Cancelar</button>
            <button class="ok" onclick="confirm()">Confirmar</button>
          </div>
        </div>
        
        <script>
          const { ipcRenderer } = require('electron');
          
          const dayInput = document.getElementById('dayInput');
          const errorDiv = document.getElementById('error');
          
          dayInput.focus();
          dayInput.select();
          
          function validateDay() {
            const day = parseInt(dayInput.value);
            errorDiv.style.display = 'none';
            
            if (isNaN(day) || day < 1 || day > 28) {
              errorDiv.textContent = 'Digite um dia entre 1 e 28';
              errorDiv.style.display = 'block';
              return false;
            }
            
            return true;
          }
          
          dayInput.addEventListener('input', validateDay);
          
          dayInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
              confirm();
            }
          });
          
          function cancel() {
            ipcRenderer.send('day-input-result', null);
          }
          
          function confirm() {
            if (validateDay()) {
              const day = parseInt(dayInput.value);
              ipcRenderer.send('day-input-result', day);
            }
          }
        </script>
      </body>
      </html>
    `

      inputWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html))

      inputWindow.once("ready-to-show", () => {
        inputWindow.show()
      })

      // Aguardar resultado
      const resultHandler = (event, result) => {
        inputWindow.close()
        resolve(result)
      }

      const { ipcMain } = require("electron")
      ipcMain.once("day-input-result", resultHandler)

      inputWindow.on("closed", () => {
        ipcMain.removeListener("day-input-result", resultHandler)
        resolve(null)
      })
    })
  }

  // Alternar backup automático
  async toggleAutoBackup(mainWindow) {
    const currentStatus = this.scheduler.getStatus().config.autoBackup
    const newStatus = !currentStatus

    await this.scheduler.updateConfig({ autoBackup: newStatus })

    dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Backup Automático",
      message: `Backup automático ${newStatus ? "ativado" : "desativado"}!`,
      detail: newStatus
        ? "Os backups serão executados automaticamente conforme a frequência configurada."
        : "Os backups automáticos foram desativados. Você pode criar backups manualmente.",
      buttons: ["OK"],
    })
  }

  // Alterar horário do backup
  async changeBackupTime(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Horário do Backup",
      message: "Escolha o horário para backup automático:",
      buttons: [
        "Cancelar",
        "🌙 02:00 (Madrugada)",
        "🌅 06:00 (Manhã)",
        "🌆 18:00 (Noite)",
        "🌃 22:00 (Noite)",
        "⚙️ Personalizado",
      ],
      defaultId: 1,
      cancelId: 0,
    })

    const times = ["", "02:00", "06:00", "18:00", "22:00"]

    if (result.response > 0 && result.response < 5) {
      const newTime = times[result.response]
      await this.scheduler.updateConfig({ backupTime: newTime })

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Horário Alterado",
        message: `Horário do backup alterado para ${newTime}`,
        detail: "O próximo backup será executado no novo horário.",
        buttons: ["OK"],
      })
    } else if (result.response === 5) {
      // Horário personalizado
      const customTime = await this.showCustomTimeInput(mainWindow)
      if (customTime) {
        await this.scheduler.updateConfig({ backupTime: customTime })

        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "✅ Horário Personalizado Configurado",
          message: `Horário do backup alterado para ${customTime}`,
          detail: `O próximo backup será executado às ${customTime} conforme a frequência configurada.`,
          buttons: ["OK"],
        })
      }
    }
  }

  // Mostrar input customizado para horário
  async showCustomTimeInput(parentWindow) {
    return new Promise((resolve) => {
      const inputWindow = new BrowserWindow({
        width: 800,
        height: 600,
        parent: parentWindow,
        modal: true,
        show: false,
        resizable: false,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
        },
        title: "Horário Personalizado",
      })

      const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            padding: 0;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            overflow: hidden;
          }
          .container {
            background: white;
            margin: 20px;
            padding: 30px;
            border-radius: 16px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.15);
            text-align: center;
          }
          h3 { 
            margin: 0 0 20px 0; 
            color: #2d3748;
            font-size: 20px;
            font-weight: 700;
          }
          .subtitle {
            color: #718096;
            margin-bottom: 25px;
            font-size: 14px;
          }
          .time-input-container {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 15px;
            margin: 25px 0;
          }
          .time-input {
            width: 80px;
            padding: 12px;
            font-size: 18px;
            font-weight: 600;
            border: 2px solid #e2e8f0;
            border-radius: 12px;
            text-align: center;
            transition: all 0.3s ease;
            background: #f8fafc;
          }
          .time-input:focus {
            border-color: #667eea;
            outline: none;
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
            background: white;
          }
          .time-separator {
            font-size: 24px;
            font-weight: bold;
            color: #4a5568;
          }
          .examples {
            background: #f7fafc;
            padding: 15px;
            border-radius: 8px;
            margin: 20px 0;
            font-size: 13px;
            color: #4a5568;
          }
          .examples strong {
            color: #2d3748;
          }
          .buttons { 
            display: flex;
            gap: 12px;
            justify-content: center;
            margin-top: 25px;
          }
          button { 
            padding: 12px 24px;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 600;
            transition: all 0.3s ease;
            min-width: 100px;
          }
          .cancel { 
            background: #e2e8f0; 
            color: #4a5568;
          }
          .cancel:hover {
            background: #cbd5e1;
            transform: translateY(-1px);
          }
          .ok { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
          }
          .ok:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);
          }
          .ok:disabled {
            opacity: 0.6;
            cursor: not-allowed;
            transform: none;
          }
          .error {
            color: #e53e3e;
            font-size: 12px;
            margin-top: 8px;
            font-weight: 500;
          }
          .icon {
            font-size: 32px;
            margin-bottom: 15px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">⏰</div>
          <h3>Configurar Horário Personalizado</h3>
          <p class="subtitle">Digite o horário desejado para o backup automático</p>
          
          <div class="time-input-container">
            <input type="number" id="hours" class="time-input" min="0" max="23" placeholder="00" maxlength="2">
            <span class="time-separator">:</span>
            <input type="number" id="minutes" class="time-input" min="0" max="59" placeholder="00" maxlength="2">
          </div>
          
          <div class="examples">
            <strong>Exemplos:</strong><br>
            🌙 02:00 - Madrugada (recomendado)<br>
            🌅 06:30 - Início da manhã<br>
            🌆 18:15 - Final do dia<br>
            🌃 23:45 - Final da noite
          </div>
          
          <div id="error" class="error" style="display: none;"></div>
          
          <div class="buttons">
            <button class="cancel" onclick="cancel()">❌ Cancelar</button>
            <button class="ok" onclick="confirm()" id="confirmBtn">✅ Confirmar</button>
          </div>
        </div>
        
        <script>
          const { ipcRenderer } = require('electron');
          
          const hoursInput = document.getElementById('hours');
          const minutesInput = document.getElementById('minutes');
          const errorDiv = document.getElementById('error');
          const confirmBtn = document.getElementById('confirmBtn');
          
          // Auto-focus no campo de horas
          hoursInput.focus();
          
          // Formatação automática
          function formatInput(input, max) {
            let value = parseInt(input.value) || 0;
            if (value > max) value = max;
            if (value < 0) value = 0;
            input.value = value.toString().padStart(2, '0');
          }
          
          // Validação em tempo real
          function validateTime() {
            const hours = parseInt(hoursInput.value) || 0;
            const minutes = parseInt(minutesInput.value) || 0;
            
            errorDiv.style.display = 'none';
            confirmBtn.disabled = false;
            
            if (hours < 0 || hours > 23) {
              showError('Horas devem estar entre 00 e 23');
              return false;
            }
            
            if (minutes < 0 || minutes > 59) {
              showError('Minutos devem estar entre 00 e 59');
              return false;
            }
            
            return true;
          }
          
          function showError(message) {
            errorDiv.textContent = message;
            errorDiv.style.display = 'block';
            confirmBtn.disabled = true;
          }
          
          // Event listeners
          hoursInput.addEventListener('input', function() {
            formatInput(this, 23);
            validateTime();
          });
          
          minutesInput.addEventListener('input', function() {
            formatInput(this, 59);
            validateTime();
          });
          
          // Navegação com Tab e Enter
          hoursInput.addEventListener('keydown', function(e) {
            if (e.key === 'Tab' || e.key === 'Enter') {
              e.preventDefault();
              minutesInput.focus();
              minutesInput.select();
            }
          });
          
          minutesInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (validateTime()) {
                confirm();
              }
            }
          });
          
          function cancel() {
            ipcRenderer.send('time-input-result', null);
          }
          
          function confirm() {
            if (!validateTime()) return;
            
            const hours = hoursInput.value.padStart(2, '0');
            const minutes = minutesInput.value.padStart(2, '0');
            const timeString = hours + ':' + minutes;
            
            ipcRenderer.send('time-input-result', timeString);
          }
          
          // Validação inicial
          validateTime();
        </script>
      </body>
      </html>
    `

      inputWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html))

      inputWindow.once("ready-to-show", () => {
        inputWindow.show()
      })

      // Aguardar resultado
      const resultHandler = (event, result) => {
        inputWindow.close()
        resolve(result)
      }

      const { ipcMain } = require("electron")
      ipcMain.once("time-input-result", resultHandler)

      inputWindow.on("closed", () => {
        ipcMain.removeListener("time-input-result", resultHandler)
        resolve(null)
      })
    })
  }

  // Forçar backup agora
  async forceBackupNow(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Backup Manual",
      message: "Deseja criar um backup agora?",
      detail: "Esta ação criará um backup imediatamente, independente do agendamento automático.",
      buttons: ["Cancelar", "✅ Sim, Criar Backup"],
      defaultId: 1,
      cancelId: 0,
    })

    if (result.response === 1) {
      try {
        const backupResult = await this.scheduler.forceBackup()

        if (backupResult) {
          dialog.showMessageBox(mainWindow, {
            type: "info",
            title: "✅ Backup Criado",
            message: "Backup manual criado com sucesso!",
            detail: "O backup foi salvo na pasta de backups.",
            buttons: ["OK"],
          })
        }
      } catch (error) {
        dialog.showErrorBox("Erro no Backup", `Falha ao criar backup: ${error.message}`)
      }
    }
  }

  // Configurações avançadas
  async showAdvancedConfig(mainWindow) {
    const config = this.scheduler.getStatus().config

    const result = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Configurações Avançadas",
      message: "⚙️ Configurações Avançadas de Backup",
      detail: `Configurações Atuais:

📦 Máximo de Backups: ${config.maxBackups}
🔔 Notificar Sucesso: ${config.notifySuccess ? "Sim" : "Não"}
❌ Notificar Erros: ${config.notifyErrors ? "Sim" : "Não"}
🔄 Tentativas de Retry: ${config.retryAttempts}
⏱️ Intervalo entre Tentativas: ${config.retryDelay / 1000}s

O que deseja alterar?`,
      buttons: ["Voltar", "📦 Máximo de Backups", "🔔 Notificações", "🔄 Configurar Retry", "🔧 Restaurar Padrões"],
      defaultId: 0,
    })

    switch (result.response) {
      case 1: // Máximo de backups
        await this.changeMaxBackups(mainWindow)
        break
      case 2: // Notificações
        await this.toggleNotifications(mainWindow)
        break
      case 3: // Retry
        await this.configureRetry(mainWindow)
        break
      case 4: // Restaurar padrões
        await this.resetToDefaults(mainWindow)
        break
    }
  }

  // Alterar máximo de backups
  async changeMaxBackups(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Máximo de Backups",
      message: "Quantos backups manter?",
      detail: "Backups mais antigos serão removidos automaticamente.",
      buttons: ["Cancelar", "10", "20", "30", "50", "100"],
      defaultId: 3,
      cancelId: 0,
    })

    const values = [0, 10, 20, 30, 50, 100]

    if (result.response > 0) {
      const maxBackups = values[result.response]
      await this.scheduler.updateConfig({ maxBackups })

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Configuração Alterada",
        message: `Máximo de backups alterado para ${maxBackups}`,
        buttons: ["OK"],
      })
    }
  }

  // Alternar notificações
  async toggleNotifications(mainWindow) {
    const config = this.scheduler.getStatus().config

    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Configurar Notificações",
      message: "Configurar notificações de backup:",
      detail: `Atual:
🔔 Notificar Sucesso: ${config.notifySuccess ? "Ativado" : "Desativado"}
❌ Notificar Erros: ${config.notifyErrors ? "Ativado" : "Desativado"}`,
      buttons: ["Cancelar", "🔔 Alternar Sucesso", "❌ Alternar Erros", "✅ Ativar Todas", "❌ Desativar Todas"],
      defaultId: 0,
      cancelId: 0,
    })

    switch (result.response) {
      case 1: // Alternar sucesso
        await this.scheduler.updateConfig({ notifySuccess: !config.notifySuccess })
        break
      case 2: // Alternar erros
        await this.scheduler.updateConfig({ notifyErrors: !config.notifyErrors })
        break
      case 3: // Ativar todas
        await this.scheduler.updateConfig({ notifySuccess: true, notifyErrors: true })
        break
      case 4: // Desativar todas
        await this.scheduler.updateConfig({ notifySuccess: false, notifyErrors: false })
        break
    }

    if (result.response > 0) {
      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Notificações Configuradas",
        message: "Configurações de notificação atualizadas!",
        buttons: ["OK"],
      })
    }
  }

  // Configurar retry
  async configureRetry(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Configurar Tentativas",
      message: "Quantas tentativas em caso de falha?",
      buttons: ["Cancelar", "1", "3", "5", "10"],
      defaultId: 2,
      cancelId: 0,
    })

    const values = [0, 1, 3, 5, 10]

    if (result.response > 0) {
      const retryAttempts = values[result.response]
      await this.scheduler.updateConfig({ retryAttempts })

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Configuração Alterada",
        message: `Tentativas de retry alteradas para ${retryAttempts}`,
        buttons: ["OK"],
      })
    }
  }

  // Restaurar configurações padrão
  async resetToDefaults(mainWindow) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Restaurar Padrões",
      message: "Deseja restaurar as configurações padrão?",
      detail: "Esta ação irá resetar todas as configurações de backup para os valores padrão.",
      buttons: ["Cancelar", "✅ Sim, Restaurar"],
      defaultId: 0,
      cancelId: 0,
    })

    if (result.response === 1) {
      const defaultConfig = {
        autoBackup: true,
        backupTime: "16:50",
        backupInterval: "weekly",
        maxBackups: 10,
        notifySuccess: true,
        notifyErrors: true,
        retryAttempts: 3,
        retryDelay: 5 * 60 * 1000,
        weeklyDay: 5,
        monthlyDay: 1,
      }

      await this.scheduler.updateConfig(defaultConfig)

      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "✅ Configurações Restauradas",
        message: "Configurações padrão restauradas com sucesso!",
        buttons: ["OK"],
      })
    }
  }

  // Validar formato de horário
  validateTimeFormat(timeString) {
    if (!timeString || typeof timeString !== "string") {
      return false
    }

    const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5]?[0-9])$/
    return timeRegex.test(timeString)
  }

  // Formatar horário para exibição
  formatTimeDisplay(timeString) {
    if (!this.scheduler.validateTimeFormat(timeString)) {
      return "⚠️ Horário inválido"
    }

    const [hours, minutes] = timeString.split(":").map(Number)

    // Determinar período do dia
    let period = ""
    if (hours >= 0 && hours < 6) {
      period = "🌙 Madrugada"
    } else if (hours >= 6 && hours < 12) {
      period = "🌅 Manhã"
    } else if (hours >= 12 && hours < 18) {
      period = "☀️ Tarde"
    } else {
      period = "🌆 Noite"
    }

    return `${timeString} (${period})`
  }

  // Utilitários
  getIntervalLabel(interval) {
    switch (interval) {
      case "daily":
        return "📅 Diário"
      case "weekly":
        return "📅 Semanal"
      case "monthly":
        return "📅 Mensal"
      default:
        return "Personalizado"
    }
  }
}

module.exports = BackupConfigManager
