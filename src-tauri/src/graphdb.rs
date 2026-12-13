use serde::{Deserialize, Serialize};
use std::sync::Arc;
use surrealdb::engine::local::{Db, SurrealKv};
use surrealdb::sql::Thing;
use surrealdb::Surreal;
use tauri::{AppHandle, Manager, State};

pub struct GraphDbState {
    pub db: Arc<Surreal<Db>>,
    pub db_path: String,
}

#[derive(Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BrainStats {
    pub conversations: usize,
    pub memories: usize,
    pub concepts: usize,
    pub mentions: usize,
    pub related_to: usize,
    pub db_path: String,
}

#[derive(Debug, Deserialize)]
struct CountRow {
    count: usize,
}

#[derive(Debug, Serialize, Deserialize)]
struct Memory {
    text: String,
    role: String,
    game_id: String,
    embedding: Vec<f32>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct QueryResult {
    pub id: Option<String>,
    pub text: String,
    pub role: String,
    pub score: f32,
}

#[derive(Debug, Deserialize)]
struct RawQueryResult {
    id: Thing,
    text: String,
    role: String,
    score: f32,
}

#[derive(Debug, Deserialize)]
struct MemRecord {
    id: Thing,
    text: String,
    role: String,
}

#[derive(Debug, Deserialize)]
struct CreatedIdRecord {
    id: Thing,
}

#[derive(Debug, Deserialize)]
struct ConceptRecord {
    id: Thing,
    name: String,
}

#[derive(Debug, Deserialize)]
struct RelRecord {
    id: Thing,
    #[serde(rename = "in")]
    in_id: Thing,
    #[serde(rename = "out")]
    out_id: Thing,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportNode {
    pub id: String,
    pub label: String,
    pub group: String,
    pub full_text: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportEdge {
    pub id: String,
    pub source: String,
    pub target: String,
    pub rel_type: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BrainGraph {
    pub nodes: Vec<ExportNode>,
    pub edges: Vec<ExportEdge>,
}

#[derive(Debug, Deserialize)]
pub struct ConceptInput {
    pub name: String,
    pub description: String,
}

#[derive(Debug, Deserialize)]
pub struct RelationInput {
    pub from: String,
    pub to: String,
    pub strength: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ConversationPayload {
    pub id: String,
    pub game_id: serde_json::Value,
    pub game_type: String,
    pub game_title: String,
    pub module: Option<String>,
    pub icon: Option<String>,
    pub messages: Vec<ChatMessage>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct DbConversation {
    conv_id: String,
    game_id: String,
    game_type: String,
    game_title: String,
    module: Option<String>,
    icon: Option<String>,
    messages: Vec<ChatMessage>,
    created_at: String,
    updated_at: String,
}

fn json_value_to_game_id(val: &serde_json::Value) -> String {
    match val {
        serde_json::Value::String(s) => s.clone(),
        serde_json::Value::Number(n) => n.to_string(),
        other => other.to_string(),
    }
}

impl From<ConversationPayload> for DbConversation {
    fn from(p: ConversationPayload) -> Self {
        Self {
            conv_id: p.id,
            game_id: json_value_to_game_id(&p.game_id),
            game_type: p.game_type,
            game_title: p.game_title,
            module: p.module,
            icon: p.icon,
            messages: p.messages,
            created_at: p.created_at,
            updated_at: p.updated_at,
        }
    }
}

impl From<DbConversation> for ConversationPayload {
    fn from(d: DbConversation) -> Self {
        Self {
            id: d.conv_id,
            game_id: serde_json::Value::String(d.game_id),
            game_type: d.game_type,
            game_title: d.game_title,
            module: d.module,
            icon: d.icon,
            messages: d.messages,
            created_at: d.created_at,
            updated_at: d.updated_at,
        }
    }
}

pub async fn init_schema(db: &Surreal<Db>) -> Result<(), String> {
    let schema = r#"
        DEFINE TABLE IF NOT EXISTS memory SCHEMAFULL;
        DEFINE FIELD IF NOT EXISTS text      ON memory TYPE string;
        DEFINE FIELD IF NOT EXISTS role      ON memory TYPE string;
        DEFINE FIELD IF NOT EXISTS game_id   ON memory TYPE string;
        DEFINE FIELD IF NOT EXISTS embedding ON memory TYPE array<float>;
        DEFINE INDEX IF NOT EXISTS idx_mem_vec ON memory FIELDS embedding
            HNSW DIMENSION 768 DIST COSINE;

        DEFINE TABLE IF NOT EXISTS concept SCHEMAFULL;
        DEFINE FIELD IF NOT EXISTS name        ON concept TYPE string;
        DEFINE FIELD IF NOT EXISTS description ON concept TYPE string;
        DEFINE INDEX IF NOT EXISTS idx_concept_name ON concept FIELDS name UNIQUE;

        DEFINE TABLE IF NOT EXISTS mentions SCHEMAFULL TYPE RELATION;
        DEFINE FIELD IF NOT EXISTS confidence ON mentions TYPE float;

        DEFINE TABLE IF NOT EXISTS related_to SCHEMAFULL TYPE RELATION;
        DEFINE FIELD IF NOT EXISTS strength ON related_to TYPE float;

        DEFINE TABLE IF NOT EXISTS conversation SCHEMALESS;
        DEFINE FIELD IF NOT EXISTS conv_id ON conversation TYPE string;
        DEFINE INDEX IF NOT EXISTS idx_conv_id ON conversation FIELDS conv_id UNIQUE;
    "#;

    db.query(schema).await.map_err(|e| e.to_string())?;
    Ok(())
}

pub async fn init_graphdb(app_handle: &AppHandle) -> Result<(), String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;

    let db_path = app_data_dir.join("surrealdb");
    let db_path_str = db_path
        .to_str()
        .ok_or_else(|| "Invalid SurrealDB path".to_string())?;

    // Connect to embedded SurrealKV
    let db = Surreal::new::<SurrealKv>(db_path_str)
        .await
        .map_err(|e| e.to_string())?;

    db.use_ns("mhlg")
        .use_db("graphrag")
        .await
        .map_err(|e| e.to_string())?;

    init_schema(&db).await?;

    app_handle.manage(GraphDbState {
        db: Arc::new(db),
        db_path: db_path_str.to_string(),
    });

    println!("SurrealDB (GraphRAG) initialized successfully");
    Ok(())
}

pub async fn store_memory_inner(
    db: &Surreal<Db>,
    text: String,
    embedding: Vec<f32>,
    role: String,
    game_id: String,
) -> Result<String, String> {
    let memory = Memory {
        text,
        role,
        game_id,
        embedding,
    };

    let created: Option<CreatedIdRecord> = db
        .create("memory")
        .content(memory)
        .await
        .map_err(|e| e.to_string())?;

    created
        .map(|r| r.id.to_string())
        .ok_or_else(|| "Failed to create memory record".to_string())
}

#[tauri::command]
pub async fn graph_store_memory(
    text: String,
    embedding: Vec<f32>,
    role: String,
    game_id: String,
    state: State<'_, GraphDbState>,
) -> Result<String, String> {
    store_memory_inner(&state.db, text, embedding, role, game_id).await
}

pub async fn search_memory_inner(
    db: &Surreal<Db>,
    embedding: Vec<f32>,
    game_id: String,
    top_k: u32,
) -> Result<Vec<QueryResult>, String> {
    let query = format!(
        r#"
        SELECT id, text, role, vector::similarity::cosine(embedding, $query_vec) AS score
        FROM memory
        WHERE game_id = $game_id AND embedding <|{}, COSINE|> $query_vec
        ORDER BY score DESC
        LIMIT $limit;
    "#,
        top_k
    );

    let mut response = db
        .query(&query)
        .bind(("query_vec", embedding))
        .bind(("game_id", game_id))
        .bind(("limit", top_k))
        .await
        .map_err(|e| e.to_string())?;

    let raw_results: Vec<RawQueryResult> = response.take(0).map_err(|e| e.to_string())?;
    Ok(raw_results
        .into_iter()
        .map(|r| QueryResult {
            id: Some(r.id.to_string()),
            text: r.text,
            role: r.role,
            score: r.score,
        })
        .collect())
}

#[tauri::command]
pub async fn graph_search_memory(
    embedding: Vec<f32>,
    game_id: String,
    top_k: u32,
    state: State<'_, GraphDbState>,
) -> Result<Vec<QueryResult>, String> {
    search_memory_inner(&state.db, embedding, game_id, top_k).await
}

pub async fn search_global_inner(
    db: &Surreal<Db>,
    embedding: Vec<f32>,
    top_k: u32,
) -> Result<Vec<QueryResult>, String> {
    let query = format!(
        r#"
        SELECT id, text, role, vector::similarity::cosine(embedding, $query_vec) AS score
        FROM memory
        WHERE embedding <|{}, COSINE|> $query_vec
        ORDER BY score DESC
        LIMIT $limit;
    "#,
        top_k
    );

    let mut response = db
        .query(&query)
        .bind(("query_vec", embedding))
        .bind(("limit", top_k))
        .await
        .map_err(|e| e.to_string())?;

    let raw_results: Vec<RawQueryResult> = response.take(0).map_err(|e| e.to_string())?;
    Ok(raw_results
        .into_iter()
        .map(|r| QueryResult {
            id: Some(r.id.to_string()),
            text: r.text,
            role: r.role,
            score: r.score,
        })
        .collect())
}

#[tauri::command]
pub async fn graph_search_global(
    embedding: Vec<f32>,
    top_k: u32,
    state: State<'_, GraphDbState>,
) -> Result<Vec<QueryResult>, String> {
    search_global_inner(&state.db, embedding, top_k).await
}

pub async fn delete_game_inner(db: &Surreal<Db>, game_id: String) -> Result<(), String> {
    let query = r#"
        LET $mem_ids = (SELECT VALUE id FROM memory WHERE game_id = $game_id);
        DELETE mentions WHERE in IN $mem_ids;
        DELETE memory WHERE game_id = $game_id;
    "#;
    db.query(query)
        .bind(("game_id", game_id))
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn graph_delete_game(
    game_id: String,
    state: State<'_, GraphDbState>,
) -> Result<(), String> {
    delete_game_inner(&state.db, game_id).await
}

pub async fn export_brain_inner(db: &Surreal<Db>) -> Result<BrainGraph, String> {
    let mut nodes = Vec::new();
    let mut edges = Vec::new();

    // Fetch memory nodes
    let mut mem_resp = db
        .query("SELECT id, text, role FROM memory")
        .await
        .map_err(|e| e.to_string())?;
    let mem_records: Vec<MemRecord> = mem_resp.take(0).map_err(|e| e.to_string())?;
    for r in mem_records {
        nodes.push(ExportNode {
            id: r.id.to_string(),
            label: format!(
                "{}: {}...",
                r.role,
                r.text.chars().take(15).collect::<String>()
            ),
            group: "memory".to_string(),
            full_text: r.text,
        });
    }

    // Fetch concept nodes
    let mut conc_resp = db
        .query("SELECT id, name FROM concept")
        .await
        .map_err(|e| e.to_string())?;
    let conc_records: Vec<ConceptRecord> = conc_resp.take(0).map_err(|e| e.to_string())?;
    for r in conc_records {
        nodes.push(ExportNode {
            id: r.id.to_string(),
            label: r.name.clone(),
            group: "concept".to_string(),
            full_text: r.name,
        });
    }

    // Fetch mentions (memory -> concept)
    let mut mentions_resp = db
        .query("SELECT id, in, out FROM mentions")
        .await
        .map_err(|e| e.to_string())?;
    let mentions: Vec<RelRecord> = mentions_resp.take(0).map_err(|e| e.to_string())?;
    for r in mentions {
        edges.push(ExportEdge {
            id: r.id.to_string(),
            source: r.in_id.to_string(),
            target: r.out_id.to_string(),
            rel_type: "mentions".to_string(),
        });
    }

    // Fetch related_to (concept -> concept)
    let mut related_resp = db
        .query("SELECT id, in, out FROM related_to")
        .await
        .map_err(|e| e.to_string())?;
    let related: Vec<RelRecord> = related_resp.take(0).map_err(|e| e.to_string())?;
    for r in related {
        edges.push(ExportEdge {
            id: r.id.to_string(),
            source: r.in_id.to_string(),
            target: r.out_id.to_string(),
            rel_type: "related_to".to_string(),
        });
    }

    Ok(BrainGraph { nodes, edges })
}

#[tauri::command]
pub async fn graph_export_brain(state: State<'_, GraphDbState>) -> Result<BrainGraph, String> {
    export_brain_inner(&state.db).await
}

pub async fn store_concepts_inner(
    db: &Surreal<Db>,
    memory_id: String,
    concepts: Vec<ConceptInput>,
    relations: Vec<RelationInput>,
) -> Result<(), String> {
    let clean_mem_id = memory_id
        .strip_prefix("memory:")
        .unwrap_or(&memory_id)
        .to_string();
    let full_mem_id = format!("memory:{}", clean_mem_id);

    // Upsert each concept
    for concept in &concepts {
        let query = r#"
            INSERT INTO concept (name, description) VALUES ($name, $desc)
                ON DUPLICATE KEY UPDATE description = $desc;
        "#;
        db.query(query)
            .bind(("name", concept.name.clone()))
            .bind(("desc", concept.description.clone()))
            .await
            .map_err(|e| e.to_string())?;
    }

    // Create mentions relations (memory -> concept) only when the memory record exists
    for concept in &concepts {
        let query = r#"
            LET $mem = (SELECT id FROM memory WHERE <string>id = $full_mem_id OR id = type::thing("memory", $memory_id) LIMIT 1);
            LET $con = (SELECT id FROM concept WHERE name = $concept_name LIMIT 1);
            IF $mem[0] AND $con[0] {
                RELATE $mem[0].id -> mentions -> $con[0].id SET confidence = 1.0;
            };
        "#;
        db.query(query)
            .bind(("full_mem_id", full_mem_id.clone()))
            .bind(("memory_id", clean_mem_id.clone()))
            .bind(("concept_name", concept.name.clone()))
            .await
            .map_err(|e| e.to_string())?;
    }

    // Create related_to relations (concept -> concept)
    for rel in &relations {
        let query = r#"
            LET $from = (SELECT id FROM concept WHERE name = $from_name LIMIT 1);
            LET $to = (SELECT id FROM concept WHERE name = $to_name LIMIT 1);
            IF $from[0] AND $to[0] {
                RELATE $from[0].id -> related_to -> $to[0].id SET strength = $strength;
            };
        "#;
        db.query(query)
            .bind(("from_name", rel.from.clone()))
            .bind(("to_name", rel.to.clone()))
            .bind(("strength", rel.strength))
            .await
            .map_err(|e| e.to_string())?;
    }

    println!(
        "Stored {} concepts and {} relations",
        concepts.len(),
        relations.len()
    );
    Ok(())
}

#[tauri::command]
pub async fn graph_store_concepts(
    memory_id: String,
    concepts: Vec<ConceptInput>,
    relations: Vec<RelationInput>,
    state: State<'_, GraphDbState>,
) -> Result<(), String> {
    store_concepts_inner(&state.db, memory_id, concepts, relations).await
}

async fn count_table(db: &Surreal<Db>, table: &str) -> Result<usize, String> {
    let query = format!("SELECT count() AS count FROM {} GROUP ALL;", table);
    let mut resp = db.query(&query).await.map_err(|e| e.to_string())?;
    let rows: Vec<CountRow> = resp.take(0).map_err(|e| e.to_string())?;
    Ok(rows.into_iter().next().map(|r| r.count).unwrap_or(0))
}

pub async fn graph_stats_inner(db: &Surreal<Db>, db_path: &str) -> Result<BrainStats, String> {
    Ok(BrainStats {
        conversations: count_table(db, "conversation").await?,
        memories: count_table(db, "memory").await?,
        concepts: count_table(db, "concept").await?,
        mentions: count_table(db, "mentions").await?,
        related_to: count_table(db, "related_to").await?,
        db_path: db_path.to_string(),
    })
}

#[tauri::command]
pub async fn graph_stats(state: State<'_, GraphDbState>) -> Result<BrainStats, String> {
    graph_stats_inner(&state.db, &state.db_path).await
}

pub async fn graph_clear_brain_inner(db: &Surreal<Db>) -> Result<(), String> {
    db.query("DELETE mentions; DELETE related_to; DELETE concept; DELETE memory;")
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn graph_clear_brain(state: State<'_, GraphDbState>) -> Result<(), String> {
    graph_clear_brain_inner(&state.db).await
}

// ─── Conversation Persistence Commands ───

pub async fn conv_list_inner(db: &Surreal<Db>) -> Result<Vec<ConversationPayload>, String> {
    let mut resp = db
        .query("SELECT conv_id, game_id, game_type, game_title, module, icon, messages, created_at, updated_at FROM conversation ORDER BY updated_at DESC;")
        .await
        .map_err(|e| e.to_string())?;
    let rows: Vec<DbConversation> = resp.take(0).map_err(|e| e.to_string())?;
    Ok(rows.into_iter().map(ConversationPayload::from).collect())
}

#[tauri::command]
pub async fn conv_list(state: State<'_, GraphDbState>) -> Result<Vec<ConversationPayload>, String> {
    conv_list_inner(&state.db).await
}

pub async fn conv_get_inner(
    db: &Surreal<Db>,
    id: String,
) -> Result<Option<ConversationPayload>, String> {
    let mut resp = db
        .query("SELECT conv_id, game_id, game_type, game_title, module, icon, messages, created_at, updated_at FROM conversation WHERE conv_id = $conv_id LIMIT 1;")
        .bind(("conv_id", id))
        .await
        .map_err(|e| e.to_string())?;
    let rows: Vec<DbConversation> = resp.take(0).map_err(|e| e.to_string())?;
    Ok(rows.into_iter().next().map(ConversationPayload::from))
}

#[tauri::command]
pub async fn conv_get(
    id: String,
    state: State<'_, GraphDbState>,
) -> Result<Option<ConversationPayload>, String> {
    conv_get_inner(&state.db, id).await
}

pub async fn conv_upsert_inner(
    db: &Surreal<Db>,
    conv: ConversationPayload,
) -> Result<(), String> {
    let conv_id = conv.id.clone();
    let db_conv = DbConversation::from(conv);
    let _: Option<DbConversation> = db
        .upsert(("conversation", conv_id))
        .content(db_conv)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn conv_upsert(
    conv: ConversationPayload,
    state: State<'_, GraphDbState>,
) -> Result<(), String> {
    conv_upsert_inner(&state.db, conv).await
}

pub async fn conv_update_title_inner(
    db: &Surreal<Db>,
    id: String,
    title: String,
    updated_at: String,
) -> Result<(), String> {
    db.query("UPDATE conversation SET game_title = $title, updated_at = $updated_at WHERE conv_id = $conv_id;")
        .bind(("conv_id", id))
        .bind(("title", title))
        .bind(("updated_at", updated_at))
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn conv_update_title(
    id: String,
    title: String,
    updated_at: String,
    state: State<'_, GraphDbState>,
) -> Result<(), String> {
    conv_update_title_inner(&state.db, id, title, updated_at).await
}

pub async fn conv_delete_inner(db: &Surreal<Db>, id: String) -> Result<(), String> {
    db.query("DELETE conversation WHERE conv_id = $conv_id;")
        .bind(("conv_id", id))
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn conv_delete(id: String, state: State<'_, GraphDbState>) -> Result<(), String> {
    conv_delete_inner(&state.db, id).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(1);

    struct TempDbGuard {
        path: PathBuf,
        db: Option<Surreal<Db>>,
    }

    impl TempDbGuard {
        fn db(&self) -> &Surreal<Db> {
            self.db.as_ref().expect("db present")
        }
    }

    impl Drop for TempDbGuard {
        fn drop(&mut self) {
            drop(self.db.take());
            let _ = std::fs::remove_dir_all(&self.path);
        }
    }

    async fn setup_mem_db() -> TempDbGuard {
        let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!(
            "mrhlg_graphdb_test_{}_{}",
            std::process::id(),
            id
        ));
        let _ = std::fs::remove_dir_all(&dir);
        let db = Surreal::new::<SurrealKv>(dir.to_str().unwrap())
            .await
            .expect("create test surrealkv db");
        db.use_ns("test").use_db("test").await.expect("use ns/db");
        init_schema(&db).await.expect("init schema");
        TempDbGuard {
            path: dir,
            db: Some(db),
        }
    }

    fn unit_vec(dim: usize, hot_idx: usize) -> Vec<f32> {
        let mut v = vec![0.0_f32; dim];
        v[hot_idx] = 1.0;
        v
    }

    #[tokio::test]
    async fn test_schema_idempotent() {
        let guard = setup_mem_db().await;
        init_schema(guard.db())
            .await
            .expect("second init_schema should succeed");
    }

    #[tokio::test]
    async fn test_memory_store_search_and_delete() {
        let guard = setup_mem_db().await;
        let db = guard.db();
        let v1 = unit_vec(768, 0);
        let mut v2 = vec![0.0_f32; 768];
        v2[0] = 0.2;
        v2[1] = 0.98;

        let id1 = store_memory_inner(
            db,
            "Memory one".into(),
            v1.clone(),
            "user".into(),
            "synapse_1".into(),
        )
        .await
        .expect("store memory 1");
        assert!(id1.starts_with("memory:"), "unexpected memory id: {}", id1);

        let id2 = store_memory_inner(
            db,
            "Memory two".into(),
            v2.clone(),
            "ai".into(),
            "synapse_2".into(),
        )
        .await
        .expect("store memory 2");
        assert!(id2.starts_with("memory:"));

        let scoped = search_memory_inner(db, v1.clone(), "synapse_1".into(), 5)
            .await
            .expect("search scoped");
        assert_eq!(scoped.len(), 1);
        assert_eq!(scoped[0].id.as_deref(), Some(id1.as_str()));
        assert_eq!(scoped[0].text, "Memory one");
        assert!(scoped[0].score > 0.99);

        let global = search_global_inner(db, v1, 5)
            .await
            .expect("search global");
        assert_eq!(global.len(), 2);
        assert_eq!(global[0].text, "Memory one");
        assert!(global[0].score > global[1].score);

        // Attach concept + mentions to memory 1, then delete synapse_1
        store_concepts_inner(
            db,
            id1.clone(),
            vec![ConceptInput {
                name: "Resonance".into(),
                description: "Harmonic overlap".into(),
            }],
            vec![],
        )
        .await
        .expect("store concepts");

        delete_game_inner(db, "synapse_1".into())
            .await
            .expect("delete game 1");

        let brain = export_brain_inner(db).await.expect("export brain");
        assert!(
            brain.nodes.iter().all(|n| n.id != id1),
            "memory 1 should be deleted"
        );
        assert!(
            brain.edges.iter().all(|e| e.source != id1),
            "mentions from memory 1 should be deleted"
        );
    }

    #[tokio::test]
    async fn test_concepts_mentions_and_export_brain() {
        let guard = setup_mem_db().await;
        let db = guard.db();
        let mem_id = store_memory_inner(
            db,
            "Language builds neural topology".into(),
            unit_vec(768, 2),
            "user".into(),
            "linguistic_SANSKRIT_01".into(),
        )
        .await
        .expect("store memory");

        store_concepts_inner(
            db,
            mem_id.clone(),
            vec![
                ConceptInput {
                    name: "Language".into(),
                    description: "Symbolic OS".into(),
                },
                ConceptInput {
                    name: "Topology".into(),
                    description: "Relational space".into(),
                },
            ],
            vec![RelationInput {
                from: "Language".into(),
                to: "Topology".into(),
                strength: 0.9,
            }],
        )
        .await
        .expect("store concepts");

        // Nonexistent memory ID must not create dangling mentions edges
        store_concepts_inner(
            db,
            "nonexistent_id".into(),
            vec![ConceptInput {
                name: "Ghost".into(),
                description: "Unlinked".into(),
            }],
            vec![],
        )
        .await
        .expect("store ghost concept");

        let brain = export_brain_inner(db).await.expect("export brain");
        let mention_edges: Vec<_> = brain
            .edges
            .iter()
            .filter(|e| e.rel_type == "mentions")
            .collect();
        let related_edges: Vec<_> = brain
            .edges
            .iter()
            .filter(|e| e.rel_type == "related_to")
            .collect();

        assert_eq!(mention_edges.len(), 2);
        assert!(mention_edges.iter().all(|e| e.source == mem_id));
        assert_eq!(related_edges.len(), 1);
    }

    #[tokio::test]
    async fn test_conversation_crud() {
        let guard = setup_mem_db().await;
        let db = guard.db();
        let conv = ConversationPayload {
            id: "conv_123_abc".into(),
            game_id: serde_json::json!(42),
            game_type: "synapse".into(),
            game_title: "Density Compressor".into(),
            module: Some("Semantic Topology".into()),
            icon: Some("🧠".into()),
            messages: vec![
                ChatMessage {
                    role: "user".into(),
                    content: "Hello".into(),
                    timestamp: "2026-01-01T00:00:00Z".into(),
                },
                ChatMessage {
                    role: "assistant".into(),
                    content: "Welcome".into(),
                    timestamp: "2026-01-01T00:00:05Z".into(),
                },
            ],
            created_at: "2026-01-01T00:00:00Z".into(),
            updated_at: "2026-01-01T00:00:05Z".into(),
        };

        conv_upsert_inner(db, conv.clone())
            .await
            .expect("upsert initial");

        let fetched = conv_get_inner(db, "conv_123_abc".into())
            .await
            .expect("get conv")
            .expect("conv exists");
        assert_eq!(fetched.messages.len(), 2);
        assert_eq!(fetched.game_id, serde_json::json!("42"));

        conv_update_title_inner(
            db,
            "conv_123_abc".into(),
            "Renamed Title".into(),
            "2026-01-01T00:01:00Z".into(),
        )
        .await
        .expect("update title");

        let mut updated = fetched;
        updated.game_title = "Renamed Title".into();
        updated.messages.push(ChatMessage {
            role: "user".into(),
            content: "Next turn".into(),
            timestamp: "2026-01-01T00:02:00Z".into(),
        });
        updated.updated_at = "2026-01-01T00:02:00Z".into();

        conv_upsert_inner(db, updated)
            .await
            .expect("upsert updated");

        let list = conv_list_inner(db).await.expect("list convs");
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].game_title, "Renamed Title");
        assert_eq!(list[0].messages.len(), 3);

        conv_delete_inner(db, "conv_123_abc".into())
            .await
            .expect("delete conv");
        let after_delete = conv_list_inner(db).await.expect("list after delete");
        assert!(after_delete.is_empty());
    }

    #[tokio::test]
    async fn test_stats_and_clear_brain() {
        let guard = setup_mem_db().await;
        let db = guard.db();

        let mem_id = store_memory_inner(
            db,
            "Brain node".into(),
            unit_vec(768, 3),
            "user".into(),
            "synapse_10".into(),
        )
        .await
        .expect("store memory");

        store_concepts_inner(
            db,
            mem_id,
            vec![
                ConceptInput {
                    name: "Alpha".into(),
                    description: "A".into(),
                },
                ConceptInput {
                    name: "Beta".into(),
                    description: "B".into(),
                },
            ],
            vec![RelationInput {
                from: "Alpha".into(),
                to: "Beta".into(),
                strength: 0.7,
            }],
        )
        .await
        .expect("store concepts");

        conv_upsert_inner(
            db,
            ConversationPayload {
                id: "conv_keep".into(),
                game_id: serde_json::json!("10"),
                game_type: "synapse".into(),
                game_title: "Kept Session".into(),
                module: None,
                icon: None,
                messages: vec![],
                created_at: "2026-01-01T00:00:00Z".into(),
                updated_at: "2026-01-01T00:00:00Z".into(),
            },
        )
        .await
        .expect("upsert conversation");

        let before = graph_stats_inner(db, "test-path")
            .await
            .expect("stats before");
        assert_eq!(before.conversations, 1);
        assert_eq!(before.memories, 1);
        assert_eq!(before.concepts, 2);
        assert_eq!(before.mentions, 2);
        assert_eq!(before.related_to, 1);
        assert_eq!(before.db_path, "test-path");

        graph_clear_brain_inner(db)
            .await
            .expect("clear brain");

        let after = graph_stats_inner(db, "test-path")
            .await
            .expect("stats after");
        assert_eq!(after.conversations, 1);
        assert_eq!(after.memories, 0);
        assert_eq!(after.concepts, 0);
        assert_eq!(after.mentions, 0);
        assert_eq!(after.related_to, 0);
    }
}
