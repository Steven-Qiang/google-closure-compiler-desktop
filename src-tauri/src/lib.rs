use serde::{Deserialize, Serialize};
use std::io::Write;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_shell::ShellExt;

/// Compiler options sent from the renderer.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileOptions {
    pub compilation_level: String,
    pub warning_level: String,
    pub language_in: String,
    pub language_out: String,
    pub output_wrapper: String,
}

/// What the renderer gets back.
#[derive(Debug, Serialize)]
pub struct CompileResult {
    pub output: String,
    pub errors: Vec<String>,
}

/// File payload for the open dialog result.
#[derive(Debug, Serialize)]
pub struct OpenedFile {
    pub path: String,
    pub content: String,
}

/// Run the bundled compiler over `source` and return its stdout.
#[tauri::command]
async fn compile(
    app: AppHandle,
    source: String,
    options: CompileOptions,
) -> Result<CompileResult, String> {
    let sidecar = app
        .shell()
        .sidecar("closure-compiler")
        .map_err(|error| format!("compiler sidecar not found: {error}"))?;

    // The compiler reads until EOF, and the shell plugin has no way to close stdin, so the source
    // goes through a scratch file instead.
    let scratch = std::env::temp_dir().join(format!(
        "closure-compiler-{}-{}.js",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|value| value.as_nanos())
            .unwrap_or(0)
    ));

    std::fs::write(&scratch, &source)
        .map_err(|error| format!("could not write the scratch file: {error}"))?;

    let args = vec![
        "--compilation_level".to_string(),
        options.compilation_level,
        "--warning_level".to_string(),
        options.warning_level,
        "--language_in".to_string(),
        options.language_in,
        "--language_out".to_string(),
        options.language_out,
        "--output_wrapper".to_string(),
        options.output_wrapper,
        "--js".to_string(),
        scratch.to_string_lossy().to_string(),
    ];

    let output = sidecar
        .args(args)
        .output()
        .await
        .map_err(|error| format!("could not run the compiler: {error}"));

    let _ = std::fs::remove_file(&scratch);

    let output = output?;
    let compiler_output = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let mut errors = Vec::new();

    if !stderr.is_empty() {
        errors.push(stderr);
    }

    if !output.status.success() && errors.is_empty() {
        errors.push(format!("compiler exited with {}", output.status.code().unwrap_or(-1)));
    }

    Ok(CompileResult {
        output: compiler_output,
        errors,
    })
}

/// Ask the compiler for its version string.
#[tauri::command]
async fn compiler_version(app: AppHandle) -> Result<String, String> {
    let sidecar = app
        .shell()
        .sidecar("closure-compiler")
        .map_err(|error| format!("compiler sidecar not found: {error}"))?;

    let output = sidecar
        .args(["--version"])
        .output()
        .await
        .map_err(|error| format!("could not run the compiler: {error}"))?;

    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();

    Ok(if text.is_empty() { "unknown".to_string() } else { text })
}

/// Open a JavaScript file and return its contents.
#[tauri::command]
async fn open_file(app: AppHandle) -> Result<Option<OpenedFile>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("JavaScript", &["js", "mjs", "cjs"])
        .blocking_pick_file();

    let Some(path) = picked else {
        return Ok(None);
    };

    let path_string = path.to_string();
    let content = std::fs::read_to_string(&path_string)
        .map_err(|error| format!("could not read {path_string}: {error}"))?;

    Ok(Some(OpenedFile {
        path: path_string,
        content,
    }))
}

/// Ask for a destination and write `content` there.
#[tauri::command]
async fn save_file(app: AppHandle, content: String, suggested: String) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .set_file_name(&suggested)
        .add_filter("JavaScript", &["js", "mjs"])
        .blocking_save_file();

    let Some(path) = picked else {
        return Ok(None);
    };

    let path_string = path.to_string();
    let mut file = std::fs::File::create(&path_string)
        .map_err(|error| format!("could not create {path_string}: {error}"))?;

    file.write_all(content.as_bytes())
        .map_err(|error| format!("could not write {path_string}: {error}"))?;

    Ok(Some(path_string))
}

/// Copy text to the system clipboard.
#[tauri::command]
fn copy_text(app: AppHandle, text: String) -> Result<(), String> {
    use tauri_plugin_clipboard_manager::ClipboardExt;

    app.clipboard()
        .write_text(text)
        .map_err(|error| format!("clipboard refused: {error}"))
}

/// Open a link in the user's default browser.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    open::that(&url).map_err(|error| format!("could not open {url}: {error}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_clipboard_manager::init());

    // The MCP bridge is a development aid, so it never ships in a release build.
    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init());

    builder
        .invoke_handler(tauri::generate_handler![
            compile,
            compiler_version,
            open_file,
            save_file,
            copy_text,
            open_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
