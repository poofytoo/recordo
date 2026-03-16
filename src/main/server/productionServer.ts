/**
 * In production, serve the renderer over HTTP so the origin is http://localhost:PORT.
 * Google Picker requires an authorized JavaScript origin; file:// is not allowed.
 * Add http://localhost:PRODUCTION_APP_PORT to your OAuth client's Authorized JavaScript origins.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';

export const PRODUCTION_APP_PORT = 3848;

const MIMES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function getMime(ext: string): string {
  return MIMES[ext] ?? 'application/octet-stream';
}

/**
 * Start a static file server for the renderer. Resolve rootDir from main process __dirname
 * (e.g. dist/main -> rootDir = path.join(__dirname, '..', 'renderer')).
 */
export function startProductionServer(rendererRootDir: string): Promise<void> {
  const root = path.resolve(rendererRootDir);
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = req.url?.split('?')[0] ?? '/';
      const safePath = path.normalize(urlPath).replace(/^(\.\.(\/|\\))+/, '');
      const relativePath = safePath === '/' || safePath === '' ? 'index.html' : safePath.replace(/^\//, '');
      const filePath = path.join(root, relativePath);

      if (!filePath.startsWith(root)) {
        res.writeHead(403);
        res.end();
        return;
      }

      fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
          if (urlPath === '/' || urlPath === '') {
            const indexHtml = path.join(root, 'index.html');
            fs.readFile(indexHtml, (e, data) => {
              if (e || !data) {
                res.writeHead(404);
                res.end('Not found');
                return;
              }
              res.writeHead(200, { 'Content-Type': getMime('.html') });
              res.end(data);
            });
            return;
          }
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': getMime(ext) });
        fs.createReadStream(filePath).pipe(res);
      });
    });

    server.listen(PRODUCTION_APP_PORT, '127.0.0.1', () => {
      resolve();
    });
    server.on('error', reject);
  });
}
