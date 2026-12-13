/**
 * MHLG — Metamorphic Human Language Gamers
 * Main App Router & Shell
 */
import './style.css';
import './themes/scifi.css';
import './themes/luxury.css';
import './themes/celestial.css';
import './themes/love.css';
import './themes/solar.css';
import { renderMenu } from './screens/chronicles.js';
import { renderChat } from './screens/chat.js';
import { renderReader } from './screens/reader.js';
import { renderSovereign } from './screens/sovereign.js';
import { renderBrystal } from './screens/brystal.js';
import { initProfile, getProfile, saveProfile, getConversations, getRankForXP, PROFILE_ECOTYPES, migrateLocalStorageConversations } from './services/storage.js';
import { escapeHtml } from './services/sanitize.js';
import { getTheme, setTheme, initTheme, getAllThemes, addCustomTheme, deleteCustomTheme, getThemeCssTemplate, FONT_SCALES, getFontScale, setFontScale, getReducedMotion, setReducedMotion } from './services/theme.js';
import { checkConnection, getSettings } from './services/ollama.js';
import { EXPLORATION_MODES, getExplorationMode, setExplorationMode } from './services/prompt-engine.js';
import { getDataStats, clearBrainGraph, exportFullBackup, importFullBackup } from './services/backup.js';
import { getTimeSummary, getWeeklyHistory, formatDuration, lockUI, getLockState, unlockUI, isLocked, endSession, resetTimeLog } from './services/timetracker.js';

// Initialize profile & theme
initProfile();
initTheme();
setupSocialButtons();

// Initial lock check
if (isLocked()) {
  showLockOverlay();
}

// --- UI Lock Overlay ---
function showLockOverlay() {
  const existing = document.getElementById('ui-lock-overlay');
  if (existing) return;

  const lock = getLockState();
  if (!lock) return;

  const overlay = document.createElement('div');
  overlay.id = 'ui-lock-overlay';
  overlay.className = 'lock-overlay';
  overlay.innerHTML = `
    <div class="lock-overlay-icon">🧘</div>
    <div class="lock-overlay-title">Time to Breathe</div>
    <div class="lock-overlay-message">${escapeHtml(lock.message || 'Take a break from the digital realm. Reconnect with yourself.')}</div>
    <div class="lock-overlay-timer" id="lock-timer">--:--</div>
    <div class="lock-overlay-unlock" id="debug-unlock">Force Unlock (Admin)</div>
  `;

  document.body.appendChild(overlay);

  const timerEl = overlay.querySelector('#lock-timer');
  const updateTimer = () => {
    const current = getLockState();
    if (!current) {
      overlay.remove();
      return;
    }
    const remainingMs = current.unlockAt - Date.now();
    if (remainingMs <= 0) {
      overlay.remove();
      return;
    }
    const mins = Math.floor(remainingMs / 60000);
    const secs = Math.floor((remainingMs % 60000) / 1000);
    timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const interval = setInterval(() => {
    if (!document.body.contains(overlay)) {
      clearInterval(interval);
      return;
    }
    updateTimer();
  }, 1000);

  updateTimer();

  overlay.querySelector('#debug-unlock')?.addEventListener('click', () => {
    unlockUI();
    overlay.remove();
  });
}

// --- Router ---
function getRoute() {
  const hash = window.location.hash.slice(1) || '/';
  const parts = hash.split('/').filter(Boolean);
  return { path: parts[0] || 'chronicles', param: parts[1] || null };
}

function navigate(path) {
  window.location.hash = `#/${path}`;
}

function renderNav() {
  const nav = document.getElementById('main-nav');
  const route = getRoute();
  const profile = getProfile();

  nav.innerHTML = `
    <div class="nav-title">⊛ Metamorphic Resonance Human Language Gamers</div>
    <ul class="nav-links">
      <li><a class="nav-link ${route.path === 'chronicles' ? 'active' : ''}" data-route="chronicles">Chronicle</a></li>
      <li><a class="nav-link ${route.path === 'brystal' ? 'active' : ''}" data-route="brystal">Brystal</a></li>
      <li><a class="nav-link ${route.path === 'meditations' ? 'active' : ''}" data-route="meditations">Meditations</a></li>
      <li><a class="nav-link ${route.path === 'system' ? 'active' : ''}" data-route="system">System</a></li>
      <li>
        <span class="connection-status" id="nav-connection">
          <span class="connection-dot connection-dot--checking" id="nav-conn-dot"></span>
        </span>
      </li>
      <li style="font-family:var(--font-ui); font-size:0.7rem; color:var(--ink-faded); display:flex; align-items:center; gap:4px;">
        ✦ ${profile.xp || 0} XP
      </li>
    </ul>
  `;

  nav.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(link.dataset.route);
    });
  });

  // Check connection
  updateNavConnection();
}

async function updateNavConnection() {
  const dot = document.getElementById('nav-conn-dot');
  if (!dot) return;
  const connected = await checkConnection();
  dot.className = `connection-dot connection-dot--${connected ? 'connected' : 'disconnected'}`;
  dot.title = connected ? `Connected to ${getSettings().baseUrl}` : 'Ollama disconnected';
}
/**
 * THE UNIFIED SYSTEM SCREEN
 * Merges Forge (Sovereign) and Settings
 */
