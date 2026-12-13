/**
 * Ollama API Client
 * Connects to local Ollama instance for AI chat, streaming, embeddings, and diagnostics.
 */

const DEFAULT_BASE_URL = 'http://127.0.0.1:11434';
const DEFAULT_MODEL = 'gemma3';
const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_MAX_TOKENS = 2048;
const DEFAULT_TOP_P = 0.9;
const DEFAULT_NUM_CTX = 8192;
const DEFAULT_REPEAT_PENALTY = 1.1;
const DEFAULT_RAG_GLOBAL = false;
const DEFAULT_RAG_THRESHOLD = 0.6;
const DEFAULT_RAG_TOP_K = 5;
const DEFAULT_CONCEPT_EXTRACTION = true;
const DEFAULT_EXTRACTION_MODEL = '';

export const LLM_PRESETS = {
    precise: {
        id: 'precise',
        label: 'Precise',
        temperature: 0.3,
        topP: 0.85,
        repeatPenalty: 1.15,
        maxTokens: 1536,
    },
    balanced: {
        id: 'balanced',
        label: 'Balanced',
        temperature: 0.7,
        topP: 0.9,
        repeatPenalty: 1.1,
        maxTokens: 2048,
    },
    exploratory: {
        id: 'exploratory',
        label: 'Exploratory',
        temperature: 0.95,
        topP: 0.92,
        repeatPenalty: 1.08,
        maxTokens: 2048,
    },
    wild: {
        id: 'wild',
        label: 'Wild',
        temperature: 1.2,
        topP: 0.95,
        repeatPenalty: 1.05,
        maxTokens: 2560,
    },
};

function lsGet(key) {
    try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
        return null;
    }
}

function lsSet(key, val) {
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(key, String(val));
        }
    } catch {
        // Ignore storage errors
    }
}

function isTauri() {
    return typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__;
}

/**
 * Internal fetch wrapper that uses Tauri's Rust-side proxy
 * to bypass CORS and other browser-related networking restrictions.
 */
async function apiFetch(url, options = {}) {
    if (isTauri() && !options.stream) {
        try {
            const { invoke } = await import('@tauri-apps/api/core');

            const responseData = await invoke('ollama_proxy', {
                method: options.method || 'GET',
                url: url,
                body: options.body ? JSON.parse(options.body) : null
            });

            return {
                ok: true,
                json: async () => responseData,
                text: async () => JSON.stringify(responseData),
            };
        } catch (err) {
            console.error('Tauri Rust proxy failed:', err);
        }
    }

    return await fetch(url, options);
}

function getBaseUrl() {
    return lsGet('mhlg_ollama_url') || DEFAULT_BASE_URL;
}

function getModel() {
    return lsGet('mhlg_ollama_model') || DEFAULT_MODEL;
}

export function setBaseUrl(url) {
    lsSet('mhlg_ollama_url', url);
}

export function setModel(model) {
    lsSet('mhlg_ollama_model', model);
}

export const LANGUAGES = [
    'English', 'Spanish', 'French', 'German', 'Japanese',
    'Chinese', 'Portuguese', 'Italian', 'Hindi', 'Arabic', 'Yoruba',
];

const DEFAULT_LANGUAGE = 'English';

export function getLanguage() {
    return lsGet('mhlg_language') || DEFAULT_LANGUAGE;
}

export function setLanguage(lang) {
    lsSet('mhlg_language', lang);
}

const DEFAULT_EMBEDDING_MODEL = 'embeddinggemma';

export function getEmbeddingModel() {
    return lsGet('mhlg_embedding_model') || DEFAULT_EMBEDDING_MODEL;
}

export function setEmbeddingModel(model) {
    lsSet('mhlg_embedding_model', model);
}

export function getTemperature() {
    const val = lsGet('mhlg_ollama_temp');
    return val !== null ? parseFloat(val) : DEFAULT_TEMPERATURE;
}

export function setTemperature(temp) {
    lsSet('mhlg_ollama_temp', temp);
}

export function getMaxTokens() {
    const val = lsGet('mhlg_ollama_max_tokens');
    return val !== null ? parseInt(val, 10) : DEFAULT_MAX_TOKENS;
}

export function setMaxTokens(val) {
    lsSet('mhlg_ollama_max_tokens', val);
}

export function getTopP() {
    const val = lsGet('mhlg_ollama_top_p');
    return val !== null ? parseFloat(val) : DEFAULT_TOP_P;
}

export function setTopP(val) {
    lsSet('mhlg_ollama_top_p', val);
}

export function getNumCtx() {
    const val = lsGet('mhlg_ollama_num_ctx');
    const parsed = val !== null ? parseInt(val, 10) : DEFAULT_NUM_CTX;
    return Number.isFinite(parsed) && parsed >= 512 ? parsed : DEFAULT_NUM_CTX;
}

