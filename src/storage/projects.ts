import { isTauri } from '@tauri-apps/api/core';
import * as browser from './browser-projects';
import * as files from './file-projects';

/** The desktop app keeps each project as a file; browsers keep them in a database. */
export const {
  createProject,
  deleteProject,
  findSameProject,
  loadProject,
  renameProject,
  saveVideo,
  saveWork,
  watchProjects,
} = isTauri() ? files : browser;
