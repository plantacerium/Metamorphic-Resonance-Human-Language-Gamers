/**
 * Chat Screen — AI Conversation Interface
 * Plays a game with Ollama using game-specific system prompts
 * Uses Reader-style side-by-side dialogue layout
 */
import { getGameById, getLinguisticGameById, getLayerEmoji, allBhhcsGames, allRootsGames } from '../data/games.js';
import { getV5GameById } from '../data/v5_expansion.js';
import { getSovereignGameById } from '../services/sovereign.js';
import * as ollama from '../services/ollama.js';
import * as storage from '../services/storage.js';
import { renderMarkdown } from '../services/markdown.js';
import { escapeHtml } from '../services/sanitize.js';
import { startSession, endSession } from '../services/timetracker.js';
import { storeGraphMemory as storeVector, retrieveRelevantMemories, retrieveGlobalMemories } from '../services/graph-memory.js';
import { extractAndStoreConcepts } from '../services/concept-extractor.js';
import {
  EXPLORATION_MODES,
  getExplorationMode,
  setExplorationMode,
  buildSystemPrompt,
  buildOpeningTrigger,
  drawWildcardTwist,
} from '../services/prompt-engine.js';

let currentConversation = null;
let isStreaming = false;

export async function renderChat(container, gameId, gameType, onBack) {
  let game = null;
  if (gameType === 'linguistic') {
    game = getLinguisticGameById(gameId);
  } else if (gameType === 'sovereign') {
    game = getSovereignGameById(gameId);
  } else if (gameType === 'bhhcs') {
    const match = allBhhcsGames.find(g => String(g.synapse_id) === String(gameId));
    if (match) game = { ...match, icon: '🧬', title: match.game, layer: 'BHHCS' };
  } else if (gameType === 'roots') {
    const match = allRootsGames.find(g => String(g.synapse_id) === String(gameId));
    if (match) game = { ...match, icon: '🌱', title: match.game, layer: 'ROOTS' };
  } else if (['nature', 'crafts', 'domains', 'psychic'].includes(gameType)) {
    game = getV5GameById(gameId);
  } else {
    game = getGameById(gameId);
  }

  if (!game) {
    container.innerHTML = `<div class="empty-state"><p class="empty-state-text">Game not found</p><button class="btn" id="back-btn">← Back to Chronicle</button></div>`;
    container.querySelector('#back-btn')?.addEventListener('click', onBack);
    return;
  }

  // Update the Header Title logic to handle both .game and .title
  const displayTitle = game.game || game.title || 'Untitled';
  const displaySubtitle = gameType === 'linguistic'
    ? `${game.layer} · ${game.legacy_spanish_word} → ${game.new_kernel_concept}`
    : `${game.module || game.layer || ''} · ${game.mechanic || ''}`;
  const rawGameId = game.synapse_id ?? game.id ?? gameId;
  const persistentGameId = `${gameType || 'synapse'}_${rawGameId}`;

  // Time Tracking: Start session
  startSession(persistentGameId, displayTitle, game.module || game.layer || gameType);

  // Create conversation
  currentConversation = storage.createConversation(game, gameType);
  await storage.saveConversation(currentConversation);

  let currentMode = getExplorationMode();
  let usedGameTwist = false;
  let lastTwistIndex = -1;
  const getCurrentSystemPrompt = () =>
    buildSystemPrompt(game, gameType, {
      language: ollama.getLanguage(),
      mode: currentMode,
    });

  const sealIcon = escapeHtml(game.icon || (gameType === 'linguistic' ? getLayerEmoji(game.layer) : '🔮'));
  const cardTitle = escapeHtml(game.title || game.game || '');
  const cardMeta = escapeHtml(game.mechanic || game.objective || '');
  const defaultModel = escapeHtml(ollama.getSettings().model);

  container.innerHTML = `
    <div class="scroll-container reader-container">
      <div class="scroll-edge-left"></div>
      <div class="scroll-edge-right"></div>

      <!-- Header -->
      <div class="ornate-header">
        <h1>${escapeHtml(displayTitle)}</h1>
        <p class="subtitle">${escapeHtml(displaySubtitle)}</p>
      </div>

      <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-sm); margin-bottom:var(--space-sm);">
        <button class="btn btn--small btn--icon" id="back-btn">← Back</button>
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-md); align-items:center;">
          <div class="connection-status" id="connection-status">
            <span class="connection-dot connection-dot--checking" id="conn-dot"></span>
            <span id="conn-text">Checking...</span>
          </div>
          <div style="display:flex; gap:var(--space-xs); align-items:center;">
            <label style="font-family:var(--font-ui); font-size:0.7rem; color:var(--ink-faded);">Mode:</label>
            <select class="model-selector" id="mode-select" title="Exploration Mode">
              ${Object.values(EXPLORATION_MODES).map(m =>
                `<option value="${escapeHtml(m.id)}" ${m.id === currentMode ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div style="display:flex; gap:var(--space-xs); align-items:center;">
            <label style="font-family:var(--font-ui); font-size:0.7rem; color:var(--ink-faded);">Model:</label>
            <select class="model-selector" id="model-select">
              <option>${defaultModel}</option>
            </select>
          </div>
        </div>
      </div>

      <div class="module-section">
        <div class="module-section-header">
          <div class="wax-seal wax-seal--gold" style="width:44px;height:44px;">${sealIcon}</div>
          <div>
            <h3 style="margin:0;">${cardTitle}</h3>
            <div class="module-section-meta">
              <em>${cardMeta}</em>
            </div>
          </div>
        </div>
      </div>
      <div class="divider"><span class="divider-symbol">⊛</span></div>

      <!-- Messages -->
      <div id="chat-messages" class="chat-dialogue-area"></div>

      <div class="divider"><span class="divider-symbol">⊛</span></div>

      <!-- Input -->
      <div class="chat-input-container">
        <textarea class="chat-input" id="chat-input" placeholder="Write your message... (Shift+Enter para salto)" rows="1"></textarea>
        <button class="btn btn--small" id="twist-btn" title="Draw a Wildcard Twist to shift the game">🎲 Twist</button>
        <button class="btn btn--primary" id="send-btn">Send</button>
        <button class="btn btn--small" id="save-btn" title="Save dialogue">💾</button>
        <button class="btn btn--small" id="export-btn" title="Export to local folder">📤</button>
      </div>
    </div>
  `;

  // Check connection and load models
  checkOllamaConnection(container);
  loadModels(container);

  // Back button
  container.querySelector('#back-btn').addEventListener('click', () => {
    endSession();
    onBack();
  });

  // Send message / Wildcard Twist
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const twistBtn = document.getElementById('twist-btn');

  const sendTurn = async (displayText, llmPromptText = displayText, { skipVectorStore = false } = {}) => {
    const text = displayText.trim();
    if (!text || isStreaming) return;

    isStreaming = true;
    input.disabled = true;
    input.classList.add('chat-input--disabled');
    sendBtn.disabled = true;
    if (twistBtn) twistBtn.disabled = true;

    const pairEl = appendDialoguePair(text, null);

    // Show typing indicator immediately while generating embeddings
    const contentEl = pairEl.querySelector('.dialogue-ai-content');
    if (contentEl) {
      contentEl.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    }

    currentConversation = (await storage.addMessage(currentConversation.id, 'user', text)) || currentConversation;

    try {
      // Build messages array for Ollama using the active Exploration Mode
      const messages = [
        { role: 'system', content: getCurrentSystemPrompt() },
        ...currentConversation.messages.map(m => ({
          role: m.role === 'human' ? 'user' : m.role,
          content: m.content,
        })),
      ];
      messages[messages.length - 1].content = llmPromptText;

      let userMemoryId = null;

      if (!skipVectorStore) {
        const userEmbedding = await ollama.generateEmbedding(text);

        if (userEmbedding) {
          const { ragGlobal, ragThreshold, ragTopK } = ollama.getSettings();
          // Retrieve resonant past memories BEFORE storing the current thought so it does not self-match
          const resonantMemories = ragGlobal
            ? await retrieveGlobalMemories(userEmbedding, ragTopK)
            : await retrieveRelevantMemories(userEmbedding, persistentGameId, ragTopK);
          const highResonanceMemories = resonantMemories.filter(m => m.score > ragThreshold);

          if (highResonanceMemories.length > 0) {
            let contextInjection = `\n\n[SYSTEM NOTE: The human's current thought strongly resonates with these past memories\n`;
            highResonanceMemories.forEach(m => {
              contextInjection += `- ${m.text}\n`;
            });
            contextInjection += `Use this context to weave a deeper narrative.]\n`;

            messages[messages.length - 1].content += contextInjection;
          }

          // Store the current thought and await its SurrealDB record ID
          userMemoryId = await storeVector(text, userEmbedding, 'user', persistentGameId);
        }
      }

      // getAIResponse handles isStreaming = false internally when it finishes
      await getAIResponse(messages);

      const aiResponseText = currentConversation?.messages?.[currentConversation.messages.length - 1]?.content;
      if (aiResponseText && !skipVectorStore) {
        const aiEmbedding = await ollama.generateEmbedding(aiResponseText);
        const aiMemoryId = aiEmbedding
          ? await storeVector(aiResponseText, aiEmbedding, 'ai', persistentGameId)
          : null;

        const targetMemoryId = aiMemoryId || userMemoryId;
        if (targetMemoryId) {
          // Extract concepts asynchronously without blocking the UI
          extractAndStoreConcepts(text, aiResponseText, targetMemoryId);
        }
      }
    } catch (error) {
      console.error(error);
      if (contentEl) {
        contentEl.innerHTML = `<span style="color:var(--wax-seal);">⚠️ Processing error: ${escapeHtml(error.message)}</span>`;
      }
      isStreaming = false;
      input.disabled = false;
      input.classList.remove('chat-input--disabled');
      sendBtn.disabled = false;
      if (twistBtn) twistBtn.disabled = false;
      input.focus();
    }
  };

  const sendMessage = async () => {
    const text = input.value.trim();
    if (!text || isStreaming) return;
    input.value = '';
    await sendTurn(text, text);
  };

  sendBtn.addEventListener('click', sendMessage);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  twistBtn?.addEventListener('click', async () => {
    if (isStreaming) return;
    const twist = drawWildcardTwist(game, usedGameTwist, lastTwistIndex);
    if (twist.isGameTwist) {
      usedGameTwist = true;
    } else {
      lastTwistIndex = twist.index;
    }
    const displayText = `🎲 Twist — ${twist.label}: ${twist.instruction}`;
    const llmPrompt = `[WILDCARD TWIST ACTIVATED: ${twist.label}] ${twist.instruction}\nApply this twist immediately in character and give the human a fresh, concrete move.`;
    await sendTurn(displayText, llmPrompt, { skipVectorStore: true });
  });

  // Exploration Mode selector change
  document.getElementById('mode-select')?.addEventListener('change', (e) => {
    currentMode = setExplorationMode(e.target.value);
    const modeLabel = EXPLORATION_MODES[currentMode]?.label || currentMode;
    showNotification(`Mode: ${modeLabel}`);
  });

  container.querySelector('#save-btn').addEventListener('click', async () => {
    if (currentConversation) {
      await storage.saveConversation(currentConversation);
      showNotification('Dialogue saved to the Chronicle ✓');
    }
  });

  // Export button
  container.querySelector('#export-btn')?.addEventListener('click', async () => {
    if (currentConversation) {
      try {
        const exported = await storage.exportConversation(currentConversation);
        if (exported) showNotification('Chat exported successfully ✓');
      } catch (err) {
        showNotification('❌ Export failed');
        console.error(err);
      }
    }
  });

  // Model selector change
  document.getElementById('model-select')?.addEventListener('change', (e) => {
    ollama.setModel(e.target.value);
  });

  // Automatically start AI greeting in media res if conversation is empty
  if (currentConversation.messages.length === 0) {
    appendDialoguePair(null, null);
    const triggerText = buildOpeningTrigger(game, gameType, currentMode);
    currentConversation = (await storage.addMessage(currentConversation.id, 'user', triggerText)) || currentConversation;
    const initialMessages = [
      { role: 'system', content: getCurrentSystemPrompt() },
      { role: 'user', content: triggerText }
    ];
    getAIResponse(initialMessages);
  }
}

