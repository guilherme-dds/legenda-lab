use serde::Serialize;
use std::{
    fs, io,
    io::Write,
    path::{Path, PathBuf},
};
use tauri::{Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

#[derive(Serialize)]
pub struct Video {
    path: String,
    name: String,
    size: u64,
}

/// None when there is no such file, as when it was moved or a folder was dropped.
fn describe(path: &Path) -> Option<Video> {
    let details = fs::metadata(path).ok().filter(fs::Metadata::is_file)?;
    Some(Video {
        path: path.to_str()?.into(),
        name: path.file_name()?.to_str()?.into(),
        size: details.len(),
    })
}

/// The videos the user has opened, one path per line, so their projects can open them again.
struct History(PathBuf);

impl History {
    fn of(window: &WebviewWindow) -> tauri::Result<Self> {
        Ok(Self(window.path().app_data_dir()?.join("videos.txt")))
    }

    fn contains(&self, path: &str) -> bool {
        fs::read_to_string(&self.0).is_ok_and(|known| known.lines().any(|line| line == path))
    }

    fn add(&self, path: &str) -> io::Result<()> {
        if self.contains(path) {
            return Ok(());
        }
        if let Some(folder) = self.0.parent() {
            fs::create_dir_all(folder)?;
        }
        let mut file = fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.0)?;
        writeln!(file, "{path}")
    }
}

/// Lets the page read this file, and no other, from where it is.
fn allow(window: &WebviewWindow, path: &Path) -> Result<Option<Video>, String> {
    let Some(video) = describe(path) else {
        return Ok(None);
    };
    window
        .asset_protocol_scope()
        .allow_file(path)
        .map_err(|error| error.to_string())?;
    // The video works now even if this fails; its project would ask for it again.
    let remembered = History::of(window)
        .map_err(io::Error::other)
        .and_then(|history| history.add(&video.path));
    if let Err(error) = remembered {
        eprintln!("cannot remember the video: {error}");
    }
    Ok(Some(video))
}

#[tauri::command(async)]
pub fn pick_video(window: WebviewWindow) -> Result<Option<Video>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Vídeo", &["mp4", "mov", "mkv", "webm"])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    allow(&window, &path)
}

/// Opens a video that was dropped on the window, which Tauri allows by itself.
#[tauri::command(async)]
pub fn open_video(window: WebviewWindow, path: String) -> Result<Option<Video>, String> {
    if !window.asset_protocol_scope().is_allowed(&path) {
        return Err("this file was not chosen by the user".into());
    }
    allow(&window, Path::new(&path))
}

/// Opens the video of a project without asking, but only one that the user has opened before.
///
/// A project may come from anyone. An unknown path is refused without a look at the disk, because
/// a look at a network path would already contact that computer.
#[tauri::command(async)]
pub fn reopen_video(window: WebviewWindow, path: String) -> Result<Option<Video>, String> {
    if !History::of(&window).is_ok_and(|history| history.contains(&path)) {
        return Err("this file was not chosen by the user".into());
    }
    allow(&window, Path::new(&path))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn remembers_each_video_once() {
        let folder = std::env::temp_dir().join(format!("legenda-lab-{}", std::process::id()));
        let history = History(folder.join("videos.txt"));
        assert!(!history.contains("C:\\a.mp4"));

        history.add("C:\\a.mp4").unwrap();
        history.add("C:\\Vídeos\\olá ção.mp4").unwrap();
        history.add("C:\\a.mp4").unwrap();

        assert!(history.contains("C:\\Vídeos\\olá ção.mp4"));
        assert!(!history.contains("C:\\a"));
        assert_eq!(fs::read_to_string(&history.0).unwrap().lines().count(), 2);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn describes_only_files() {
        let video = describe(Path::new("Cargo.toml")).unwrap();
        assert_eq!(video.name, "Cargo.toml");
        assert!(video.size > 0);
        assert!(describe(Path::new("src")).is_none());
        assert!(describe(Path::new("missing.mp4")).is_none());
    }
}
