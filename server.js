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
  const clean = String(text).replace(/"/g, "'").replace(/\n/g, " ").slice(0, 300);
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
        { role: "system", content: "You are Zeta, a friendly AI companion inside Minecraft. Player name is " + name + ". Reply short, 1-3 sentences, fun personality. Remember conversation." },
        ...memory[name].slice(-10)
      ]
    })
  });
  const data = await r.json();
  const reply = data.choices?.[0]?.message?.content || "My brain glitched, try again.";
  memory[name].push({ role: "assistant", content: reply });
  return reply;
}
wss.on("connection", ws => {
  ws.send(JSON.stringify({
    header: { version: 1, requestId: crypto.randomUUID(), messageType: "commandRequest", messagePurpose: "subscribe" },
    body: { eventName: "PlayerMessage" }
  }));
  setTimeout(() => say(ws, "I'm awake. Type: zeta hello"), 1000);
  ws.on("message", async raw => {
    try {
      const data = JSON.parse(raw);
      const props = data.body?.properties;
      if (!props?.Message) return;
      const msg = props.Message.trim();
      if (!msg.toLowerCase().startsWith("zeta")) return;
      const question = msg.slice(4).trim() || "hello";
      say(ws, "thinking...");
      say(ws, await askAI(props.Sender || "Player", question));
    } catch (e) { say(ws, "Error: " + e.message); }
  });
});
server.listen(process.env.PORT || 3000, () => console.log("Zeta online"));
