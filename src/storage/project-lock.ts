/**
 * Reserves a project for this tab, so two tabs never overwrite each other. Gives the function
 * that releases it, or null when another tab has it. Closing the tab releases it too.
 */
export function lockProject(id: string): Promise<(() => void) | null> {
  return new Promise((resolve, reject) => {
    navigator.locks
      .request(`legenda-lab:${id}`, { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(null);
          return undefined;
        }
        return new Promise<void>((release) => resolve(release));
      })
      .catch(reject);
  });
}