/**
 * Append a dialogue pair to the chat area (side-by-side Reader style)
 */
function appendDialoguePair(humanText, aiText) {
  const messagesEl = document.getElementById('chat-messages');
  const pairEl = document.createElement('div');
  pairEl.className = 'dialogue-entry';

  if (humanText === null || humanText === undefined) {
    pairEl.style.gridTemplateColumns = '1fr';
    pairEl.innerHTML = `
      <div class="dialogue-ai" style="border-left: none; margin-left: 0; padding-left: 0;">
        <div class="dialogue-role">AI Gamer</div>
        <div class="dialogue-text dialogue-ai-content">${aiText ? renderMarkdown(aiText) : '<em>Awaiting response...</em>'}</div>
      </div>
    `;
  } else {
    pairEl.innerHTML = `
        <div class="dialogue-human">
          <div class="dialogue-role">Human Gamer</div>
          <div class="dialogue-text">${renderMarkdown(humanText)}</div>
        </div>
        <div class="vocab-badge"><div class="vocab-badge-label">⊛</div></div>
        <div class="dialogue-ai">
          <div class="dialogue-role">AI Gamer</div>
          <div class="dialogue-text dialogue-ai-content">${aiText ? renderMarkdown(aiText) : '<em>Awaiting response...</em>'}</div>
        </div>
    `;
  }

  pairEl.style.animation = 'messageAppear 0.3s ease-out';
  messagesEl.appendChild(pairEl);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return pairEl;
}

