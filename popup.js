class PopupController {
  constructor() {
    this.isRecording = false;
    this.init();
  }

  async init() {
    await this.updateStatus();
    this.bindEvents();
    
    // Update stats periodically while recording
    setInterval(() => {
      if (this.isRecording) {
        this.updateStatus();
      }
    }, 2000);
  }

  bindEvents() {
    document.getElementById('toggleBtn').addEventListener('click', () => {
      this.toggleRecording();
    });

    document.getElementById('exportBtn').addEventListener('click', () => {
      this.exportSpec();
    });

    document.getElementById('clearBtn').addEventListener('click', () => {
      this.clearData();
    });
  }

  async updateStatus() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'status' });
      this.isRecording = response.isRecording;
      
      const statusEl = document.getElementById('status');
      const toggleBtn = document.getElementById('toggleBtn');
      
      if (this.isRecording) {
        statusEl.textContent = 'Recording Active';
        statusEl.className = 'status recording';
        toggleBtn.textContent = 'Stop Recording';
        toggleBtn.className = 'secondary';
      } else {
        statusEl.textContent = 'Recording Stopped';
        statusEl.className = 'status stopped';
        toggleBtn.textContent = 'Start Recording';
        toggleBtn.className = 'primary';
      }
      
      // Update stats
      this.updateStats(response.apiCount || 0, response.requestCount || 0);
    } catch (error) {
      console.error('Failed to get status:', error);
    }
  }

  async toggleRecording() {
    try {
      const isRecording = await chrome.runtime.sendMessage({ action: 'toggle' });
      this.isRecording = isRecording;
      await this.updateStatus();
      
      if (isRecording) {
        this.showNotification('Recording started. API calls will be captured.', 'success');
      } else {
        this.showNotification('Recording stopped.', 'info');
      }
    } catch (error) {
      console.error('Failed to toggle recording:', error);
      this.showNotification('Failed to toggle recording', 'error');
    }
  }

  async exportSpec() {
    try {
      // First, get available servers
      const servers = await chrome.runtime.sendMessage({ action: 'getServers' });
      
      if (!servers || servers.length === 0) {
        this.showNotification('No API calls captured yet. Start recording first.', 'warning');
        return;
      }

      let selectedServerUrl = null;
      
      // If multiple servers, show selection dialog
      if (servers.length > 1) {
        selectedServerUrl = await this.showServerSelectionDialog(servers);
        if (!selectedServerUrl) {
          return; // User cancelled
        }
      } else {
        selectedServerUrl = servers[0];
      }

      // Generate spec for selected server
      const spec = await chrome.runtime.sendMessage({ 
        action: 'export',
        selectedServerUrl: selectedServerUrl
      });
      
      if (!spec || spec === '{"openapi":"3.1.0","info":{"title":"Generated API Specification","version":"1.0.0","description":"Auto-generated from intercepted API traffic"},"servers":[],"paths":{},"components":{"schemas":{}}}') {
        this.showNotification('No API calls found for selected server.', 'warning');
        return;
      }

      // Create and download the file
      const blob = new Blob([spec], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const serverName = new URL(selectedServerUrl).hostname.replace(/\./g, '-');
      const filename = `api-spec-${serverName}-${timestamp}.json`;
      
      await chrome.downloads.download({
        url: url,
        filename: filename,
        saveAs: true
      });
      
      this.showNotification(`OpenAPI spec exported for ${selectedServerUrl}!`, 'success');
    } catch (error) {
      console.error('Failed to export spec:', error);
      this.showNotification('Failed to export specification', 'error');
    }
  }

  async showServerSelectionDialog(servers) {
    return new Promise((resolve) => {
      // Create modal overlay
      const overlay = document.createElement('div');
      overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.5);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
      `;

      // Create dialog
      const dialog = document.createElement('div');
      dialog.style.cssText = `
        background: white;
        padding: 20px;
        border-radius: 8px;
        max-width: 400px;
        width: 90%;
        max-height: 80%;
        overflow-y: auto;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      `;

      dialog.innerHTML = `
        <h3 style="margin-top: 0; color: #333;">Select Server URL</h3>
        <p style="color: #666; font-size: 14px; margin-bottom: 15px;">
          Multiple server URLs detected. Please select one to generate the OpenAPI specification:
        </p>
        <div id="serverList" style="margin-bottom: 20px;"></div>
        <div style="display: flex; gap: 10px; justify-content: flex-end;">
          <button id="cancelBtn" style="padding: 8px 16px; border: 1px solid #ccc; background: white; border-radius: 4px; cursor: pointer;">Cancel</button>
          <button id="selectBtn" style="padding: 8px 16px; border: none; background: #007bff; color: white; border-radius: 4px; cursor: pointer;" disabled>Select</button>
        </div>
      `;

      const serverList = dialog.querySelector('#serverList');
      let selectedServer = null;

      // Create radio buttons for each server
      servers.forEach((server, index) => {
        const serverItem = document.createElement('div');
        serverItem.style.cssText = `
          margin-bottom: 10px;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
          cursor: pointer;
          transition: background-color 0.2s;
        `;

        serverItem.innerHTML = `
          <label style="cursor: pointer; display: flex; align-items: center;">
            <input type="radio" name="server" value="${server}" style="margin-right: 10px;">
            <div>
              <div style="font-weight: bold; color: #333;">${server}</div>
              <div style="font-size: 12px; color: #666;">Server ${index + 1}</div>
            </div>
          </label>
        `;

        serverItem.addEventListener('click', () => {
          const radio = serverItem.querySelector('input[type="radio"]');
          radio.checked = true;
          selectedServer = server;
          dialog.querySelector('#selectBtn').disabled = false;
          
          // Update visual selection
          serverList.querySelectorAll('div').forEach(item => {
            item.style.backgroundColor = '';
            item.style.borderColor = '#ddd';
          });
          serverItem.style.backgroundColor = '#e3f2fd';
          serverItem.style.borderColor = '#2196f3';
        });

        serverList.appendChild(serverItem);
      });

      // Handle buttons
      dialog.querySelector('#cancelBtn').addEventListener('click', () => {
        document.body.removeChild(overlay);
        resolve(null);
      });

      dialog.querySelector('#selectBtn').addEventListener('click', () => {
        document.body.removeChild(overlay);
        resolve(selectedServer);
      });

      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
    });
  }

  async clearData() {
    try {
      await chrome.runtime.sendMessage({ action: 'clear' });
      this.showNotification('All captured data cleared.', 'info');
      this.updateStats(0, 0);
    } catch (error) {
      console.error('Failed to clear data:', error);
      this.showNotification('Failed to clear data', 'error');
    }
  }

  updateStats(apiCount, requestCount) {
    document.getElementById('apiCount').textContent = apiCount;
    document.getElementById('requestCount').textContent = requestCount;
  }

  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      padding: 10px 15px;
      border-radius: 5px;
      color: white;
      font-size: 12px;
      z-index: 15000;
      max-width: 250px;
      word-wrap: break-word;
    `;
    
    // Set color based on type
    const colors = {
      success: '#28a745',
      error: '#dc3545',
      warning: '#ffc107',
      info: '#17a2b8'
    };
    
    notification.style.backgroundColor = colors[type] || colors.info;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // Remove after 4 seconds (increased for longer messages)
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 4000);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});