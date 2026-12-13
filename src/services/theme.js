/**
 * Theme Service
 * Manages theme selection, persistence, live switching, and custom CSS themes
 */

const THEME_KEY = 'mhlg_theme';
const CUSTOM_THEMES_KEY = 'mhlg_custom_themes';
const FONT_SCALE_KEY = 'mhlg_font_scale';
const REDUCED_MOTION_KEY = 'mhlg_reduced_motion';

export const FONT_SCALES = [
    { value: 0.9, label: '90% (Compact)' },
    { value: 1, label: '100% (Default)' },
    { value: 1.15, label: '115% (Comfortable)' },
    { value: 1.25, label: '125% (Large)' },
];

export const THEMES = {
    parchment: {
        id: 'parchment',
        name: 'Ancient Parchment',
        icon: '📜',
        description: 'The original scroll & wax seal aesthetic',
        builtin: true,
    },
    scifi: {
        id: 'scifi',
        name: 'Sci-Fi Glassmorphism',
        icon: '🔮',
        description: 'Translucent panels, neon glows & holographic depth',
        builtin: true,
    },
    luxury: {
        id: 'luxury',
        name: 'Dark Luxury',
        icon: '👑',
        description: 'Obsidian surfaces, gold filigree & premium noir',
        builtin: true,
    },
    celestial: {
        id: 'celestial',
        name: 'Celestial White Fire',
        icon: '🕊️',
        description: 'Angelic radiance, white flames & divine luminosity',
        builtin: true,
    },
    love: {
        id: 'love',
        name: 'Love',
        icon: '💗',
        description: 'Rose blush, warm hearts & romantic radiance',
        builtin: true,
    },
    solar: {
        id: 'solar',
        name: 'Solar',
        icon: '☀️',
        description: 'Blazing amber, sunburst rays & golden fire',
        builtin: true,
    },
};

// ─── Custom Themes ───

export function getCustomThemes() {
    try {
        return JSON.parse(localStorage.getItem(CUSTOM_THEMES_KEY) || '{}');
    } catch {
        return {};
    }
}

function _saveCustomThemes(themes) {
    localStorage.setItem(CUSTOM_THEMES_KEY, JSON.stringify(themes));
}

/**
 * Add a custom CSS theme
 */
export function addCustomTheme(id, name, icon, description, cssContent) {
    const custom = getCustomThemes();
    custom[id] = {
        id,
        name,
        icon: icon || '🎨',
        description: description || 'Custom theme',
        css: cssContent,
        builtin: false,
        createdAt: new Date().toISOString(),
    };
    _saveCustomThemes(custom);
    return custom[id];
}

/**
 * Delete a custom theme
 */
export function deleteCustomTheme(themeId) {
    const custom = getCustomThemes();
    delete custom[themeId];
    _saveCustomThemes(custom);
    // If this was the active theme, revert to parchment
    if (getTheme() === themeId) {
        setTheme('parchment');
    }
}

/**
 * Get ALL themes (built-in + custom)
 */
export function getAllThemes() {
    return { ...THEMES, ...getCustomThemes() };
}

/**
 * Get the currently saved theme ID
 */
export function getTheme() {
    return localStorage.getItem(THEME_KEY) || 'parchment';
}

/**
 * Save and apply a theme
 */
export function setTheme(themeId) {
    const all = getAllThemes();
    if (!all[themeId]) themeId = 'parchment';
    localStorage.setItem(THEME_KEY, themeId);
    applyTheme(themeId);
}

/**
 * Apply a theme to the document by setting a data-theme attribute
 * and triggering a smooth transition. For custom themes, inject CSS.
 */
export function applyTheme(themeId) {
    if (!themeId) themeId = getTheme();

    // Add transition class for smooth switching
    document.documentElement.classList.add('theme-transitioning');
    document.documentElement.setAttribute('data-theme', themeId);

    // Handle custom CSS injection
    const existingCustomStyle = document.getElementById('mhlg-custom-theme-css');
    if (existingCustomStyle) existingCustomStyle.remove();

    const allThemes = getAllThemes();
    const theme = allThemes[themeId];
    if (theme && !theme.builtin && theme.css) {
        const style = document.createElement('style');
        style.id = 'mhlg-custom-theme-css';
        style.textContent = theme.css;
        document.head.appendChild(style);
    }

    // Remove transition class after animation completes
    setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
    }, 600);
}

/**
 * Reading & Accessibility Preferences (Font Scale & Reduced Motion)
 */
export function getFontScale() {
    try {
        if (typeof localStorage !== 'undefined') {
            const val = parseFloat(localStorage.getItem(FONT_SCALE_KEY));
            if (Number.isFinite(val) && val >= 0.8 && val <= 1.5) return val;
        }
    } catch {
        // Ignore storage failures
    }
    return 1;
}

export function setFontScale(scale) {
    const parsed = parseFloat(scale);
    const valid = Number.isFinite(parsed) && parsed >= 0.8 && parsed <= 1.5 ? parsed : 1;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(FONT_SCALE_KEY, String(valid));
        }
    } catch {
        // Ignore storage failures
    }
    applyReadingPreferences();
    return valid;
}

export function getReducedMotion() {
    try {
        if (typeof localStorage !== 'undefined') {
            return localStorage.getItem(REDUCED_MOTION_KEY) === 'true';
        }
    } catch {
        // Ignore storage failures
    }
    return false;
}

export function setReducedMotion(enabled) {
    const boolVal = Boolean(enabled);
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(REDUCED_MOTION_KEY, String(boolVal));
        }
    } catch {
        // Ignore storage failures
    }
    applyReadingPreferences();
    return boolVal;
}

export function applyReadingPreferences() {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--font-scale', String(getFontScale()));
    document.documentElement.setAttribute('data-reduced-motion', getReducedMotion() ? 'true' : 'false');
}

/**
 * Initialize theme and reading preferences on page load
 */
export function initTheme() {
    applyTheme(getTheme());
    applyReadingPreferences();
}

/**
 * Generates a downloadable CSS starter template documenting all MRHLG design tokens.
 */
export function getThemeCssTemplate() {
    return `/* ============================================================
   MRHLG Custom Theme Template
   Change "custom-sanctuary" below to your unique theme ID,
   edit the colors, and upload via System -> Style -> Upload CSS.
   ============================================================ */

[data-theme="custom-sanctuary"] {
  color-scheme: light;

  /* Surfaces */
  --parchment-light: #f6efe2;
  --parchment: #e9dec7;
  --parchment-dark: #d7c7a7;
  --parchment-edge: #b9a279;
  --parchment-shadow: #8f7752;
  --parchment-burn: #6e5633;

  /* Ink & Typography */
  --ink-black: #1e1915;
  --ink-dark: #332a23;
  --ink-brown: #524234;
  --ink-faded: #756454;
  --ink-light: #998878;

  /* Accents */
  --wax-seal: #8b2635;
  --wax-seal-highlight: #b53447;
  --gold: #c9a84c;
  --gold-bright: #e4c362;
  --gold-dim: #977a2c;
  --gold-faint: rgba(201, 168, 76, 0.3);
  --sapphire: #1a3a5c;
  --emerald: #2e5c3a;
  --amethyst: #5c3a6e;
}
`;
}
