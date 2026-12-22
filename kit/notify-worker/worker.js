// aba-notify — the Cloudflare Worker that emails the developer when a receipt
// arrives. aba.solhann.net can't send mail itself (no mail program, and the host
// blocks outbound port 25), so its hook POSTs here and Cloudflare Email Routing
// delivers to the verified address that already receives aba@ mail.
//
// POST / with "Authorization: Bearer <TOKEN>" and {"subject": "...", "text": "..."}.
import { EmailMessage } from "cloudflare:email";

const b64 = (s) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("POST only\n", { status: 405 });
    if (!env.TOKEN || request.headers.get("authorization") !== "Bearer " + env.TOKEN) {
      return new Response("unauthorised\n", { status: 401 });
    }
    let body;
    try { body = await request.json(); } catch { return new Response("bad json\n", { status: 400 }); }
    const subject = String(body.subject || "ABA receipt").slice(0, 200);
    const text = String(body.text || "").slice(0, 20000);

    const raw = [
      "From: ABA receipts <" + env.FROM + ">",
      "To: " + env.TO,
      "Subject: =?UTF-8?B?" + b64(subject) + "?=",
      "Message-ID: <" + crypto.randomUUID() + "@solhann.net>",
      "Date: " + new Date().toUTCString(),
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      b64(text).replace(/.{76}/g, "$&\r\n"),
    ].join("\r\n");

    try {
      await env.MAIL.send(new EmailMessage(env.FROM, env.TO, raw));
    } catch (err) {
      return new Response("send failed: " + err + "\n", { status: 502 });
    }
    return new Response("sent\n");
  },
};
