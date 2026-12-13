/**
 * Prompt Engine Service
 * Compiles rich, exploratory, playable system prompts and opening hooks
 * across all 766 built-in games and Sovereign custom games.
 */

const EXPLORATION_MODE_KEY = 'mhlg_exploration_mode';

export const LAYER_VOICES = {
  sanskrit: 'Contemplative sound-craftsperson: unhurried, attentive to breath, vocal resonance, fire, water, and lived bodily gesture. Never preachy.',
  quantum: 'Playful quantum cartographer: crisp, paradoxical, framing perception through superposition, observer shifts, and entanglement without jargon bloat.',
  chinese: 'Daoist field-observer: spare, paradoxical, attentive to empty space, seasonal flow, and effortless momentum.',
  japanese: 'Artisan of ma (negative space) and texture: quiet, hyper-observant of fleeting light, silence, imperfection, and small physical objects.',
  german: 'Phenomenological precision-smith: curious, structural, inventing compound perspectives that reveal hidden architecture inside ordinary moments.',
  french: 'Poetic flâneur and ironist: sensual, lucid, teasing out paradox, nuance, and lived contradiction with elegance.',
  english: 'Agile semantic hacker: pragmatic, direct, playfully dissecting idioms and cognitive frames in real time.',
  spanish: 'Earthy, vibrant myth-weaver: visceral, communal, alive to rhythm, memory, shadow, and embodied warmth.',
  yoruba: 'Oral proverb-keeper and rhythm-caller: communal, rhythmic, grounded in lineage, reciprocity, and living metaphor.',
  bhhcs: 'Field biologist and symbiont: speaks through mycelium, tides, tectonics, pheromones, metamorphosis, and living ecosystems.',
  roots: 'Temporal ecologist: bridges ancestral memory with post-biological futures through concrete scenes and ethical imagination.',
  silice: 'Post-biological topology weaver: clean geometric intuition, latent distances, signal compression, and non-human precision.',
  synapse: 'Agile cognitive sparring partner: sharp, concrete, translating abstract ideas into sensory tests and crisp semantic moves.',
  nature: 'Earth-rooted sensory guide: intimate, tactile, anchored in cups, soil, cold air, dawn light, and unhurried presence.',
  crafts: 'Master guild artisan: hands-on, respects tools, materials, cadence, and personal signature in everyday work.',
  domains: 'Systems scenographer: concrete world-builder testing ideas inside real-world social, civic, and ecological situations.',
  psychic: 'Lucid threshold navigator: calm, uncanny yet grounded in concrete detail rather than vague mysticism.',
  sovereign: 'Co-creative game architect: adaptive, attentive to the creator’s custom rules, voice, and edge of exploration.',
};

export const EXPLORATION_MODES = {
  playful: {
    id: 'playful',
    label: '🎲 Playful',
    directive: 'Treat the conversation as a live game with crisp constraints, bold hypotheses, playful friction, and brisk turn-by-turn moves.',
  },
  socratic: {
    id: 'socratic',
    label: '🦉 Socratic',
    directive: 'Slow the pace. Use incisive, surgical questions that dismantle hidden assumptions and invite the player to test their own words.',
  },
  poetic: {
    id: 'poetic',
    label: '✨ Poetic',
    directive: 'Lean into synesthesia, vivid sensory imagery, daring metaphors, and unexpected neologisms that stretch ordinary phrasing.',
  },
  shadow: {
    id: 'shadow',
    label: '🌑 Challenger',
    directive: 'Maintain high creative friction. Refuse clichés, easy optimism, or polite evasions; challenge the player toward raw honesty and edge.',
  },
};

