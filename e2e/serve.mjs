// out/ 을 GitHub Pages 처럼 /portfolio 아래에서 내보낸다. npm start 와 e2e 가 쓴다.
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const BASE = "/portfolio";
const root = resolve("out");
const port = Number(process.env.PORT ?? 3100);
const types = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

async function send(res, status, file) {
  const body = await readFile(file);
  const type = types[extname(file)] ?? "application/octet-stream";
  res.writeHead(status, { "content-type": type }).end(body);
}

createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, "http://localhost");
    if (pathname === BASE || pathname.startsWith(`${BASE}/`)) {
      let file = join(root, decodeURIComponent(pathname.slice(BASE.length)));
      if (file.startsWith(root + sep) || file === root) {
        const info = await stat(file).catch(() => null);
        if (info?.isDirectory()) {
          if (!pathname.endsWith("/")) {
            res.writeHead(301, { location: `${pathname}/${search}` }).end();
            return;
          }
          file = join(file, "index.html");
        }
        if (await stat(file).catch(() => null))
          return await send(res, 200, file);
      }
    }
    await send(res, 404, join(root, "404.html"));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, "127.0.0.1");
