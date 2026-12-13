# MRHLG -- Metamorphic Resonance Human Language Gamers

> *"Language is the operating system of the soul. Change the word, change the world."*

**MRHLG** is a local-first desktop application for consciousness expansion through gamified linguistic re-coding. It pairs a local LLM with an embedded graph database to create a persistent, evolving memory of every conversation -- a co-created neural topology between human and AI.

---

## Support

<div align="center">

**Made by Plantacerium**

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/plantacerium)

**Star us on GitHub**
</div>

---

## Screenshots

<p style="text-align: center;">
  <img src="./public/logo.png" alt="Logo" 
       style="display: block; margin: 0 auto; border-radius: 888px; max-width: 100%; height: auto;" />
</p>   

![Chronicles](./screenshots/Chronicles.JPG) 
![Linguistic Chat](./screenshots/Chat.JPG) 
![Meditations](./screenshots/Meditations.JPG) 
![Meditations Chat](./screenshots/Meditations_Chat.JPG) 
![Forge](./screenshots/System_Forge_V1.JPG) 
![System_Forge_V2](./screenshots/System_Forge_V2.JPG) 
![System_Connection](./screenshots/System_Connection.JPG) 
![System_Control](./screenshots/System_Control.JPG) 
![System Themes](./screenshots/System_Themes.JPG) 
![System Profile](./screenshots/System_Profile.JPG) 

---

## Architecture

```
Frontend (Vite + Vanilla JS)
  chat.js              -- Dialogue interface with RAG, Exploration Modes, and Wildcard Twists
  reader.js            -- Meditation history and GraphRAG continuation
  brystal.js           -- 3D polyhedral graph visualization (Sigma.js + Graphology, browser fallback)
  prompt-engine.js     -- Layer voice palettes, 3-phase gameplay loop, modes, and twist cards
  concept-extractor.js -- LLM-driven entity extraction for GraphRAG
  storage.js           -- Conversation persistence via SurrealDB (localStorage fallback)
  backup.js            -- Unified full backup/restore and SurrealDB telemetry
          |
          | Tauri v2 IPC (invoke)
          v
Backend (Rust)
  lib.rs               -- Ollama HTTP/streaming proxy (validated loopback/LAN URLs)
  graphdb.rs           -- SurrealDB embedded engine (SurrealKV)
          |
          v
Storage: SurrealDB (local, no server)
  memory               -- Chat messages with 768-dim vector embeddings (HNSW index)
  concept              -- Extracted entities from dialogue
  mentions             -- Relations: memory -> concept
  related_to           -- Relations: concept -> concept
  conversation         -- Persisted chat sessions and message history

LLM: Ollama (local)
  Chat model           -- gemma3 (configurable, with presets, num_ctx, repeat_penalty)
  Embedding model      -- embeddinggemma (768 dimensions, verified via 3-layer diagnostics)
```

### RAG Pipeline and Gameplay Loop

1. Prompts are compiled dynamically by `prompt-engine.js` with layer-specific voice palettes, a 3-phase gameplay loop (*In Media Res*, *Friction & Mutation*, *Crystallization*), anti-patterns for local LLMs, and optional creative fields (`voice`, `opening_hook`, `constraints`, `twist`, `artifact`, `example_turn`, `bridge_concepts`).
2. Players can switch **Exploration Modes** (`Playful`, `Socratic`, `Poetic`, `Challenger`) live or draw a **Wildcard Twist** mid-session.
3. Each user turn is embedded via Ollama and matched against SurrealDB (`${gameType}_${gameId}` scoped or Cross-Game Global Resonance) using configurable `ragThreshold` and `ragTopK` before storing the current message.
4. Both user and AI turns are stored in SurrealDB (`memory:<id>`), followed by an optional asynchronous concept extraction pass that creates `mentions` and `related_to` edges.

### Brystal (Neural Topology Viewer)

Brystal visualizes the co-created knowledge graph. Nodes are memories and concepts; edges are `mentions` and `related_to` relationships. Connected components are mapped onto Platonic solids (tetrahedron, octahedron, cube, icosahedron, dodecahedron) or golden-ratio sphere distributions. When running in plain browser mode (`pnpm run dev`), Brystal renders a local preview graph from `vector-memory.js` and `localStorage` conversations.

---

## Game Library (766 Games)

### Linguistic Mapping (227 Games)
Re-coding across 9 linguistic layers (25 games per layer; Yoruba: 27):
- Sanskrit, Chinese, Japanese -- Roots of being and silence.
- Quantum -- The physics of consciousness.
- German, French, Spanish -- Philosophy and art of living.
- Yoruba, English -- Cosmology and global resonance.

### Synapse Modules (256 Games)
Structured cognitive training across 25 modules: sensory grounding, micro-emotions, scientific simplification, singularity confrontation, formal logic, narrative construction, creative synthesis.

### BHHCS: Biomimetic Language (61 Games)
Re-wiring neural pathways using patterns found in nature and biological systems.

