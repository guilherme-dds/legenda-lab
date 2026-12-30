use serde::Serialize;
use std::{
    fs::File,
    io::{self, Read},
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};

const EXTENSION: &str = "legenda";
/// A project with thousands of captions has a few of them.
const MAX_BYTES: u64 = 64 * 1024 * 1024;

/// The project that Windows asked to open, until the page takes it.
#[derive(Default)]
pub struct Opened(Mutex<Option<PathBuf>>);

#[derive(Debug, PartialEq, Serialize)]
pub struct OpenedProject {
    name: String,
    content: String,
}

/// A double click on a file starts the app with its path as an argument.
fn project_in(args: &[String], folder: &Path) -> Option<PathBuf> {
    args.iter()
        .skip(1)
        .map(|argument| folder.join(argument))
        .find(|path| {
            path.extension()
                .is_some_and(|extension| extension.eq_ignore_ascii_case(EXTENSION))
        })
}

fn read(path: &Path) -> io::Result<OpenedProject> {
    let file = File::open(path)?;
    if file.metadata()?.len() > MAX_BYTES {
        return Err(io::Error::other("too large for a project"));
    }
    let mut content = String::new();
    file.take(MAX_BYTES).read_to_string(&mut content)?;
    let name = path.file_name().unwrap_or_default();
    Ok(OpenedProject {
        name: name.to_string_lossy().into_owned(),
        content,
    })
}

impl Opened {
    fn set(&self, path: Option<PathBuf>) {
        if let Ok(mut opened) = self.0.lock() {
            *opened = path;
        }
    }

    pub fn from_start() -> Self {
        let args: Vec<_> = std::env::args_os()
            .map(|argument| argument.to_string_lossy().into_owned())
            .collect();
        let folder = std::env::current_dir().unwrap_or_default();
        Self(Mutex::new(project_in(&args, &folder)))
    }
}

/// Runs when the app is started again: shows the window that exists, with the new project.
pub fn on_second_start(app: &AppHandle, args: Vec<String>, folder: String) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
    if let Some(path) = project_in(&args, Path::new(&folder)) {
        app.state::<Opened>().set(Some(path));
        let _ = app.emit("project-opened", ());
    }
}

/// Gives the project once. The page never names a path here.
#[tauri::command(async)]
pub fn take_opened_project(opened: State<'_, Opened>) -> Result<Option<OpenedProject>, String> {
    let path = opened.0.lock().map_err(|error| error.to_string())?.take();
    path.map(|path| read(&path).map_err(|error| error.to_string()))
        .transpose()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn find(args: &[&str]) -> Option<PathBuf> {
        let args: Vec<_> = args.iter().map(|&argument| argument.into()).collect();
        project_in(&args, Path::new("C:\\Pasta"))
    }

    #[test]
    fn finds_the_project_among_the_arguments() {
        assert_eq!(find(&["app.exe"]), None);
        assert_eq!(find(&["app.legenda", "--flag", "video.mp4"]), None);
        assert_eq!(
            find(&["app.exe", "D:\\olá ção.LEGENDA"]),
            Some("D:\\olá ção.LEGENDA".into())
        );
        assert_eq!(
            find(&["app.exe", "edit.legenda"]),
            Some("C:\\Pasta\\edit.legenda".into())
        );
    }

    #[test]
    fn reads_the_project_with_its_name() {
        let path = std::env::temp_dir().join(format!("olá-{}.legenda", std::process::id()));
        fs::write(&path, "content").unwrap();
        let project = read(&path).unwrap();
        fs::remove_file(&path).unwrap();
        assert_eq!(project.content, "content");
        assert!(project.name.starts_with("olá-") && project.name.ends_with(".legenda"));
        assert!(read(&path).is_err());
    }
}