let currentSystemTab = 'forge'; // 'forge' | 'connection' | 'awareness' | 'style' | 'profile' | 'data'

function renderSystem(container, initialTab = null) {
  if (initialTab) currentSystemTab = initialTab;

  container.innerHTML = `
    <div class="scroll-container">
      <div class="scroll-edge-left"></div>
      <div class="scroll-edge-right"></div>

      <div class="ornate-header">
        <h1>⚙️ System Control</h1>
        <p class="subtitle">Unified nexus for data creation and calibration</p>
      </div>

      <div class="system-tabs">
        <div class="system-tab ${currentSystemTab === 'forge' ? 'system-tab--active' : ''}" data-tab="forge">⚜️ Forge</div>
        <div class="system-tab ${currentSystemTab === 'connection' ? 'system-tab--active' : ''}" data-tab="connection">🔌 Connection</div>
        <div class="system-tab ${currentSystemTab === 'awareness' ? 'system-tab--active' : ''}" data-tab="awareness">🧘 Awareness</div>
        <div class="system-tab ${currentSystemTab === 'style' ? 'system-tab--active' : ''}" data-tab="style">🎨 Style</div>
        <div class="system-tab ${currentSystemTab === 'profile' ? 'system-tab--active' : ''}" data-tab="profile">👤 Profile</div>
        <div class="system-tab ${currentSystemTab === 'data' ? 'system-tab--active' : ''}" data-tab="data">🧠 Data</div>
      </div>

      <div id="system-tab-content"></div>
      
      <div class="divider"><span class="divider-symbol">⚙️</span></div>
    </div>
  `;

  // Bind tabs
  container.querySelectorAll('.system-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentSystemTab = tab.dataset.tab;
      window.location.hash = `#/system/${currentSystemTab}`;
    });
  });

  renderSystemTabContent(container.querySelector('#system-tab-content'));
}

async function renderSystemTabContent(container) {
  container.innerHTML = '';
  container.className = 'tab-content-fade';

  switch (currentSystemTab) {
    case 'forge':
      renderSovereign(container, (gameId, gameType) => {
        navigate(`chat/${gameType}_${gameId}`);
      });
      break;

    case 'connection':
      await renderConnectionTab(container);
      break;

    case 'awareness':
      renderAwarenessTab(container);
      break;

    case 'style':
      renderStyleTab(container);
      break;

    case 'profile':
      await renderProfileTab(container);
      break;

    case 'data':
      await renderDataTab(container);
      break;
  }
}

async function saveTextArtifact(content, defaultFilename, filterName, extensions) {
  if (window.__TAURI_INTERNALS__) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');
      const filePath = await save({
        filters: [{ name: filterName, extensions }],
        defaultPath: defaultFilename,
      });
      if (!filePath) return false;
      await writeTextFile(filePath, content);
      return true;
    } catch (err) {
      console.error('Tauri file save failed, falling back to browser download:', err);
    }
  }
  const mime = extensions.includes('css') ? 'text/css' : 'application/json';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

// --- SUB-TABS ---

