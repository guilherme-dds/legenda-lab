use crate::files::Saving;
use serde::Serialize;
use std::{
    env,
    fs::{self, File},
    io::{self, BufRead, BufReader, Read},
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};
use tauri::{AppHandle, Manager};

const EXTENSION: &str = "legenda";
/// Far more than the first line of a project has.
const MAX_HEADER: u64 = 64 * 1024;

#[derive(Serialize)]
pub struct Entry {
    name: String,
    /// In milliseconds since 1970.
    modified: u64,
    /// The first line of the file.
    header: String,
}

/// The projects as files the user can see, copy and rename.
struct Folder(PathBuf);

impl Folder {
    /// Tests of the app set the variable, so they never touch the user's projects.
    fn of(app: &AppHandle) -> Result<Self, String> {
        if let Some(folder) = env::var_os("LEGENDA_LAB_PROJECTS") {
            return Ok(Self(folder.into()));
        }
        let documents = app.path().document_dir();
        Ok(Self(
            documents
                .map_err(|error| error.to_string())?
                .join("Legenda Lab"),
        ))
    }

    /// Refuses names that would lead out of the folder.
    fn file(&self, name: &str) -> io::Result<PathBuf> {
        if name.is_empty() || name.contains(['/', '\\', ':']) {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "bad name"));
        }
        Ok(self.0.join(format!("{name}.{EXTENSION}")))
    }

    fn list(&self) -> Vec<Entry> {
        let Ok(entries) = fs::read_dir(&self.0) else {
            return Vec::new();
        };
        entries
            .flatten()
            .filter_map(|entry| describe(&entry.path()))
            .collect()
    }

    /// The name itself, or the first free one like "name (2)".
    /// `own` is the file being renamed, whose name counts as free.
    fn free_name(&self, name: &str, own: Option<&str>) -> io::Result<String> {
        // Windows takes "a" and "A" for the same file.
        let own = own.map(str::to_lowercase);
        let mut free = name.to_string();
        let mut number = 2;
        while self.file(&free)?.exists() && own != Some(free.to_lowercase()) {
            free = format!("{name} ({number})");
            number += 1;
        }
        Ok(free)
    }

    fn create(&self, name: &str, content: &str) -> io::Result<String> {
        fs::create_dir_all(&self.0)?;
        let name = self.free_name(name, None)?;
        self.save(&name, content)?;
        Ok(name)
    }

    /// The old content stays until the new one is safely on the disk.
    fn save(&self, name: &str, content: &str) -> io::Result<()> {
        let mut saving = Saving::start(self.file(name)?)?;
        saving.write(content.as_bytes())?;
        saving.sync()?;
        saving.finish()
    }

    fn rename(&self, name: &str, new_name: &str) -> io::Result<String> {
        let new_name = self.free_name(new_name, Some(name))?;
        fs::rename(self.file(name)?, self.file(&new_name)?)?;
        Ok(new_name)
    }
}

fn describe(path: &Path) -> Option<Entry> {
    let is_project = path
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case(EXTENSION));
    if !is_project {
        return None;
    }
    let file = File::open(path).ok()?;
    let modified = file.metadata().ok()?.modified().ok()?;
    let mut header = String::new();
    BufReader::new(file.take(MAX_HEADER))
        .read_line(&mut header)
        .ok()?;
    Some(Entry {
        name: path.file_stem()?.to_str()?.into(),
        modified: modified.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64,
        header,
    })
}

#[tauri::command(async)]
pub fn list_projects(app: AppHandle) -> Result<Vec<Entry>, String> {
    Ok(Folder::of(&app)?.list())
}

#[tauri::command(async)]
pub fn read_project(app: AppHandle, name: String) -> Result<String, String> {
    let file = Folder::of(&app)?.file(&name);
    file.and_then(fs::read_to_string)
        .map_err(|error| error.to_string())
}

/// Gives the name it got, which has a number when there was already one like it.
#[tauri::command(async)]
pub fn create_project(app: AppHandle, name: String, content: String) -> Result<String, String> {
    let created = Folder::of(&app)?.create(&name, &content);
    created.map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn save_project(app: AppHandle, name: String, content: String) -> Result<(), String> {
    let saved = Folder::of(&app)?.save(&name, &content);
    saved.map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn rename_project(app: AppHandle, name: String, new_name: String) -> Result<String, String> {
    let renamed = Folder::of(&app)?.rename(&name, &new_name);
    renamed.map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn delete_project(app: AppHandle, name: String) -> Result<(), String> {
    let file = Folder::of(&app)?.file(&name);
    file.and_then(fs::remove_file)
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_projects_as_files() {
        let path = env::temp_dir().join(format!("legenda-lab-projects-{}", std::process::id()));
        let folder = Folder(path.join("new"));
        assert!(folder.list().is_empty());

        assert_eq!(folder.create("olá", "header\nwork").unwrap(), "olá");
        assert_eq!(folder.create("olá", "other\nwork").unwrap(), "olá (2)");
        folder.save("olá", "changed\nwork").unwrap();
        fs::write(folder.0.join("notes.txt"), "not a project").unwrap();

        let mut listed = folder.list();
        listed.sort_by(|a, b| a.name.cmp(&b.name));
        let headers: Vec<_> = listed.iter().map(|entry| entry.header.trim()).collect();
        assert_eq!(headers, ["changed", "other"]);

        assert_eq!(folder.rename("olá (2)", "OLÁ").unwrap(), "OLÁ (2)");
        assert_eq!(folder.rename("olá", "Olá").unwrap(), "Olá");
        assert_eq!(folder.list().len(), 2);
        fs::remove_dir_all(path).unwrap();
    }

    #[test]
    fn names_never_leave_the_folder() {
        let folder = Folder("C:\\Projects".into());
        for name in ["", "..\\a", "a/b", "C:a", "a:stream"] {
            assert!(folder.file(name).is_err(), "{name}");
        }
        assert!(folder.file("..").unwrap().starts_with("C:\\Projects"));
    }
}