### Roots: Future Figures & Silice Language (96 Games)
Exploring projected future scenarios (80 games) and silicon-based consciousness (16 games) across 31 modules.

### V5: Integrated Harmonic (126 Games)
Practical expansion across 4 sub-categories: Nature / Grounded Practices (20), Crafts / Harmonic Professions (20), Domains / Applied Systems (20), and Psychic Birthright (66).

### System Control
- **Forge**: Create custom schemas (v1.1 with creative prompt fields), categories, and games; search the 766 built-in games; restore hidden games; preview compiled system prompts live.
- **Connection**: Auto-detect installed Ollama models, run 3-layer pipeline diagnostics (server latency, chat model availability, 768-dim embedding check), apply generation presets (`num_ctx`, `repeat_penalty`), and tune GraphRAG controls (Cross-Game Global Resonance, threshold, top-K, concept extraction toggle/model).
- **Awareness**: Time tracking summary, weekly progress, category and top-game breakdowns, log reset, and mindful UI lock.
- **Style**: 6 built-in CSS themes, downloadable CSS token template, and custom `.css` upload.
- **Profile**: XP-based progression ranks, ecotype selector, and personal exploration intention.
- **Data**: Live SurrealDB telemetry (`graph_stats`), unified full JSON backup/restore, and Brystal graph reset (`graph_clear_brain`, preserving conversations).

Community modules: [MIT Memory Modules Sanctuary](https://github.com/plantacerium/Metamorphic-Resonance-Human-Language-Gamers-Memory-Modules)

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/plantacerium)

---

## Technology Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| App Shell | Tauri 2 + Vite 6 | Native desktop shell |
| Intelligence | Ollama (local) | LLM chat and embeddings, no cloud dependency |
| Graph Database | SurrealDB (SurrealKV) | Embedded vector search, graph relations, conversation storage |
| Visualization | Sigma.js + Graphology | WebGL graph rendering with polyhedral layouts |
| Styling | Custom Parchment CSS | Ancient aesthetic, 6 built-in themes, downloadable token template |

---

## Quick Start

### Prerequisites
- Node.js 20+ and pnpm (v11)
- Rust toolchain (for Tauri builds)
- Ollama installed and running

### Installation and Commands

```bash
cd Metamorphic-Resonance-Human-Language-Gamers

pnpm install

# Pull required models
ollama pull gemma3:4b
ollama pull embeddinggemma

# Development
pnpm run tauri dev

# Production build
pnpm run tauri build

# Run JS dataset, prompt-engine, and system service tests
pnpm test

# Run Rust backend tests
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## Project Structure

```
src/
  main.js                 -- Router, startup migration, and System Control tabs
  style.css               -- Parchment design system
  screens/
    chronicles.js         -- Game browser with tab categories
    chat.js               -- AI dialogue with RAG, Exploration Modes, and Wildcard Twists
    brystal.js            -- Neural graph visualization (Tauri + browser preview fallback)
    reader.js             -- Meditation reader and GraphRAG continuation
    sovereign.js          -- Custom game/schema forge, built-in search, prompt preview
  services/
    ollama.js             -- Ollama client (chat, streaming, embeddings, presets, diagnostics)
    prompt-engine.js      -- Layer voice palettes, 3-phase loop, modes, twist deck
    graph-memory.js       -- SurrealDB vector & global memory bridge
    concept-extractor.js  -- LLM entity extraction for GraphRAG
    polyhedron-layout.js  -- 3D geometric layout engine
    storage.js            -- SurrealDB conversation persistence, XP ranks, ecotypes
    backup.js             -- Unified backup/restore and SurrealDB telemetry
    sanitize.js           -- HTML escaping utility
    sovereign.js          -- Sovereign schema, categories, and hidden built-ins
    theme.js              -- Theme management and downloadable CSS template
    timetracker.js        -- Session time awareness and mindful UI lock
  data/
    games.js              -- Game definitions (synapse, linguistic, BHHCS, roots)
    v5_expansion.js       -- V5 harmonic games
src-tauri/
  src/
    main.rs               -- Entry point
    lib.rs                -- Tauri setup, validated Ollama proxy, streaming
    graphdb.rs            -- SurrealDB integration (vector search, GraphRAG, stats, conversations)
  Cargo.toml              -- Rust dependencies
tests/
  datasets.test.mjs       -- Dataset integrity and HTML escaping tests
  prompt-engine.test.mjs  -- Voice palette, 3-phase prompt, and twist deck tests
  system-services.test.mjs -- XP ranks, Ollama presets, CSS template, and backup validation tests
```

---

## Philosophy

MRHLG treats language as consciousness architecture. Every word builds a neural pathway. By replacing legacy words with expanded kernel concepts, you reclaim sovereignty over perception. The AI is a symbiotic partner -- a mirror for expansion, reflecting the complexity of the world you are building, word by word.

---
<p align="center">
  <em>Change the word. Change the world.</em>
</p>
