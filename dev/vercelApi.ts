import { existsSync } from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import { loadEnv, type Plugin } from 'vite';

/** Finds the file in /api for a URL path, following Vercel's routing rules. */
function resolveRoute(root: string, pathname: string) {
  const segments = pathname.split('/').filter(Boolean).slice(1);
  if (!segments.length || segments.some((s) => !/^[\w-]+$/.test(s) || s.startsWith('_'))) {
    return null;
  }
  const base = path.join(root, 'api', ...segments);
  for (const file of [`${base}.ts`, path.join(base, 'index.ts')]) {
    if (existsSync(file)) return { file, params: {} };
  }
  const dynamic = path.join(path.dirname(base), '[slug].ts');
  if (existsSync(dynamic)) {
    return { file: dynamic, params: { slug: segments[segments.length - 1] } };
  }
  return null;
}

async function readJsonBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : undefined;
}

/** Serves the Vercel functions in /api from the Vite dev server. */
export function vercelApi(): Plugin {
  return {
    name: 'pingvite-vercel-api',
    apply: 'serve',
    configureServer(server) {
      const { root, mode } = server.config;
      const env = loadEnv(mode, root, '');
      for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
        if (env[key]) process.env[key] ??= env[key];
      }

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (!url.pathname.startsWith('/api/')) return next();

        const sendJson = (status: number, data: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
        };

        const route = resolveRoute(root, url.pathname);
        if (!route) return sendJson(404, { error: 'API route not found' });

        let body: unknown;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(400, { error: 'Invalid JSON' });
        }

        try {
          const { default: handler } = await server.ssrLoadModule(route.file);
          const query = { ...Object.fromEntries(url.searchParams), ...route.params };
          const response = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return response;
            },
            json(data: unknown) {
              sendJson(res.statusCode, data);
              return response;
            },
          });
          await handler(Object.assign(req, { query, body }), response);
        } catch (err) {
          console.error(err);
          if (!res.headersSent) sendJson(500, { error: 'Internal server error' });
        }
      });
    },
  };
}