export function setNumCtx(val) {
    const parsed = parseInt(val, 10);
    lsSet('mhlg_ollama_num_ctx', Number.isFinite(parsed) && parsed >= 512 ? parsed : DEFAULT_NUM_CTX);
}

export function getRepeatPenalty() {
    const val = lsGet('mhlg_ollama_repeat_penalty');
    const parsed = val !== null ? parseFloat(val) : DEFAULT_REPEAT_PENALTY;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_REPEAT_PENALTY;
}

export function setRepeatPenalty(val) {
    const parsed = parseFloat(val);
    lsSet('mhlg_ollama_repeat_penalty', Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_REPEAT_PENALTY);
}

export function getRagGlobal() {
    const val = lsGet('mhlg_rag_global');
    return val !== null ? val === 'true' : DEFAULT_RAG_GLOBAL;
}

export function setRagGlobal(enabled) {
    lsSet('mhlg_rag_global', Boolean(enabled));
}

export function getRagThreshold() {
    const val = lsGet('mhlg_rag_threshold');
    const parsed = val !== null ? parseFloat(val) : DEFAULT_RAG_THRESHOLD;
    return Number.isFinite(parsed) ? Math.min(0.95, Math.max(0.3, parsed)) : DEFAULT_RAG_THRESHOLD;
}

export function setRagThreshold(val) {
    const parsed = parseFloat(val);
    const clamped = Number.isFinite(parsed) ? Math.min(0.95, Math.max(0.3, parsed)) : DEFAULT_RAG_THRESHOLD;
    lsSet('mhlg_rag_threshold', clamped);
}

export function getRagTopK() {
    const val = lsGet('mhlg_rag_topk');
    const parsed = val !== null ? parseInt(val, 10) : DEFAULT_RAG_TOP_K;
    return Number.isFinite(parsed) ? Math.min(15, Math.max(1, parsed)) : DEFAULT_RAG_TOP_K;
}

export function setRagTopK(val) {
    const parsed = parseInt(val, 10);
    const clamped = Number.isFinite(parsed) ? Math.min(15, Math.max(1, parsed)) : DEFAULT_RAG_TOP_K;
    lsSet('mhlg_rag_topk', clamped);
}

export function getConceptExtractionEnabled() {
    const val = lsGet('mhlg_concept_extraction');
    return val !== null ? val === 'true' : DEFAULT_CONCEPT_EXTRACTION;
}

export function setConceptExtractionEnabled(enabled) {
    lsSet('mhlg_concept_extraction', Boolean(enabled));
}

export function getExtractionModel() {
    return lsGet('mhlg_extraction_model') || DEFAULT_EXTRACTION_MODEL;
}

export function setExtractionModel(model) {
    lsSet('mhlg_extraction_model', (model || '').trim());
}

export function getSettings() {
    return {
        baseUrl: getBaseUrl(),
        model: getModel(),
        language: getLanguage(),
        embeddingModel: getEmbeddingModel(),
        temperature: getTemperature(),
        maxTokens: getMaxTokens(),
        topP: getTopP(),
        numCtx: getNumCtx(),
        repeatPenalty: getRepeatPenalty(),
        ragGlobal: getRagGlobal(),
        ragThreshold: getRagThreshold(),
        ragTopK: getRagTopK(),
        conceptExtractionEnabled: getConceptExtractionEnabled(),
        extractionModel: getExtractionModel(),
    };
}

function buildOllamaOptions(settings) {
    return {
        temperature: settings.temperature,
        num_predict: settings.maxTokens,
        top_p: settings.topP,
        num_ctx: settings.numCtx,
        repeat_penalty: settings.repeatPenalty,
    };
}

function isModelInstalled(installedModels, targetName) {
    if (!targetName) return false;
    return installedModels.some(m =>
        m.name === targetName ||
        m.name === `${targetName}:latest` ||
        (!targetName.includes(':') && m.name.startsWith(`${targetName}:`))
    );
}

/**
 * Check if Ollama is reachable
 */
export async function checkConnection() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        const res = await apiFetch(`${getBaseUrl()}/api/tags`, { signal: controller.signal });
        clearTimeout(timeoutId);
        return res.ok;
    } catch {
        return false;
    }
}

/**
 * List available models from Ollama
 */
export async function listModels() {
    try {
        const res = await apiFetch(`${getBaseUrl()}/api/tags`);
        if (!res.ok) throw new Error('Failed to fetch models');
        const data = await res.json();
        return (data.models || []).map(m => ({
            name: m.name,
            size: m.size,
            modified: m.modified_at,
        }));
    } catch (err) {
        console.error('Failed to list models:', err);
        return [];
    }
}

