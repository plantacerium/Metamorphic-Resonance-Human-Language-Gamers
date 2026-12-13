/**
 * Local Storage & SurrealDB Persistence Service
 * Manages conversations (SurrealDB in Tauri, localStorage fallback in browser),
 * user profile, and export utilities.
 */

import { invoke } from '@tauri-apps/api/core';

const KEYS = {
    CONVERSATIONS: 'mhlg_conversations',
    CONVERSATIONS_MIGRATED: 'mhlg_conversations_migrated',
    PROFILE: 'mhlg_profile',
    SETTINGS: 'mhlg_settings',
};

function isTauri() {
    return !!window.__TAURI_INTERNALS__;
}

function getLocalConversations() {
    try {
        return JSON.parse(localStorage.getItem(KEYS.CONVERSATIONS) || '[]');
    } catch {
        return [];
    }
}

function saveLocalConversations(all) {
    localStorage.setItem(KEYS.CONVERSATIONS, JSON.stringify(all));
}

function normalizeConversation(conv) {
    const now = new Date().toISOString();
    return {
        id: String(conv.id),
        gameId: String(conv.gameId ?? ''),
        gameType: conv.gameType || 'synapse',
        gameTitle: conv.gameTitle || 'Untitled Meditation',
        module: conv.module ?? null,
        icon: conv.icon ?? null,
        messages: Array.isArray(conv.messages)
            ? conv.messages.map(m => ({
                role: String(m.role || 'user'),
                content: String(m.content || ''),
                timestamp: m.timestamp || now,
            }))
            : [],
        createdAt: conv.createdAt || now,
        updatedAt: conv.updatedAt || conv.createdAt || now,
    };
}

// --- Conversations ---

export async function migrateLocalStorageConversations() {
    if (!isTauri()) return;
    if (localStorage.getItem(KEYS.CONVERSATIONS_MIGRATED) === '1') return;

    const legacy = getLocalConversations();
    try {
        for (const conv of legacy) {
            if (!conv || !conv.id) continue;
            await invoke('conv_upsert', { conv: normalizeConversation(conv) });
        }
        localStorage.setItem(KEYS.CONVERSATIONS_MIGRATED, '1');
        localStorage.removeItem(KEYS.CONVERSATIONS);
    } catch (err) {
        console.error('Failed to migrate conversations to SurrealDB:', err);
    }
}

export async function saveConversation(conv) {
    const normalized = normalizeConversation(conv);
    if (isTauri()) {
        await invoke('conv_upsert', { conv: normalized });
        return normalized;
    }
    const all = getLocalConversations();
    const existing = all.findIndex(c => c.id === normalized.id);
    if (existing >= 0) {
        all[existing] = normalized;
    } else {
        all.unshift(normalized);
    }
    saveLocalConversations(all);
    return normalized;
}

export async function getConversations() {
    if (isTauri()) {
        try {
            return await invoke('conv_list');
        } catch (err) {
            console.error('Failed to load conversations from SurrealDB:', err);
            return [];
        }
    }
    return getLocalConversations();
}

export async function getConversation(id) {
    if (isTauri()) {
        try {
            return (await invoke('conv_get', { id: String(id) })) || null;
        } catch (err) {
            console.error('Failed to get conversation from SurrealDB:', err);
            return null;
        }
    }
    return getLocalConversations().find(c => c.id === id) || null;
}

export async function deleteConversation(id) {
    if (isTauri()) {
        await invoke('conv_delete', { id: String(id) });
        return;
    }
    const all = getLocalConversations().filter(c => c.id !== id);
    saveLocalConversations(all);
}

/**
 * Create a new conversation object
 */
