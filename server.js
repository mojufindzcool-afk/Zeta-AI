const http = require("http");
const { WebSocketServer } = require("ws");
const crypto = require("crypto");

const server = http.createServer((req, res) => res.end("Zeta AI online"));
const wss = new WebSocketServer({ server });
const memory = {};

function sendCmd(ws, cmd) {
  ws.send(JSON.stringify({
    header: { version: 1, requestId: crypto.randomUUID(), messageType: "commandRequest", messagePurpose: "commandRequest" },
    body: { version: 1, commandLine: cmd, origin: { type: "player" } }
  }));
}
function say(ws, text) {
  const clean = String(text).replace(/"/g, "'").replace(/\\/g, "").replace(/\n/g, " ").slice(0, 300);
  sendCmd(ws, `tellraw @a {"rawtext":[{"text":"§d[Zeta] §f${clean}"}]}`);
}
async function askAI(name, msg) {
  memory[name] = memory[name] || [];
  memory[name].push({ role: "user", content: msg });
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + process.env.OPENROUTER_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openrouter/free",
      messages: [
        {