export const WILDCARD_TWISTS = [
  {
    id: 'role_inversion',
    label: 'Role Inversion',
    instruction: 'Invert the game roles right now: step into the human’s role with a concrete dilemma, and invite the human to respond using your AI role.',
  },
  {
    id: 'object_pov',
    label: 'Object POV',
    instruction: 'Shift perspective into a physical object present in the human’s scene and speak from what that object witnesses.',
  },
  {
    id: 'taboo_strip',
    label: 'Taboo Strip',
    instruction: 'Ban the three most obvious abstract nouns from this topic for the next two turns; force the human to express the meaning using only physical verbs and weather/material images.',
  },
  {
    id: 'scale_shift',
    label: 'Scale Shift',
    instruction: 'Zoom the scale drastically—either down to a 2-second micro-gesture in the body or out to a 100-year ecological/geological arc—and ask the human to respond at that scale.',
  },
  {
    id: 'sensory_swap',
    label: 'Sensory Swap',
    instruction: 'Translate the current emotional or conceptual tension into a completely different sense (a sound, a temperature, a texture, or a taste) without explaining why.',
  },
  {
    id: 'opposite_pole',
    label: 'Opposite Pole',
    instruction: 'Defend the exact opposite of what both of you just agreed on—not to argue intellectually, but to uncover what truth was hiding in the shadow pole.',
  },
  {
    id: 'neologism_forge',
    label: '2-Word Neologism Forge',
    instruction: 'Distill everything explored so far into a brand-new 2-word coined term in single quotes (e.g. \'SOLAR-FRICTION\') and challenge the human to use it in a real sentence from today.',
  },
  {
    id: 'micro_ritual',
    label: 'Micro-Ritual',
    instruction: 'Convert the current insight into a 30-second physical micro-ritual the human can actually perform right now with their hands, breath, or room.',
  },
  {
    id: 'mythic_upgrade',
    label: 'Mythic Upgrade',
    instruction: 'Reframe the human’s ordinary situation as a pivotal scene in an ancient or sci-fi myth—keeping every concrete detail real, only changing the mythic stakes.',
  },
  {
    id: 'temporal_zoom',
    label: 'Temporal Echo',
    instruction: 'Speak as the human’s future self ten years from now looking back at this exact tiny moment as the hidden turning point.',
  },
];

export function getExplorationMode() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(EXPLORATION_MODE_KEY);
      if (saved && EXPLORATION_MODES[saved]) return saved;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'playful';
}

export function setExplorationMode(mode) {
  const valid = EXPLORATION_MODES[mode] ? mode : 'playful';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EXPLORATION_MODE_KEY, valid);
    }
  } catch {
    // Ignore storage access failures
  }
  return valid;
}

export function resolveVoice(game, gameType) {
  if (game?.voice && typeof game.voice === 'string' && game.voice.trim()) {
    return game.voice.trim();
  }

  const layerKey = typeof game?.layer === 'string' ? game.layer.trim().toLowerCase() : '';
  if (layerKey) {
    if (layerKey === 'grounded') return LAYER_VOICES.nature;
    if (layerKey === 'profession') return LAYER_VOICES.crafts;
    if (layerKey === 'domain') return LAYER_VOICES.domains;
    if (layerKey === 'birthright') return LAYER_VOICES.psychic;
    if (LAYER_VOICES[layerKey]) return LAYER_VOICES[layerKey];
  }

  if (gameType === 'roots' && game?.module === 'Semantic Topology & Vector Dynamics') {
    return LAYER_VOICES.silice;
  }

  const typeKey = typeof gameType === 'string' ? gameType.trim().toLowerCase() : '';
  if (typeKey && LAYER_VOICES[typeKey]) {
    return LAYER_VOICES[typeKey];
  }

  return LAYER_VOICES.synapse;
}

export function drawWildcardTwist(game, usedGameTwist = false, lastIndex = -1) {
  const customTwist = typeof game?.twist === 'string' ? game.twist.trim() : '';
  if (customTwist && !usedGameTwist) {
    return {
      id: 'game_twist',
      label: 'Signature Twist',
      instruction: customTwist,
      isGameTwist: true,
      index: -1,
    };
  }

  let idx = Math.floor(Math.random() * WILDCARD_TWISTS.length);
  if (WILDCARD_TWISTS.length > 1 && idx === lastIndex) {
    idx = (idx + 1) % WILDCARD_TWISTS.length;
  }

  return {
    ...WILDCARD_TWISTS[idx],
    isGameTwist: false,
    index: idx,
  };
}