/**
 * 3-Layer Diagnostics: Server reachability + latency, Chat model availability,
 * and Embedding model dimension check against SurrealDB HNSW (768 dims).
 */
export async function runFullDiagnostics() {
    const settings = getSettings();
    const result = {
        reachable: false,
        latencyMs: null,
        models: [],
        chatModel: settings.model,
        chatModelInstalled: false,
        embeddingModel: settings.embeddingModel,
        embeddingModelInstalled: false,
        embeddingDims: null,
        expectedDims: 768,
        error: null,
    };

    const start = Date.now();
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const res = await apiFetch(`${settings.baseUrl}/api/tags`, { signal: controller.signal });
        clearTimeout(timeoutId);
        result.latencyMs = Date.now() - start;
        if (!res.ok) {
            result.error = `HTTP ${res.status}`;
            return result;
        }
        const data = await res.json();
        result.reachable = true;
        result.models = (data.models || []).map(m => ({
            name: m.name,
            size: m.size,
            modified: m.modified_at,
        }));
    } catch (err) {
        result.latencyMs = Date.now() - start;
        result.error = err?.message || 'Connection failed';
        return result;
    }

    result.chatModelInstalled = isModelInstalled(result.models, settings.model);
    result.embeddingModelInstalled = isModelInstalled(result.models, settings.embeddingModel);

    const emb = await generateEmbedding('ping', settings.embeddingModel);
    if (Array.isArray(emb) && emb.length > 0) {
        result.embeddingDims = emb.length;
    }

    return result;
}

/**
 * Send a chat message (non-streaming)
 * @param {Array} messages - [{role: 'system'|'user'|'assistant', content: string}]
 * @param {string} [model] - Override model
 * @returns {Promise<string>} - Assistant response
 */
export async function chat(messages, model) {
    const settings = getSettings();
    const res = await apiFetch(`${getBaseUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: model || getModel(),
            messages,
            stream: false,
            options: buildOllamaOptions(settings),
        }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Ollama error: ${res.status} ${text}`);
    }

    const data = await res.json();
    return data.message?.content || '';
}

/**
 * Send a chat message with streaming response
 * @param {Array} messages - [{role: 'system'|'user'|'assistant', content: string}]
 * @param {Function} onChunk - Callback for each text chunk
 * @param {string} [model] - Override model
 * @returns {Promise<string>} - Full response text
 */
export async function streamChat(messages, onChunk, model) {
    if (isTauri()) {
        try {
            const { invoke, Channel } = await import('@tauri-apps/api/core');
            const onEvent = new Channel();
            let fullResponse = '';

            onEvent.onmessage = (json) => {
                if (json.message?.content) {
                    fullResponse += json.message.content;
                    onChunk(json.message.content, fullResponse);
                }
            };

            const settings = getSettings();
            await invoke('ollama_stream_proxy', {
                url: `${getBaseUrl()}/api/chat`,
                body: {
                    model: model || getModel(),
                    messages,
                    stream: true,
                    options: buildOllamaOptions(settings),
                },
                onEvent
            });

            return fullResponse;
        } catch (err) {
            console.error('Tauri streaming proxy failed:', err);
        }
    }

    const settings = getSettings();
    const res = await apiFetch(`${getBaseUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: model || getModel(),
            messages,
            stream: true,
            options: buildOllamaOptions(settings),
        }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Ollama error: ${res.status} ${text}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let fullResponse = '';
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let newlineIdx;
        while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, newlineIdx).trim();
            buffer = buffer.slice(newlineIdx + 1);
            if (!line) continue;
            try {
                const json = JSON.parse(line);
                if (json.message?.content) {
                    fullResponse += json.message.content;
                    onChunk(json.message.content, fullResponse);
                }
            } catch {
                // Skip malformed lines
            }
        }
    }

    buffer += decoder.decode();
    const remaining = buffer.trim();
    if (remaining) {
        try {
            const json = JSON.parse(remaining);
            if (json.message?.content) {
                fullResponse += json.message.content;
                onChunk(json.message.content, fullResponse);
            }
        } catch {
            // Skip malformed trailing fragment
        }
    }

    return fullResponse;
}

export async function generateEmbedding(text, model) {
    const embeddingModel = model || getEmbeddingModel();
    try {
        const response = await apiFetch(`${getBaseUrl()}/api/embeddings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: embeddingModel,
                prompt: text
            })
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        if (data.embedding) {
            return data.embedding;
        } else {
            console.error("No embedding returned from Ollama:", data);
            return null;
        }
    } catch (error) {
        console.error("Error generating embedding:", error);
        return null;
    }
}
