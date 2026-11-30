import { createServer, type IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { handleAnalysis } from "../api/analyze";

function asRequest(incoming: IncomingMessage) {
  const method = incoming.method ?? "GET";
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === "string") headers.set(name, value);
    else value?.forEach((item) => headers.append(name, item));
  }
  const init: RequestInit & { duplex?: "half" } = { headers, method };
  if (method !== "GET" && method !== "HEAD") {
    init.body = Readable.toWeb(incoming) as RequestInit["body"];
    init.duplex = "half";
  }
  return new Request("http://localhost:8787/api/analyze", init);
}

createServer(async (incoming, outgoing) => {
  if (incoming.url !== "/api/analyze") {
    outgoing.writeHead(404).end();
    return;
  }
  try {
    const response = await handleAnalysis(asRequest(incoming), {
      key: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
      origin: process.env.ALLOWED_ORIGIN || "http://localhost:5173",
    });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(
      response.body ? Buffer.from(await response.arrayBuffer()) : undefined,
    );
  } catch {
    outgoing.writeHead(500).end();
  }
}).listen(8787, "127.0.0.1", () => {
  process.stdout.write("PDF Insight API: http://127.0.0.1:8787/api/analyze\n");
});