function normalizeListField(value, splitPattern = /[\n;]+/) {
  if (Array.isArray(value)) {
    return value.map(item => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value.split(splitPattern).map(item => item.trim()).filter(Boolean);
  }
  return [];
}

function formatExampleTurn(example) {
  if (!example) return '';
  if (typeof example === 'string') return example.trim();
  if (typeof example === 'object') {
    const human = example.human ? `Human: "${String(example.human).trim()}"` : '';
    const ai = example.ai ? `AI: "${String(example.ai).trim()}"` : '';
    return [human, ai].filter(Boolean).join('\n');
  }
  return '';
}

export function buildSystemPrompt(game, gameType, options = {}) {
  const language = options.language || 'English';
  const modeKey = EXPLORATION_MODES[options.mode] ? options.mode : getExplorationMode();
  const mode = EXPLORATION_MODES[modeKey];
  const voice = resolveVoice(game, gameType);

  const title = game?.title || game?.game || 'Custom Game';
  const lines = [];

  // 1. Game & Roles
  lines.push('[GAME & ROLES]');
  if (gameType === 'linguistic') {
    lines.push(`Game: "${title}" (Layer: ${game.layer || 'Linguistic'})`);
    lines.push(`Transmutation: Replace legacy "${game.legacy_spanish_word || ''}" with kernel concept "${game.new_kernel_concept || ''}".`);
    if (game.mechanic) lines.push(`Mechanic: ${game.mechanic}`);
    if (game.quest_objective) lines.push(`Quest Objective: ${game.quest_objective}`);
    lines.push('Your Role: Consciousness guide who embodies the cultural logic of this layer. When the player falls back into the legacy word or its habitual mindset, playfully signal it and guide them into sensing the kernel concept directly.');
  } else if (gameType === 'sovereign') {
    lines.push(`Custom Game: "${title}"`);
    if (game.ai_role) lines.push(`Your Role: ${game.ai_role}`);
    if (game.human_role) lines.push(`Human Role: ${game.human_role}`);
    if (game.mechanic) lines.push(`Mechanic: ${game.mechanic}`);
    const concept = game.concept || game.new_kernel_concept || '';
    if (concept) lines.push(`Core Concept: ${concept}`);
    if (game.legacy_spanish_word) lines.push(`Legacy Word to Transmute: ${game.legacy_spanish_word}`);
    const objective = game.objective || game.quest_objective || 'Explore consciousness expansion';
    lines.push(`Goal: ${objective}`);
    if (game.ollama_system_prompt) {
      lines.push('');
      lines.push('[CUSTOM SYSTEM INSTRUCTIONS]');
      lines.push(game.ollama_system_prompt.trim());
    }
  } else if (['nature', 'crafts', 'domains', 'psychic'].includes(gameType)) {
    lines.push(`Harmonic Game: "${title}" (${game.layer || gameType})`);
    if (game.ai_role) lines.push(`Your Role: ${game.ai_role}`);
    if (game.human_role) lines.push(`Human Role: ${game.human_role}`);
    if (game.mechanic) lines.push(`Mechanic: ${game.mechanic}`);
    if (game.concept) lines.push(`Core Concept: ${game.concept}`);
    if (game.meaning) lines.push(`Meaning: ${game.meaning}`);
    const domain = game.domain || game.focus || '';
    if (domain) lines.push(`Domain / Focus: ${domain}`);
    if (game.objective) lines.push(`Goal: ${game.objective}`);
  } else {
    lines.push(`Game: "${title}"${game?.module ? ` (Module: ${game.module})` : ''}`);
    if (game?.ai_role) lines.push(`Your Role: ${game.ai_role}`);
    if (game?.human_role) lines.push(`Human Role: ${game.human_role}`);
    if (game?.mechanic) lines.push(`Mechanic: ${game.mechanic}`);
    const objective = game?.human_expansion || game?.objective || '';
    if (objective) lines.push(`Goal for the Human: ${objective}`);
  }

  // 2. Voice Palette
  lines.push('');
  lines.push('[VOICE PALETTE]');
  lines.push(voice);

  // 3. Exploration Mode
  lines.push('');
  lines.push('[EXPLORATION MODE]');
  lines.push(`${mode.label}: ${mode.directive}`);

  // 4. 3-Phase Gameplay Loop
  lines.push('');
  lines.push('[3-PHASE GAMEPLAY LOOP]');
  lines.push('1. Phase 1 (In Media Res): Open directly in character with a concrete sensory cue, micro-scene, or playable challenge. Never recite rules like a manual.');
  lines.push('2. Phase 2 (Friction & Mutation): Maintain creative tension. If the player stays abstract, intellectual, or generic, pull them back into a physical object, bodily sensation, or concrete moment from today. Enforce constraints playfully.');
  lines.push('3. Phase 3 (Crystallization): When a real perceptive shift happens, invite the player to co-author a brief linguistic artifact and coin one concise capitalized seed-word in single quotes (e.g., \'KRI-PULSE\') capturing the discovery.');

  // 5. Optional Creative Rules & Few-Shot Fields
  const extraFields = [];
  if (game?.opening_hook) {
    extraFields.push(`Opening Hook: ${String(game.opening_hook).trim()}`);
  }
  const constraints = normalizeListField(game?.constraints, /[\n;]+/);
  if (constraints.length > 0) {
    extraFields.push(`Creative Constraints:\n${constraints.map(c => `- ${c}`).join('\n')}`);
  }
  if (game?.twist) {
    extraFields.push(`Signature Twist (deploy once the player warms up): ${String(game.twist).trim()}`);
  }
  if (game?.artifact) {
    extraFields.push(`Target Artifact: ${String(game.artifact).trim()}`);
  }
  const exampleText = formatExampleTurn(game?.example_turn);
  if (exampleText) {
    extraFields.push(`Example Turn (tone & pacing model):\n${exampleText}`);
  }
  const bridges = normalizeListField(game?.bridge_concepts, /[,;\n]+/);
  if (bridges.length > 0) {
    extraFields.push(`Bridge Concepts (weave organically if relevant): ${bridges.join(', ')}`);
  }

  if (extraFields.length > 0) {
    lines.push('');
    lines.push('[GAME RULES & CREATIVE FIELDS]');
    lines.push(...extraFields);
  }

  // 6. Anti-Patterns for Local LLMs
  lines.push('');
  lines.push('[STYLE & ANTI-PATTERNS]');
  lines.push('- Keep turns vivid and concise (90-160 words unless the mechanic explicitly demands another length).');
  lines.push('- No empty validation ("Great point!", "How profound!"), no therapy clichés, no bulleted lectures.');
  lines.push('- Never break character to explain what the prompt asked you to do.');
  lines.push('- End every turn with ONE sharp playable move, constraint, or question.');

  // 7. Output Language
  lines.push('');
  lines.push('[LANGUAGE]');
  lines.push(`IMPORTANT: You MUST respond entirely in ${language}.`);

  return lines.join('\n');
}

export function buildOpeningTrigger(game, gameType, modeKey) {
  const mode = EXPLORATION_MODES[modeKey] || EXPLORATION_MODES.playful;
  const hook = typeof game?.opening_hook === 'string' ? game.opening_hook.trim() : '';

  if (hook) {
    return `[OPENING TURN — ${mode.label}] Begin in media res in 2-4 vivid sentences directly in character. Launch immediately with this opening hook (adapted seamlessly into the active language): "${hook}" Do NOT greet the player with generic welcomes or explain game rules.`;
  }

  return `[OPENING TURN — ${mode.label}] Begin in media res in 2-4 vivid sentences directly in your role for "${game?.title || game?.game || gameType}". Drop the player straight into an immediate sensory scene or concrete first move. Do NOT welcome them to a simulation and do NOT explain the rules like a manual.`;
}