async function getAIResponse(messages) {
  isStreaming = true;
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const twistBtn = document.getElementById('twist-btn');
  const messagesEl = document.getElementById('chat-messages');

  // Disable input during streaming
  if (input) { input.disabled = true; input.classList.add('chat-input--disabled'); }
  if (sendBtn) { sendBtn.disabled = true; }
  if (twistBtn) { twistBtn.disabled = true; }

  // Find the last dialogue pair's AI content area
  const lastPair = messagesEl.querySelector('.dialogue-entry:last-child');
  const contentEl = lastPair?.querySelector('.dialogue-ai-content');

  // Show typing indicator
  if (contentEl) {
    contentEl.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
  }

  try {
    const fullResponse = await ollama.streamChat(messages, (_chunk, full) => {
      if (contentEl) {
        contentEl.innerHTML = renderMarkdown(full);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    });

    // Update vocab badge if possible
    const vocab = extractVocabulary(fullResponse);
    if (vocab && lastPair) {
      const badge = lastPair.querySelector('.vocab-badge-label');
      if (badge) badge.textContent = `+${vocab}`;
    }

    // Completion animation
    if (lastPair) {
      lastPair.querySelector('.dialogue-ai')?.classList.add('message--complete');
    }

    await storage.addMessage(currentConversation.id, 'assistant', fullResponse);
    currentConversation = (await storage.getConversation(currentConversation.id)) || currentConversation;
    storage.addXP(5);

    showNotification('Response complete ✓');
  } catch (err) {
    if (contentEl) {
      contentEl.innerHTML = `<span style="color:var(--wax-seal);">⚠️ Connection error: ${escapeHtml(err.message)}. Make sure Ollama is running at ${escapeHtml(ollama.getSettings().baseUrl)}</span>`;
    }
  }

  // Re-enable input
  if (input) { input.disabled = false; input.classList.remove('chat-input--disabled'); input.focus(); }
  if (sendBtn) { sendBtn.disabled = false; }
  if (twistBtn) { twistBtn.disabled = false; }
  isStreaming = false;
}

function extractVocabulary(text) {
  const matches = text.match(/'([A-Z][A-Za-z\s-]+)'/g);
  if (matches && matches.length > 0) return matches[0].replace(/'/g, '').toUpperCase();
  const caps = text.match(/\b[A-Z]{3,}\b/g);
  if (caps && caps.length > 0) return caps[0];
  return null;
}

async function checkOllamaConnection(container) {
  const dot = container.querySelector('#conn-dot');
  const text = container.querySelector('#conn-text');
  const connected = await ollama.checkConnection();
  if (dot && text) {
    dot.className = `connection-dot connection-dot--${connected ? 'connected' : 'disconnected'}`;
    text.textContent = connected ? 'Connected' : 'Disconnected';
  }
}

async function loadModels(container) {
  const select = container.querySelector('#model-select');
  if (!select) return;
  const models = await ollama.listModels();
  const current = ollama.getSettings().model;
  if (models.length > 0) {
    select.innerHTML = models.map(m =>
      `<option value="${escapeHtml(m.name)}" ${m.name === current ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
    ).join('');
  }
}

function showNotification(text) {
  const notif = document.createElement('div');
  notif.style.cssText = `
    position: fixed; bottom: 20px; right: 20px;
    background: var(--gold); color: var(--ink-black);
    font-family: var(--font-heading); font-size: 0.85rem;
    padding: 12px 24px; border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    animation: messageAppear 0.3s ease-out;
    z-index: 1000;
  `;
  notif.textContent = text;
  document.body.appendChild(notif);
  setTimeout(() => notif.remove(), 3000);
}
