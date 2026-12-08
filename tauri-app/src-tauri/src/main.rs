// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::{Manager, RunEvent};

struct BackendProcess(Mutex<Option<Child>>);

fn main() {
    let app = tauri::Builder::default()
        .setup(|app| {
            let mut command = if cfg!(debug_assertions) {
                let project_root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                    .join("..")
                    .join("..")
                    .canonicalize()?;
                let python = std::env::var_os("SIGNVOICE_PYTHON");
                let mut command = Command::new(python.as_deref().unwrap_or_else(|| std::ffi::OsStr::new("py")));
                if python.is_none() {
                    command.args(["-3.12", "backend/service.py"]);
                } else {
                    command.arg("backend/service.py");
                }
                command.current_dir(project_root);
                command
            } else {
                let service_dir = app
                    .path()
                    .resolve("resources/signvoice-backend", tauri::path::BaseDirectory::Resource)?;
                let executable = service_dir.join("signvoice-backend.exe");
                let mut command = Command::new(executable);
                command.current_dir(service_dir);
                command
            };
            command.env("PYTHONUNBUFFERED", "1");
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                command.creation_flags(0x08000000);
            }
            let child = match command.spawn() {
                Ok(child) => Some(child),
                Err(error) => {
                    eprintln!("Could not start the local SignVoice service: {error}");
                    None
                }
            };
            app.manage(BackendProcess(Mutex::new(child)));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building SignVoice application");

    app.run(|handle, event| {
            if matches!(event, RunEvent::Exit) {
                if let Some(process) = handle.try_state::<BackendProcess>() {
                    if let Ok(mut child) = process.0.lock() {
                        if let Some(child) = child.as_mut() {
                            let _ = child.kill();
                            let _ = child.wait();
                        }
                    }
                }
            }
        });
}
