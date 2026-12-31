import type { Plugin } from "vite";
import analyzeHandler from "./api/analyze.ts";

/**
 * Mounts api/analyze.ts inside the Vite dev server so local development
 * and Playwright E2E tests work without running `vercel dev`.
 */
export function apiDevMiddleware(): Plugin {
  return {
    name: "briefready-api-dev-middleware",
    configureServer(server) {
      server.middlewares.use("/api/analyze", async (req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", async () => {
          const rawBody = Buffer.concat(chunks).toString("utf8");
          let body: unknown = undefined;
          if (rawBody.trim().length > 0) {
            try {
              body = JSON.parse(rawBody);
            } catch {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Invalid JSON body." }));
              return;
            }
          }

          const fakeReq = {
            method: req.method ?? "GET",
            headers: req.headers,
            body,
            socket: { remoteAddress: req.socket?.remoteAddress ?? "127.0.0.1" },
          };

          const fakeRes = {
            statusCode: 200,
            setHeader(name: string, value: string | string[]) {
              res.setHeader(name, value);
            },
            status(code: number) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(payload: unknown) {
              if (!res.headersSent) {
                res.setHeader("Content-Type", "application/json");
              }
              res.end(JSON.stringify(payload));
            },
          };

          try {
            await analyzeHandler(fakeReq, fakeRes);
          } catch {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Internal analysis error." }));
          }
        });
      });
    },
  };
}