export function createConversation(game, gameType = 'synapse') {
    const rawId = game.synapse_id ?? game.id ?? '';
    return {
        id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        gameId: String(rawId),
        gameType,
        gameTitle: game.game || game.title || 'Untitled Meditation',
        module: game.module || game.layer || null,
        icon: game.icon || null,
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
}

export async function addMessage(convId, role, content) {
    const conv = await getConversation(convId);
    if (!conv) return null;
    conv.messages.push({
        role,
        content,
        timestamp: new Date().toISOString(),
    });
    conv.updatedAt = new Date().toISOString();
    return await saveConversation(conv);
}

// --- User Profile ---

export const PROFILE_RANKS = [
    { name: 'Seeker', minXp: 0 },
    { name: 'Explorer', minXp: 50 },
    { name: 'Linguistic Weaver', minXp: 200 },
    { name: 'Resonance Architect', minXp: 500 },
    { name: 'Consciousness Sovereign', minXp: 1000 },
    { name: 'Metamorphic Legend', minXp: 2500 },
];

export const PROFILE_ECOTYPES = [
    '',
    'Forest / Mycelial',
    'Oceanic / Tidal',
    'Solar / Desert',
    'Mountain / Tectonic',
    'Quantum / Silice',
    'Urban / Civic',
];

export function getRankForXP(xp = 0) {
    const numericXp = Math.max(0, Number(xp) || 0);
    let currentIdx = 0;
    for (let i = 0; i < PROFILE_RANKS.length; i++) {
        if (numericXp >= PROFILE_RANKS[i].minXp) {
            currentIdx = i;
        }
    }
    const current = PROFILE_RANKS[currentIdx];
    const next = PROFILE_RANKS[currentIdx + 1] || null;
    if (!next) {
        return {
            name: current.name,
            minXp: current.minXp,
            nextRankName: null,
            nextRankXp: null,
            progressPct: 100,
        };
    }
    const span = next.minXp - current.minXp;
    const progressPct = span > 0 ? Math.min(100, Math.round(((numericXp - current.minXp) / span) * 100)) : 100;
    return {
        name: current.name,
        minXp: current.minXp,
        nextRankName: next.name,
        nextRankXp: next.minXp,
        progressPct,
    };
}

export function getProfile() {
    try {
        return JSON.parse(localStorage.getItem(KEYS.PROFILE) || '{}');
    } catch {
        return {};
    }
}

export function saveProfile(profile) {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
}

export function initProfile() {
    const existing = getProfile();
    if (!existing.name) {
        saveProfile({
            name: 'Gamer',
            ecotype: null,
            xp: 0,
            gamesPlayed: 0,
            createdAt: new Date().toISOString(),
        });
    }
    return getProfile();
}

export function addXP(amount) {
    const profile = getProfile();
    profile.xp = (profile.xp || 0) + amount;
    profile.gamesPlayed = (profile.gamesPlayed || 0) + 1;
    saveProfile(profile);
    return profile;
}

export async function updateConversationTitle(id, title) {
    const updatedAt = new Date().toISOString();
    if (isTauri()) {
        await invoke('conv_update_title', {
            id: String(id),
            title,
            updatedAt,
        });
        return await getConversation(id);
    }
    const conv = await getConversation(id);
    if (!conv) return null;
    conv.gameTitle = title;
    conv.updatedAt = updatedAt;
    return await saveConversation(conv);
}

/**
 * Export a conversation to a local file using Tauri's dialog and fs plugins
 */
export async function exportConversation(conv) {
    if (!isTauri()) {
        // Fallback for web (though this app is primarily Tauri)
        const blob = new Blob([JSON.stringify(conv, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mhlg_export_${conv.id}.json`;
        a.click();
        URL.revokeObjectURL(url);
        return true;
    }

    try {
        const { save } = await import('@tauri-apps/plugin-dialog');
        const { writeTextFile } = await import('@tauri-apps/plugin-fs');

        const safeName = (conv.gameTitle || 'chat').replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const filePath = await save({
            filters: [{
                name: 'JSON',
                extensions: ['json']
            }, {
                name: 'Markdown',
                extensions: ['md']
            }],
            defaultPath: `mhlg_chat_${safeName}.md`
        });

        if (filePath) {
            let content = '';
            if (filePath.endsWith('.json')) {
                content = JSON.stringify(conv, null, 2);
            } else {
                // Formatting as Markdown
                content = `# ${conv.gameTitle}\n`;
                content += `Date: ${new Date(conv.createdAt).toLocaleString()}\n`;
                content += `Module: ${conv.module || ''}\n\n`;
                content += `---\n\n`;

                conv.messages.forEach(m => {
                    const role = (m.role === 'human' || m.role === 'user') ? 'Gamer' : 'AI';
                    content += `### ${role} (${new Date(m.timestamp).toLocaleTimeString()})\n\n${m.content}\n\n`;
                });
            }

            await writeTextFile(filePath, content);
            return true;
        }
    } catch (err) {
        console.error('Failed to export conversation:', err);
        throw err;
    }
    return false;
}