async function renderConnectionTab(container) {
  const ollama = await import('./services/ollama.js');
  const settings = ollama.getSettings();
  const currentMode = getExplorationMode();
  const presets = Object.values(ollama.LLM_PRESETS);

  container.innerHTML = `
    <div class="parchment-card settings-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:var(--space-sm); margin-bottom:var(--space-md);">
        <h3 style="margin:0;">Ollama Connection</h3>
        <button class="btn btn--small" id="refresh-models-btn">↻ Refresh Models</button>
      </div>

      <div class="setting-row">
        <span class="setting-label">Server URL <small style="display:block; color:var(--ink-faded); font-weight:normal;">Localhost, loopback, or private LAN</small></span>
        <input class="setting-input" id="setting-url" value="${escapeHtml(settings.baseUrl)}" placeholder="http://127.0.0.1:11434" />
      </div>

      <div class="setting-row">
        <span class="setting-label">Default Chat Model</span>
        <div style="flex:1; display:flex; gap:var(--space-xs); align-items:center; flex-wrap:wrap;">
          <select class="model-selector" id="setting-model-select" style="max-width:220px;">
            <option value="">(Loading installed models...)</option>
          </select>
          <input class="setting-input" id="setting-model" value="${escapeHtml(settings.model)}" placeholder="gemma3" style="flex:1; min-width:140px;" />
        </div>
      </div>

      <div class="setting-row">
        <span class="setting-label">Embedding Model</span>
        <div style="flex:1; display:flex; gap:var(--space-xs); align-items:center; flex-wrap:wrap;">
          <select class="model-selector" id="setting-emb-select" style="max-width:220px;">
            <option value="">(Loading installed models...)</option>
          </select>
          <input class="setting-input" id="setting-embedding-model" value="${escapeHtml(settings.embeddingModel)}" placeholder="embeddinggemma" style="flex:1; min-width:140px;" />
        </div>
      </div>

      <div class="setting-row">
        <span class="setting-label">AI Language</span>
        <select class="model-selector" id="setting-language">
          ${ollama.LANGUAGES.map(l => `<option value="${escapeHtml(l)}" ${l === settings.language ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}
        </select>
      </div>

      <div class="setting-row">
        <span class="setting-label">Default Exploration Mode</span>
        <select class="model-selector" id="setting-exploration-mode">
          ${Object.values(EXPLORATION_MODES).map(m => `<option value="${escapeHtml(m.id)}" ${m.id === currentMode ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
        </select>
      </div>

      <h3 style="margin: var(--space-lg) 0 var(--space-md) 0; border-top: 1px solid var(--gold-faint); padding-top: var(--space-md);">Model Parameters</h3>

      <div class="setting-row">
        <span class="setting-label">Presets</span>
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-xs);">
          ${presets.map(p => `<button type="button" class="btn btn--small llm-preset-btn" data-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`).join('')}
        </div>
      </div>

      <div class="setting-row">
        <span class="setting-label">Temperature</span>
        <div style="flex:1; display:flex; align-items:center; gap:10px;">
          <input type="range" id="setting-temp" min="0" max="2" step="0.05" value="${settings.temperature}" style="flex:1;" />
          <span id="setting-temp-val" style="width:40px; font-family:var(--font-ui); font-size:0.8rem;">${settings.temperature}</span>
        </div>
      </div>
      <div class="setting-row">
        <span class="setting-label">Max Tokens (num_predict)</span>
        <input class="setting-input" type="number" id="setting-max-tokens" value="${settings.maxTokens}" placeholder="2048" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Top P</span>
        <input class="setting-input" type="number" id="setting-top-p" min="0" max="1" step="0.05" value="${settings.topP}" placeholder="0.9" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Repeat Penalty</span>
        <input class="setting-input" type="number" id="setting-repeat-penalty" min="0.8" max="2" step="0.05" value="${settings.repeatPenalty}" placeholder="1.1" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Context Window (num_ctx)</span>
        <input class="setting-input" type="number" id="setting-num-ctx" min="1024" max="131072" step="1024" value="${settings.numCtx}" placeholder="8192" />
      </div>

      <h3 style="margin: var(--space-lg) 0 var(--space-md) 0; border-top: 1px solid var(--gold-faint); padding-top: var(--space-md);">GraphRAG &amp; Memory</h3>

      <div class="setting-row">
        <span class="setting-label">Cross-Game Global Resonance <small style="display:block; color:var(--ink-faded); font-weight:normal;">Retrieve resonant memories across all games</small></span>
        <input type="checkbox" id="setting-rag-global" ${settings.ragGlobal ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Resonance Threshold</span>
        <div style="flex:1; display:flex; align-items:center; gap:10px;">
          <input type="range" id="setting-rag-threshold" min="0.3" max="0.95" step="0.05" value="${settings.ragThreshold}" style="flex:1;" />
          <span id="setting-rag-threshold-val" style="width:40px; font-family:var(--font-ui); font-size:0.8rem;">${settings.ragThreshold.toFixed(2)}</span>
        </div>
      </div>
      <div class="setting-row">
        <span class="setting-label">Memories Top-K</span>
        <input class="setting-input" type="number" id="setting-rag-topk" min="1" max="15" value="${settings.ragTopK}" style="width:100px;" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Auto-Extract Concepts (Brystal)</span>
        <input type="checkbox" id="setting-concept-extraction" ${settings.conceptExtractionEnabled ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Extraction Model (optional)</span>
        <input class="setting-input" id="setting-extraction-model" value="${escapeHtml(settings.extractionModel)}" placeholder="Same as chat model" />
      </div>

      <h3 style="margin: var(--space-lg) 0 var(--space-md) 0; border-top: 1px solid var(--gold-faint); padding-top: var(--space-md);">3-Layer Pipeline Diagnostics</h3>
      <div id="conn-diagnostics" class="diagnostics-box">
        Running diagnostics...
      </div>

      <div style="margin-top:var(--space-md);">
        <button class="btn btn--primary" id="save-settings-btn">Save &amp; Test Full Pipeline</button>
      </div>
    </div>
  `;

  const tempInput = container.querySelector('#setting-temp');
  const tempVal = container.querySelector('#setting-temp-val');
  tempInput?.addEventListener('input', () => {
    if (tempVal) tempVal.textContent = tempInput.value;
  });

  const threshInput = container.querySelector('#setting-rag-threshold');
  const threshVal = container.querySelector('#setting-rag-threshold-val');
  threshInput?.addEventListener('input', () => {
    if (threshVal) threshVal.textContent = parseFloat(threshInput.value).toFixed(2);
  });

  // Preset buttons
  container.querySelectorAll('.llm-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = ollama.LLM_PRESETS[btn.dataset.preset];
      if (!preset) return;
      const tEl = document.getElementById('setting-temp');
      const pEl = document.getElementById('setting-top-p');
      const rEl = document.getElementById('setting-repeat-penalty');
      const mEl = document.getElementById('setting-max-tokens');
      if (tEl) { tEl.value = preset.temperature; if (tempVal) tempVal.textContent = String(preset.temperature); }
      if (pEl) pEl.value = preset.topP;
      if (rEl) rEl.value = preset.repeatPenalty;
      if (mEl) mEl.value = preset.maxTokens;
      showNotification(`Applied "${preset.label}" preset`);
    });
  });

  const populateModelPickers = (models, activeChat, activeEmb) => {
    const chatSel = document.getElementById('setting-model-select');
    const embSel = document.getElementById('setting-emb-select');
    if (!chatSel || !embSel) return;

    if (!models || models.length === 0) {
      chatSel.innerHTML = `<option value="">(No models / offline)</option>`;
      embSel.innerHTML = `<option value="">(No models / offline)</option>`;
      return;
    }

    const opts = (selected) => [
      `<option value="">-- Choose installed --</option>`,
      ...models.map(m => {
        const gb = m.size ? ` (${(m.size / 1e9).toFixed(1)} GB)` : '';
        const isSel = m.name === selected || m.name === `${selected}:latest`;
        return `<option value="${escapeHtml(m.name)}" ${isSel ? 'selected' : ''}>${escapeHtml(m.name + gb)}</option>`;
      }),
    ].join('');

    chatSel.innerHTML = opts(activeChat);
    embSel.innerHTML = opts(activeEmb);
  };

  document.getElementById('setting-model-select')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const inp = document.getElementById('setting-model');
      if (inp) inp.value = e.target.value;
    }
  });

  document.getElementById('setting-emb-select')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const inp = document.getElementById('setting-embedding-model');
      if (inp) inp.value = e.target.value;
    }
  });

  const runDiagnosticsAndRender = async () => {
    const diagEl = document.getElementById('conn-diagnostics');
    if (diagEl) diagEl.textContent = 'Running 3-layer diagnostics...';
    const d = await ollama.runFullDiagnostics();
    const cur = ollama.getSettings();
    populateModelPickers(d.models, cur.model, cur.embeddingModel);

    if (diagEl) {
      const layer1 = d.reachable
        ? `✓ Server: Connected (${d.latencyMs}ms)`
        : `✕ Server: Unreachable (${escapeHtml(d.error || 'offline')})`;
      const layer2 = !d.reachable
        ? `— Chat Model: Skipped`
        : d.chatModelInstalled
          ? `✓ Chat Model: "${escapeHtml(d.chatModel)}" installed`
          : `⚠ Chat Model: "${escapeHtml(d.chatModel)}" not found in /api/tags`;
      let layer3 = `— Embedding Model: Skipped`;
      if (d.reachable) {
        if (d.embeddingDims === d.expectedDims) {
          layer3 = `✓ Embeddings: "${escapeHtml(d.embeddingModel)}" → ${d.embeddingDims} dims (matches SurrealDB HNSW)`;
        } else if (d.embeddingDims !== null) {
          layer3 = `⚠ Embeddings: "${escapeHtml(d.embeddingModel)}" → ${d.embeddingDims} dims (SurrealDB expects ${d.expectedDims})`;
        } else {
          layer3 = `✕ Embeddings: Failed to generate test vector for "${escapeHtml(d.embeddingModel)}"`;
        }
      }
      diagEl.innerHTML = `<div>${layer1}</div><div>${layer2}</div><div>${layer3}</div>`;
    }
    updateNavConnection();
  };

  container.querySelector('#refresh-models-btn')?.addEventListener('click', async () => {
    const models = await ollama.listModels();
    const cur = ollama.getSettings();
    populateModelPickers(models, cur.model, cur.embeddingModel);
    showNotification(`Found ${models.length} Ollama model(s)`);
  });

  runDiagnosticsAndRender();

  container.querySelector('#save-settings-btn')?.addEventListener('click', async () => {
    const url = document.getElementById('setting-url')?.value.trim();
    const model = document.getElementById('setting-model')?.value.trim();
    const lang = document.getElementById('setting-language')?.value;
    const embModel = document.getElementById('setting-embedding-model')?.value?.trim();
    const expMode = document.getElementById('setting-exploration-mode')?.value;
    const temp = document.getElementById('setting-temp')?.value;
    const maxTokens = document.getElementById('setting-max-tokens')?.value;
    const topP = document.getElementById('setting-top-p')?.value;
    const repeatPenalty = document.getElementById('setting-repeat-penalty')?.value;
    const numCtx = document.getElementById('setting-num-ctx')?.value;
    const ragGlobal = document.getElementById('setting-rag-global')?.checked;
    const ragThreshold = document.getElementById('setting-rag-threshold')?.value;
    const ragTopK = document.getElementById('setting-rag-topk')?.value;
    const conceptEnabled = document.getElementById('setting-concept-extraction')?.checked;
    const extractionModel = document.getElementById('setting-extraction-model')?.value;

    if (url) ollama.setBaseUrl(url);
    if (model) ollama.setModel(model);
    if (lang) ollama.setLanguage(lang);
    if (embModel) ollama.setEmbeddingModel(embModel);
    if (expMode) setExplorationMode(expMode);

    ollama.setTemperature(temp);
    ollama.setMaxTokens(maxTokens);
    ollama.setTopP(topP);
    ollama.setRepeatPenalty(repeatPenalty);
    ollama.setNumCtx(numCtx);
    ollama.setRagGlobal(ragGlobal);
    ollama.setRagThreshold(ragThreshold);
    ollama.setRagTopK(ragTopK);
    ollama.setConceptExtractionEnabled(conceptEnabled);
    ollama.setExtractionModel(extractionModel);

    showNotification('✓ Settings saved!');
    await runDiagnosticsAndRender();
  });
}

