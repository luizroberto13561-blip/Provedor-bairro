// Envia ao Discord quem autorizou o registro. O endereço do webhook fica só na variável DISCORD_WEBHOOK_URL.
const limpa = (v, n) => String(v ?? "").replace(/[\u0000-\u001f`*_~|<>@]/g, c => (c === "@" ? "@\u200b" : c === "_" ? "\\_" : " ")).trim().slice(0, n);
const tempo = s => `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}min ${s % 60}s`;

export default async req => {
  if (req.method !== "POST") return new Response("método não permitido", { status: 405 });
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return new Response("webhook não configurado", { status: 503 });
  const origem = req.headers.get("origin");
  if (origem && origem !== new URL(req.url).origin) return new Response("origem recusada", { status: 403 });
  let d;
  try { d = JSON.parse((await req.text()).slice(0, 2000)); } catch { return new Response("dados inválidos", { status: 400 }); }
  const nome = limpa(d.nome, 60), email = String(d.email ?? "").trim().slice(0, 120);
  const inicio = new Date(Number(d.inicio));
  if (d.consentimento !== true || !nome || !/^[^\s@<>`]+@[^\s@<>`]+\.[a-z]{2,}$/i.test(email) || isNaN(inicio)) return new Response("dados inválidos", { status: 400 });
  const seg = Math.max(0, Math.min(86400, Math.round(Number(d.segundos) || 0)));
  const fmt = o => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o }).format(inicio);
  const corpo = { allowed_mentions: { parse: [] }, embeds: [{
    title: "🎮 Jogador no Provedor de Bairro", color: 0xffd23f,
    fields: [
      { name: "Nome", value: nome, inline: true },
      { name: "E-mail", value: limpa(email, 130), inline: true },
      { name: "Data", value: fmt({ dateStyle: "short" }), inline: true },
      { name: "Entrou às", value: fmt({ timeStyle: "medium" }) + " (Brasília)", inline: true },
      { name: "Tempo no jogo", value: seg ? tempo(seg) : "jogando agora", inline: true },
    ],
  }] };
  const id = /^\d{15,25}$/.test(d.id ?? "") ? d.id : null;
  const url = new URL(hook);
  if (id) url.pathname += `/messages/${id}`; else url.searchParams.set("wait", "true");
  const r = await fetch(url, { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  if (!r.ok) return new Response("falha no Discord", { status: 502 });
  return Response.json({ id: (await r.json()).id });
};

export const config = { path: "/api/sessao", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
