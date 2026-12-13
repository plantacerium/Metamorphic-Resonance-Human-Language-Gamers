mod graphdb;

use tauri::State;

pub struct HttpClientState(pub reqwest::Client);

pub(crate) fn validate_ollama_url(raw: &str) -> Result<reqwest::Url, String> {
    use std::net::IpAddr;

    let url = reqwest::Url::parse(raw).map_err(|e| format!("Invalid URL: {}", e))?;
    match url.scheme() {
        "http" | "https" => {}
        other => return Err(format!("Unsupported URL scheme: {}", other)),
    }

    let host_str = url
        .host_str()
        .ok_or_else(|| "URL must include a host".to_string())?;

    if host_str.eq_ignore_ascii_case("localhost") {
        return Ok(url);
    }

    let clean_host = host_str.trim_start_matches('[').trim_end_matches(']');
    if let Ok(ip) = clean_host.parse::<IpAddr>() {
        let allowed = match ip {
            IpAddr::V4(v4) => v4.is_loopback() || v4.is_private(),
            IpAddr::V6(v6) => v6.is_loopback(),
        };
        if allowed {
            return Ok(url);
        }
    }

    Err(format!(
        "Blocked URL host '{}': only localhost, loopback, or private LAN hosts are allowed",
        host_str
    ))
}

#[tauri::command]
async fn ollama_stream_proxy(
    url: String,
    body: serde_json::Value,
    on_event: tauri::ipc::Channel<serde_json::Value>,
    http_client: State<'_, HttpClientState>,
) -> Result<(), String> {
    use futures_util::StreamExt;

    let validated_url = validate_ollama_url(&url)?;
    let res = http_client
        .0
        .post(validated_url)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let status = res.status();
    if !status.is_success() {
        let err_text = res
            .text()
            .await
            .unwrap_or_else(|_| "Unknown error".to_string());
        return Err(format!("Ollama error ({}): {}", status, err_text));
    }

    let mut stream = res.bytes_stream();
    let mut buffer = String::new();

    while let Some(chunk_result) = stream.next().await {
        let chunk = chunk_result.map_err(|e| e.to_string())?;
        buffer.push_str(&String::from_utf8_lossy(&chunk));

        // Process all complete lines in the buffer
        while let Some(newline_pos) = buffer.find('\n') {
            let line: String = buffer.drain(..=newline_pos).collect();
            let line = line.trim();
            if !line.is_empty() {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(line) {
                    on_event.send(json).map_err(|e| e.to_string())?;
                }
            }
        }
    }

    // Process any remaining data in the buffer
    let remaining = buffer.trim();
    if !remaining.is_empty() {
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(remaining) {
            on_event.send(json).map_err(|e| e.to_string())?;
        }
    }

    Ok(())
}

#[tauri::command]
async fn ollama_proxy(
    method: String,
    url: String,
    body: Option<serde_json::Value>,
    http_client: State<'_, HttpClientState>,
) -> Result<serde_json::Value, String> {
    let validated_url = validate_ollama_url(&url)?;

    let mut request = match method.to_uppercase().as_str() {
        "POST" => http_client.0.post(validated_url),
        "GET" => http_client.0.get(validated_url),
        _ => return Err(format!("Unsupported method: {}", method)),
    };

    if let Some(json_body) = body {
        request = request.json(&json_body);
    }

    let res = request.send().await.map_err(|e| e.to_string())?;

    let status = res.status();
    if !status.is_success() {
        let err_text = res
            .text()
            .await
            .unwrap_or_else(|_| "Unknown error".to_string());
        return Err(format!("Ollama error ({}): {}", status, err_text));
    }

    let json: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;
    Ok(json)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(HttpClientState(reqwest::Client::new()))
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let handle = app.handle().clone();
            tauri::async_runtime::block_on(async move { graphdb::init_graphdb(&handle).await })
                .map_err(|e| {
                    std::io::Error::new(
                        std::io::ErrorKind::Other,
                        format!("Failed to initialize GraphDB: {}", e),
                    )
                })?;

            Ok(())
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            ollama_proxy,
            ollama_stream_proxy,
            graphdb::graph_store_memory,
            graphdb::graph_search_memory,
            graphdb::graph_search_global,
            graphdb::graph_store_concepts,
            graphdb::graph_delete_game,
            graphdb::graph_export_brain,
            graphdb::graph_stats,
            graphdb::graph_clear_brain,
            graphdb::conv_list,
            graphdb::conv_get,
            graphdb::conv_upsert,
            graphdb::conv_update_title,
            graphdb::conv_delete
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::validate_ollama_url;

    #[test]
    fn test_validate_ollama_url_allows_local_and_private() {
        assert!(validate_ollama_url("http://127.0.0.1:11434/api/chat").is_ok());
        assert!(validate_ollama_url("http://localhost:11434/api/tags").is_ok());
        assert!(validate_ollama_url("http://[::1]:11434/api/tags").is_ok());
        assert!(validate_ollama_url("http://192.168.1.50:11434/api/chat").is_ok());
        assert!(validate_ollama_url("https://10.0.0.12:11434/api/chat").is_ok());
    }

    #[test]
    fn test_validate_ollama_url_blocks_public_metadata_and_bad_schemes() {
        assert!(validate_ollama_url("https://example.com/api/chat").is_err());
        assert!(validate_ollama_url("http://169.254.169.254/latest/meta-data").is_err());
        assert!(validate_ollama_url("file:///etc/passwd").is_err());
        assert!(validate_ollama_url("not-a-url").is_err());
    }
}
