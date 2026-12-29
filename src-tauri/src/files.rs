use std::{
    fs::{self, File},
    io::{self, Write},
    path::PathBuf,
    sync::Mutex,
};
use tauri::{ipc::InvokeBody, ipc::Request, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// A file being written next to its final place, so a failure never leaves half of it there.
pub struct Saving {
    file: Option<File>,
    partial: PathBuf,
    path: PathBuf,
}

impl Saving {
    pub fn start(path: PathBuf) -> io::Result<Self> {
        let mut partial = path.clone().into_os_string();
        partial.push(".part");
        let partial = PathBuf::from(partial);
        Ok(Self {
            file: Some(File::create(&partial)?),
            partial,
            path,
        })
    }

    pub fn write(&mut self, content: &[u8]) -> io::Result<()> {
        match &mut self.file {
            Some(file) => file.write_all(content),
            None => Err(io::Error::other("already finished")),
        }
    }

    /// Waits until the disk really has the content.
    pub fn sync(&self) -> io::Result<()> {
        self.file.as_ref().map_or(Ok(()), File::sync_all)
    }

    pub fn finish(mut self) -> io::Result<()> {
        // Windows only renames a file that is closed.
        drop(self.file.take());
        fs::rename(&self.partial, &self.path)
    }
}

impl Drop for Saving {
    fn drop(&mut self) {
        drop(self.file.take());
        // After a finished save there is nothing left to remove.
        let _ = fs::remove_file(&self.partial);
    }
}

/// The editor saves one file at a time.
#[derive(Default)]
pub struct CurrentSave(Mutex<Option<Saving>>);

impl CurrentSave {
    fn replace(&self, saving: Option<Saving>) -> Result<Option<Saving>, String> {
        let mut current = self.0.lock().map_err(|error| error.to_string())?;
        Ok(std::mem::replace(&mut *current, saving))
    }
}

/// Asks where to save. False when the user gives up.
///
/// The page never names a path, so it cannot write anywhere the user did not choose.
#[tauri::command(async)]
pub fn start_save(
    window: WebviewWindow,
    current: State<'_, CurrentSave>,
    name: String,
) -> Result<bool, String> {
    let mut dialog = window.dialog().file().set_parent(&window);
    // With a type, Windows adds the extension when the user leaves it out.
    if let Some((_, extension)) = name.rsplit_once('.') {
        dialog = dialog.add_filter(extension.to_uppercase(), &[extension]);
    }
    let chosen = dialog.set_file_name(&name).blocking_save_file();
    let Some(chosen) = chosen else {
        return Ok(false);
    };
    let path = chosen.into_path().map_err(|error| error.to_string())?;
    let saving = Saving::start(path).map_err(|error| error.to_string())?;
    current.replace(Some(saving))?;
    Ok(true)
}

/// Adds the next bytes. A long video arrives in pieces, because sending it at once takes several
/// times its size in memory.
#[tauri::command(async)]
pub fn write_save(current: State<'_, CurrentSave>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(content) = request.body() else {
        return Err("expected the bytes of the file".into());
    };
    let mut current = current.0.lock().map_err(|error| error.to_string())?;
    let saving = current.as_mut().ok_or("nothing is being saved")?;
    saving.write(content).map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn finish_save(current: State<'_, CurrentSave>) -> Result<(), String> {
    let saving = current.replace(None)?.ok_or("nothing is being saved")?;
    saving.finish().map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn cancel_save(current: State<'_, CurrentSave>) -> Result<(), String> {
    current.replace(None).map(drop)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_a_file_only_when_finished() {
        let folder = std::env::temp_dir().join(format!("legenda-lab-save-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let path = folder.join("vídeo.mp4");
        fs::write(&path, "old").unwrap();

        let mut abandoned = Saving::start(path.clone()).unwrap();
        abandoned.write(b"half").unwrap();
        drop(abandoned);
        assert_eq!(fs::read_to_string(&path).unwrap(), "old");
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 1);

        let mut saving = Saving::start(path.clone()).unwrap();
        saving.write(b"new ").unwrap();
        saving.write(b"content").unwrap();
        saving.finish().unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "new content");
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 1);
        fs::remove_dir_all(folder).unwrap();
    }
}
