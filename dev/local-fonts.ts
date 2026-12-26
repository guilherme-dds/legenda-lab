import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';

const ROUTE = '/__local-fonts';

async function listFonts(folder: string): Promise<string[]> {
  const files = await readdir(folder).catch(() => []);
  return files.filter((file) => /\.(otf|ttf)$/i.test(file));
}

/**
 * Hands the fonts the user installed on Windows to the app, because browsers such as Brave hide
 * them from pages. It exists only in the development server and never reaches the build.
 */
export function localFonts(): Plugin {
  const folder = path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'Windows', 'Fonts');
  return {
    name: 'local-fonts',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(ROUTE, (request, response, next) => {
        void (async () => {
          const fonts = process.env.LOCALAPPDATA ? await listFonts(folder) : [];
          const requested = decodeURIComponent((request.url ?? '/').slice(1));
          if (!requested) {
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify(fonts));
          } else if (fonts.includes(requested)) {
            // Only names from the listing are read, so a crafted path cannot leave the folder.
            response.end(await readFile(path.join(folder, requested)));
          } else {
            response.statusCode = 404;
            response.end();
          }
        })().catch(next);
      });
    },
  };
}
