/**
 * Unified Backup, Restore & SurrealDB Telemetry Service
 */

import { invoke } from '@tauri-apps/api/core';
import { getConversations, saveConversation, getProfile, saveProfile } from './storage.js';
import {
    getSettings,
    setBaseUrl,
    setModel,
    setLanguage,
    setEmbeddingModel,
    setTemperature,
    setMaxTokens,
    setTopP,
    setNumCtx,
    setRepeatPenalty,
    setRagGlobal,
    setRagThreshold,
    setRagTopK,
    setConceptExtractionEnabled,
    setExtractionModel,
} from './ollama.js';
import { getExplorationMode, setExplorationMode } from './prompt-engine.js';
import { getTheme, setTheme, getCustomThemes, addCustomTheme } from './theme.js';
import { getTimeLog } from './timetracker.js';
import { getSchema, saveSchema, getCategories, importAllData, getHiddenBuiltins } from './sovereign.js';
import { akashicRecords } from './vector-memory.js';

function isTauri() {
    return typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__;
}

export async function getDataStats() {
    if (isTauri()) {
        try {
            return await invoke('graph_stats');
        } catch (err) {
            console.error('Failed to read SurrealDB stats:', err);
        }
    }

    const conversations = await getConversations();
    return {
        conversations: conversations.length,
        memories: akashicRecords.length,
        concepts: 0,
        mentions: 0,
        relatedTo: 0,
        dbPath: 'Browser localStorage',
    };
}

export async function clearBrainGraph() {
    if (isTauri()) {
        await invoke('graph_clear_brain');
        return;
    }
    akashicRecords.length = 0;
}

export async function exportFullBackup() {
    const conversations = await getConversations();
    const payload = {
        format: 'mrhlg-full-backup',
        version: '1.0',
        exportedAt: new Date().toISOString(),
        conversations,
        profile: getProfile(),
        settings: getSettings(),
        explorationMode: getExplorationMode(),
        theme: getTheme(),
        customThemes: getCustomThemes(),
        timeLog: getTimeLog(),
        sovereign: {
            schema: getSchema(),
            categories: getCategories(),
            hiddenBuiltins: getHiddenBuiltins(),
        },
    };
    return JSON.stringify(payload, null, 2);
}

export async function importFullBackup(jsonString) {
    let data;
    try {
        data = JSON.parse(jsonString);
    } catch {
        throw new Error('Backup file is not valid JSON');
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Invalid backup format: expected a JSON object');
    }

    const hasKnownSection =
        data.format === 'mrhlg-full-backup' ||
        Array.isArray(data.conversations) ||
        Boolean(data.sovereign) ||
        Boolean(data.profile) ||
        Boolean(data.settings);

    if (!hasKnownSection) {
        throw new Error('Unrecognized backup structure: missing MRHLG backup sections');
    }

    let conversationsRestored = 0;
    if (Array.isArray(data.conversations)) {
        for (const conv of data.conversations) {
            if (conv && conv.id) {
                await saveConversation(conv);
                conversationsRestored++;
            }
        }
    }

    if (data.profile && typeof data.profile === 'object') {
        saveProfile(data.profile);
    }

    if (data.settings && typeof data.settings === 'object') {
        const s = data.settings;
        if (s.baseUrl) setBaseUrl(s.baseUrl);
        if (s.model) setModel(s.model);
        if (s.language) setLanguage(s.language);
        if (s.embeddingModel) setEmbeddingModel(s.embeddingModel);
        if (s.temperature !== undefined) setTemperature(s.temperature);
        if (s.maxTokens !== undefined) setMaxTokens(s.maxTokens);
        if (s.topP !== undefined) setTopP(s.topP);
        if (s.numCtx !== undefined) setNumCtx(s.numCtx);
        if (s.repeatPenalty !== undefined) setRepeatPenalty(s.repeatPenalty);
        if (s.ragGlobal !== undefined) setRagGlobal(s.ragGlobal);
        if (s.ragThreshold !== undefined) setRagThreshold(s.ragThreshold);
        if (s.ragTopK !== undefined) setRagTopK(s.ragTopK);
        if (s.conceptExtractionEnabled !== undefined) setConceptExtractionEnabled(s.conceptExtractionEnabled);
        if (s.extractionModel !== undefined) setExtractionModel(s.extractionModel);
    }

    if (data.explorationMode) {
        setExplorationMode(data.explorationMode);
    }

    let customThemesRestored = 0;
    if (data.customThemes && typeof data.customThemes === 'object') {
        for (const [id, theme] of Object.entries(data.customThemes)) {
            if (theme && theme.css) {
                addCustomTheme(id, theme.name || id, theme.icon || '🎨', theme.description || 'Restored theme', theme.css);
                customThemesRestored++;
            }
        }
    }

    if (data.theme) {
        setTheme(data.theme);
    }

    if (data.timeLog && typeof data.timeLog === 'object' && typeof localStorage !== 'undefined') {
        localStorage.setItem('mhlg_time_log', JSON.stringify(data.timeLog));
    }

    let categoriesRestored = 0;
    if (data.sovereign && typeof data.sovereign === 'object') {
        if (data.sovereign.schema) saveSchema(data.sovereign.schema);
        if (Array.isArray(data.sovereign.categories)) {
            importAllData(JSON.stringify({ categories: data.sovereign.categories }));
            categoriesRestored = data.sovereign.categories.length;
        }
        if (Array.isArray(data.sovereign.hiddenBuiltins) && typeof localStorage !== 'undefined') {
            localStorage.setItem('mhlg_hidden_builtin', JSON.stringify(data.sovereign.hiddenBuiltins));
        }
    }

    return {
        conversationsRestored,
        categoriesRestored,
        customThemesRestored,
    };
}
