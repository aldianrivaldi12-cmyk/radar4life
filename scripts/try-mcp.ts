// Radar for AI, asked by the official MCP client over HTTP, with the live data of radar4life.com behind it. Needs: npm i @modelcontextprotocol/sdk in a folder of its own (NODE_PATH).
// Run: npx esbuild scripts/try-mcp.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/mc/try.mjs && node /tmp/mc/try.mjs
import { createServer } from "node:http";
import { handleMcp } from "../worker/mcp.ts";
const ask = async (p: string) => (await fetch("https://radar4life.com" + p)).json();
createServer(async (q, r) => { let b = ""; for await (const c of q) b += c; const a = await handleMcp(new Request("http://x" + q.url, { method: q.method, body: q.method === "POST" ? b : undefined }), ask); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); }).listen(8790, () => console.log("ready"));