function renderAwarenessTab(container) {
  const timeSummary = getTimeSummary();
  const weeklyHistory = getWeeklyHistory();
  const maxDayMs = Math.max(...weeklyHistory.map(d => d.totalMs), 1);

  const categories = Object.entries(timeSummary.byCategory || {})
    .sort((a, b) => b[1].totalMs - a[1].totalMs);
  const maxCatMs = Math.max(...categories.map(([, v]) => v.totalMs), 1);
  const topGames = timeSummary.topGames || [];

  container.innerHTML = `
    <div class="parchment-card settings-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:var(--space-sm); margin-bottom:var(--space-md);">
        <h3 style="margin:0;">⏱️ Time Awareness Dashboard</h3>
        <button class="btn btn--small" id="reset-time-btn" style="color:var(--wax-seal);">↺ Reset Time Log</button>
      </div>
      <div class="time-dashboard">
        <div class="time-stats-row">
          <div class="time-stat-card">
            <div class="sov-stat-value">${formatDuration(timeSummary.todayMs)}</div>
            <div class="sov-stat-label">Today</div>
          </div>
          <div class="time-stat-card">
            <div class="sov-stat-value">${formatDuration(timeSummary.totalMs)}</div>
            <div class="sov-stat-label">All Time</div>
          </div>
          <div class="time-stat-card">
            <div class="sov-stat-value">${timeSummary.totalSessions}</div>
            <div class="sov-stat-label">Sessions</div>
          </div>
          <div class="time-stat-card">
            <div class="sov-stat-value">${timeSummary.totalGames}</div>
            <div class="sov-stat-label">Games</div>
          </div>
        </div>

        <div style="margin-top:var(--space-lg);">
          <p style="font-family:var(--font-heading); font-size:0.8rem; text-transform:uppercase; letter-spacing:0.06em;">Weekly Progress</p>
          <div class="time-week-chart">
            ${weeklyHistory.map(day => {
    const height = Math.max(2, (day.totalMs / maxDayMs) * 100);
    return `
                <div class="time-week-bar">
                  <div class="time-week-bar-fill" style="height:${height}px;"></div>
                  <div class="time-week-bar-label">${escapeHtml(day.label)}</div>
                </div>
              `;
  }).join('')}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:var(--space-lg); margin-top:var(--space-lg); border-top:1px solid var(--gold-faint); padding-top:var(--space-md);">
          <div>
            <p style="font-family:var(--font-heading); font-size:0.8rem; text-transform:uppercase; letter-spacing:0.06em; margin-bottom:var(--space-sm);">Time by Category</p>
            ${categories.length === 0 ? `<p style="font-size:0.85rem; color:var(--ink-faded); font-style:italic;">No category sessions logged yet.</p>` : categories.map(([cat, info]) => {
              const pct = Math.max(4, Math.round((info.totalMs / maxCatMs) * 100));
              return `
                <div style="margin-bottom:8px;">
                  <div style="display:flex; justify-content:space-between; font-size:0.8rem;">
                    <span>${escapeHtml(cat)}</span>
                    <span style="color:var(--ink-faded);">${formatDuration(info.totalMs)} · ${info.count}x</span>
                  </div>
                  <div class="progress-track progress-track--thin" style="margin-top:2px;">
                    <div class="progress-fill" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div>
            <p style="font-family:var(--font-heading); font-size:0.8rem; text-transform:uppercase; letter-spacing:0.06em; margin-bottom:var(--space-sm);">Top Games</p>
            ${topGames.length === 0 ? `<p style="font-size:0.85rem; color:var(--ink-faded); font-style:italic;">No games logged yet.</p>` : topGames.map((g, idx) => `
              <div style="display:flex; justify-content:space-between; font-size:0.82rem; padding:4px 0; border-bottom:1px dashed var(--parchment-edge);">
                <span>${idx + 1}. ${escapeHtml(g.title || g.id)}</span>
                <span style="color:var(--ink-faded);">${formatDuration(g.totalMs)} (${g.sessions})</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    <!-- UI Lock -->
    <div class="parchment-card settings-panel" style="margin-top:var(--space-lg);">
      <h3 style="margin-bottom:var(--space-md);">🔒 Mindful Usage Lock</h3>
      <div class="setting-row">
        <span class="setting-label">Lock Duration (min)</span>
        <input class="setting-input" type="number" id="lock-duration" value="30" min="5" style="width:100px;" />
      </div>
      <div class="setting-row">
        <span class="setting-label">Message</span>
        <input class="setting-input" id="lock-message" placeholder="Take a deep breath." />
      </div>
      <div style="margin-top:var(--space-md);">
        <button class="btn btn--primary" id="lock-ui-btn">🔒 Lock UI Now</button>
      </div>
    </div>
  `;

  container.querySelector('#reset-time-btn')?.addEventListener('click', () => {
    if (confirm('Reset all recorded time tracking history?')) {
      resetTimeLog();
      showNotification('✓ Time log cleared');
      renderAwarenessTab(container);
    }
  });

  container.querySelector('#lock-ui-btn')?.addEventListener('click', () => {
    const min = parseInt(document.getElementById('lock-duration')?.value || '30');
    const msg = document.getElementById('lock-message')?.value?.trim() || '';
    lockUI(min, msg);
    showLockOverlay();
  });
}

function renderStyleTab(container) {
  const currentTheme = getTheme();
  const allThemes = getAllThemes();
  const currentScale = getFontScale();
  const reducedMotion = getReducedMotion();

  const themeCardsHTML = Object.values(allThemes).map(t => `
    <div class="theme-card ${t.id === currentTheme ? 'theme-card--active' : ''}" data-theme-id="${escapeHtml(t.id)}">
      <div class="theme-card-icon">${escapeHtml(t.icon)}</div>
      <div class="theme-card-info">
        <div class="theme-card-name">${escapeHtml(t.name)}</div>
        <div class="theme-card-desc">${escapeHtml(t.description)}</div>
      </div>
      <div class="theme-card-check">${t.id === currentTheme ? '✦' : ''}</div>
      ${!t.builtin ? `<button class="btn btn--small delete-custom-theme-btn" data-theme-id="${escapeHtml(t.id)}" style="position:absolute;top:6px;right:6px;">✕</button>` : ''}
    </div>
  `).join('');

  container.innerHTML = `
    <div class="parchment-card settings-panel">
      <h3 style="margin-bottom:var(--space-md);">Visual Theme</h3>
      <div class="theme-grid" id="theme-grid">
        ${themeCardsHTML}
      </div>
      <div class="theme-upload-row" style="flex-wrap:wrap; gap:var(--space-sm);">
        <div style="flex:1; min-width:180px;">
          <p style="font-family:var(--font-heading); font-size:0.85rem;">✨ Custom CSS Themes</p>
          <p style="font-size:0.75rem; color:var(--ink-faded);">Download the token template or upload a .css file</p>
        </div>
        <div style="display:flex; gap:var(--space-xs);">
          <button class="btn btn--small" id="download-theme-template-btn">📥 Download Template</button>
          <button class="btn btn--small" id="upload-theme-btn">📤 Upload CSS</button>
        </div>
        <input type="file" id="theme-file-input" accept=".css" style="display:none;" />
      </div>

      <h3 style="margin: var(--space-lg) 0 var(--space-md) 0; border-top: 1px solid var(--gold-faint); padding-top: var(--space-md);">Reading &amp; Accessibility</h3>
      <div class="setting-row">
        <span class="setting-label">Font Size</span>
        <select class="model-selector" id="setting-font-scale">
          ${FONT_SCALES.map(s => `<option value="${s.value}" ${Math.abs(s.value - currentScale) < 0.01 ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
        </select>
      </div>
      <div class="setting-row">
        <span class="setting-label">Reduce Motion &amp; Background Animations</span>
        <input type="checkbox" id="setting-reduced-motion" ${reducedMotion ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;" />
      </div>
    </div>
  `;

  container.querySelector('#theme-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('.theme-card');
    if (!card || e.target.closest('.delete-custom-theme-btn')) return;
    const themeId = card.dataset.themeId;
    setTheme(themeId);
    renderSystemTabContent(container);
  });

  container.querySelectorAll('.delete-custom-theme-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Delete this theme?')) {
        deleteCustomTheme(btn.dataset.themeId);
        renderSystemTabContent(container);
      }
    });
  });

  container.querySelector('#download-theme-template-btn')?.addEventListener('click', async () => {
    const saved = await saveTextArtifact(getThemeCssTemplate(), 'mhlg-theme-template.css', 'CSS', ['css']);
    if (saved) showNotification('✓ Theme template downloaded');
  });

  container.querySelector('#upload-theme-btn')?.addEventListener('click', () => {
    container.querySelector('#theme-file-input')?.click();
  });

  container.querySelector('#theme-file-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const css = await file.text();
    const name = file.name.replace('.css', '');

    // Try to extract theme ID from CSS: [data-theme="id"]
    const themeMatch = css.match(/\[data-theme=["']?([^"']+)["']?\]/);
    const id = themeMatch ? themeMatch[1] : `custom_${Date.now()}`;

    addCustomTheme(id, name, '🎨', 'Uploaded theme', css);
    renderSystemTabContent(container);
  });

  container.querySelector('#setting-font-scale')?.addEventListener('change', (e) => {
    setFontScale(e.target.value);
    showNotification('✓ Font size updated');
  });

  container.querySelector('#setting-reduced-motion')?.addEventListener('change', (e) => {
    setReducedMotion(e.target.checked);
    showNotification(e.target.checked ? '✓ Reduced motion enabled' : '✓ Animations enabled');
  });
}

async function renderProfileTab(container) {
  const profile = getProfile();
  const conversations = await getConversations();
  const xp = profile.xp || 0;
  const rank = getRankForXP(xp);

  container.innerHTML = `
    <div class="parchment-card settings-panel">
      <h3 style="margin-bottom:var(--space-md);">Gamer Profile</h3>

      <div class="time-stats-row" style="margin-bottom:var(--space-lg);">
        <div class="time-stat-card">
          <div class="sov-stat-value">${xp}</div>
          <div class="sov-stat-label">Total XP</div>
        </div>
        <div class="time-stat-card">
          <div class="sov-stat-value">${profile.gamesPlayed || 0}</div>
          <div class="sov-stat-label">Turns / Plays</div>
        </div>
        <div class="time-stat-card">
          <div class="sov-stat-value">${conversations.length}</div>
          <div class="sov-stat-label">Saved Meditations</div>
        </div>
      </div>

      <div class="setting-row">
        <span class="setting-label">Rank</span>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:4px;">
            <strong>✦ ${escapeHtml(rank.name)}</strong>
            <span style="color:var(--ink-faded);">
              ${rank.nextRankName ? `Next: ${escapeHtml(rank.nextRankName)} (${rank.nextRankXp} XP)` : 'Max Rank Reached'}
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${rank.progressPct}%;"></div>
          </div>
        </div>
      </div>

      <div class="setting-row">
        <span class="setting-label">Gamer Tag</span>
        <input class="setting-input" id="setting-name" value="${escapeHtml(profile.name || '')}" placeholder="Enter name..." />
      </div>

      <div class="setting-row">
        <span class="setting-label">Ecotype</span>
        <select class="model-selector" id="setting-ecotype">
          ${PROFILE_ECOTYPES.map(eco => `<option value="${escapeHtml(eco)}" ${eco === (profile.ecotype || '') ? 'selected' : ''}>${escapeHtml(eco || '— Select Ecotype —')}</option>`).join('')}
        </select>
      </div>

      <div class="setting-row">
        <span class="setting-label">Personal Intention (optional)</span>
        <input class="setting-input" id="setting-intention" value="${escapeHtml(profile.intention || '')}" placeholder="Current exploration focus..." />
      </div>

      <div style="margin-top:var(--space-md);">
        <button class="btn btn--primary" id="save-profile-btn">Save Profile</button>
      </div>
    </div>
  `;

  container.querySelector('#save-profile-btn')?.addEventListener('click', () => {
    const name = document.getElementById('setting-name')?.value.trim();
    if (!name) return;
    const ecotype = document.getElementById('setting-ecotype')?.value || null;
    const intention = document.getElementById('setting-intention')?.value.trim() || '';
    profile.name = name;
    profile.ecotype = ecotype || null;
    profile.intention = intention;
    saveProfile(profile);
    renderNav();
    showNotification('✓ Profile saved!');
  });
}

async function renderDataTab(container) {
  const stats = await getDataStats();
  const totalEdges = (stats.mentions || 0) + (stats.relatedTo || 0);

  container.innerHTML = `
    <div class="parchment-card settings-panel">
      <h3 style="margin-bottom:var(--space-md);">🧠 SurrealDB &amp; Brain Telemetry</h3>
      <div class="time-stats-row">
        <div class="time-stat-card">
          <div class="sov-stat-value">${stats.conversations}</div>
          <div class="sov-stat-label">Conversations</div>
        </div>
        <div class="time-stat-card">
          <div class="sov-stat-value">${stats.memories}</div>
          <div class="sov-stat-label">Memory Vectors</div>
        </div>
        <div class="time-stat-card">
          <div class="sov-stat-value">${stats.concepts}</div>
          <div class="sov-stat-label">Concepts</div>
        </div>
        <div class="time-stat-card">
          <div class="sov-stat-value">${totalEdges}</div>
          <div class="sov-stat-label">Graph Edges</div>
        </div>
      </div>
      <div class="setting-row" style="margin-top:var(--space-md);">
        <span class="setting-label">Storage Path</span>
        <span style="font-family:var(--font-ui); font-size:0.78rem; color:var(--ink-faded); word-break:break-all;">${escapeHtml(stats.dbPath)}</span>
      </div>
    </div>

    <div class="parchment-card settings-panel" style="margin-top:var(--space-lg);">
      <h3 style="margin-bottom:var(--space-sm);">💾 Unified Backup &amp; Restore</h3>
      <p style="font-size:0.85rem; color:var(--ink-faded); margin-bottom:var(--space-md);">
        Export or restore all conversations, Sovereign Forge data, themes, profile, time logs, and connection settings in one file.
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:var(--space-sm);">
        <button class="btn btn--primary" id="export-full-backup-btn">📥 Export Full Backup (.json)</button>
        <button class="btn" id="restore-full-backup-btn">📤 Restore Full Backup (.json)</button>
        <input type="file" id="restore-full-backup-input" accept=".json" style="display:none;" />
      </div>
    </div>

    <div class="parchment-card settings-panel" style="margin-top:var(--space-lg);">
      <h3 style="margin-bottom:var(--space-sm);">🧹 Graph Maintenance</h3>
      <p style="font-size:0.85rem; color:var(--ink-faded); margin-bottom:var(--space-md);">
        Reset Brystal vector memories, concepts, and graph edges while preserving your saved Meditation conversations.
      </p>
      <button class="btn btn--small" id="clear-brain-graph-btn" style="color:var(--wax-seal);">🧹 Clear Brystal Graph</button>
    </div>
  `;

  container.querySelector('#export-full-backup-btn')?.addEventListener('click', async () => {
    const json = await exportFullBackup();
    const dateTag = new Date().toISOString().slice(0, 10);
    const saved = await saveTextArtifact(json, `mrhlg-full-backup-${dateTag}.json`, 'JSON', ['json']);
    if (saved) showNotification('✓ Full backup exported!');
  });

  container.querySelector('#restore-full-backup-btn')?.addEventListener('click', () => {
    container.querySelector('#restore-full-backup-input')?.click();
  });

  container.querySelector('#restore-full-backup-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('Restore data from this backup? Existing settings and matching conversations will be updated.')) {
      return;
    }
    try {
      const text = await file.text();
      const summary = await importFullBackup(text);
      renderNav();
      showNotification(`✓ Restored ${summary.conversationsRestored} chats, ${summary.categoriesRestored} categories`);
      await renderDataTab(container);
    } catch (err) {
      showNotification(`❌ Restore failed: ${err.message}`);
    }
  });

  container.querySelector('#clear-brain-graph-btn')?.addEventListener('click', async () => {
    if (!confirm('Clear all Brystal memory vectors, concepts, and graph relations? Your saved conversations will NOT be deleted.')) {
      return;
    }
    await clearBrainGraph();
    showNotification('✓ Brystal graph cleared');
    await renderDataTab(container);
  });
}

function showNotification(text) {
  const notif = document.createElement('div');
  notif.className = 'toast-notification';
  notif.textContent = text;
  document.body.appendChild(notif);
  setTimeout(() => notif.remove(), 3000);
}

function route() {
  // Always try to end any active session when routing
  endSession();

  if (isLocked()) {
    showLockOverlay();
    return;
  }
  const { path, param } = getRoute();
  const content = document.getElementById('main-content');

  renderNav();

  switch (path) {
    case 'chronicles':
      renderMenu(content, (gameId, gameType) => {
        navigate(`chat/${gameType}_${gameId}`);
      });
      break;

    case 'brystal':
      renderBrystal(content);
      break;

    case 'chat': {
      if (!param) { navigate('chronicles'); return; }
      const [gameType, ...idParts] = param.split('_');
      const gameId = idParts.join('_');
      renderChat(content, gameId, gameType, () => navigate('chronicles'));
      break;
    }

    case 'meditations':
      renderReader(content, param, () => navigate('chronicles'), navigate);
      break;

    case 'reader':
      // Legacy redirect
      navigate('meditations');
      break;

    case 'system':
      renderSystem(content, param);
      break;

    case 'sovereign':
    case 'settings':
      navigate('system');
      break;

    default:
      navigate('chronicles');
  }
}

// Listen for hash changes
window.addEventListener('hashchange', route);

// Migrate legacy localStorage conversations to SurrealDB before initial render
(async () => {
  await migrateLocalStorageConversations();
  route();
})();

async function setupSocialButtons() {
  const container = document.createElement('div');
  container.className = 'social-floating-container';
  
  const createBtn = (id, className, iconUrl, label, url) => {
    const btn = document.createElement('a');
    btn.className = `social-btn ${className}`;
    btn.href = url;
    btn.style.cursor = 'pointer';
    const isGithub = id === 'github';
    btn.innerHTML = `
      <img src="${iconUrl}" alt="${id}" class="social-icon" style="${isGithub ? 'background:white; border-radius:50%; padding:1px;' : ''}" />
      <span>${label}</span>
    `;

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (window.__TAURI_INTERNALS__) {
        try {
          const { open } = await import('@tauri-apps/plugin-opener');
          await open(url);
        } catch (err) {
          console.error(`Tauri opener failed for ${url}:`, err);
          window.open(url, '_blank');
        }
      } else {
        window.open(url, '_blank');
      }
    });
    return btn;
  };

  // 1. GitHub Star Button
  const githubBtn = createBtn(
    'github', 
    'social-btn--github', 
    'https://github.githubassets.com/favicons/favicon.svg', 
    '⭐ Star: @Plantacerium', 
    'https://github.com/plantacerium/Metamorphic-Resonance-Human-Language-Gamers'
  );
  
  // 2. Ko-fi Button
  const kofiBtn = createBtn(
    'kofi', 
    'social-btn--kofi', 
    'https://storage.ko-fi.com/cdn/cup-border.png', 
    '❤️ Support on KO-FI', 
    'https://ko-fi.com/plantacerium'
  );

  container.appendChild(githubBtn);
  container.appendChild(kofiBtn);
  document.body.appendChild(container);
}
