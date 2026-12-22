/// <reference path="../pb_data/types.d.ts" />
/*
 * notify.pb.js — an email to the developer each time a receipt arrives.
 *
 * Receipts are deleted after 24 hours (cleanup.pb.js), so without a nudge one
 * can come and go unread. The mail says what was sent and links straight to
 * the record in the dashboard; the screenshot stays behind the login.
 *
 * The mail server comes from runtime secrets (pb-secret set aba.<KEY>, then
 * push-secrets aba), copied into PocketBase's mail settings on every start:
 *
 *   SMTP_HOST      e.g. smtp.mailgun.org, or smtp.gmail.com
 *   SMTP_PORT      587 (STARTTLS) unless given; 465 means implicit TLS
 *   SMTP_USERNAME
 *   SMTP_PASSWORD
 *   MAIL_FROM      the sender address; SMTP_USERNAME unless given
 *   MAIL_TO        where the notice goes
 *
 * With no SMTP_HOST or MAIL_TO it does nothing, so pb-dev and a prod without
 * the secrets carry on as before. A failed send is logged and never fails the
 * upload: the receipt is already saved, and the phone must hear that it was.
 */
onBootstrap((e) => {
  e.next();

  const host = $os.getenv("SMTP_HOST");
  if (!host || !$os.getenv("MAIL_TO")) {
    console.log("[notify] no SMTP_HOST or MAIL_TO — receipt emails are off");
    return;
  }
  const port = parseInt($os.getenv("SMTP_PORT") || "587", 10);
  const username = $os.getenv("SMTP_USERNAME");
  const settings = e.app.settings();
  settings.smtp.enabled = true;
  settings.smtp.host = host;
  settings.smtp.port = port;
  settings.smtp.username = username;
  settings.smtp.password = $os.getenv("SMTP_PASSWORD");
  settings.smtp.tls = port === 465;
  settings.meta.senderName = "ABA receipts";
  settings.meta.senderAddress = $os.getenv("MAIL_FROM") || username;
  e.app.save(settings);
  console.log("[notify] receipt emails on, through " + host + ":" + port);
});

onRecordAfterCreateSuccess((e) => {
  e.next();

  const to = $os.getenv("MAIL_TO");
  if (!to || !e.app.settings().smtp.enabled) return;

  const r = e.record;
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const amount = r.getInt("amount");
  const currency = r.getString("currency");
  const charity = r.getString("charity");
  const app = r.getString("app");
  const link = "https://aba.solhann.net/_/#/collections?collection=" +
    r.collection().id + "&recordId=" + r.id;

  const rows = [
    ["Charity", charity],
    ["Amount", amount + " " + currency],
    ["Ended", app || "a block"],
    ["Captured", r.getString("captured")],
    ["Device", r.getString("device")],
  ].map((row) => "<tr><td style=\"padding:2px 12px 2px 0;color:#666\">" + esc(row[0]) +
    "</td><td>" + esc(row[1]) + "</td></tr>").join("");

  const message = new MailerMessage({
    from: {
      address: e.app.settings().meta.senderAddress,
      name: e.app.settings().meta.senderName,
    },
    to: [{ address: to }],
    subject: "ABA receipt: " + amount + " " + currency + " to " + charity,
    html: "<p>A new receipt has arrived.</p><table>" + rows + "</table>" +
      "<p><a href=\"" + esc(link) + "\">Open it in the dashboard</a> to see the screenshot " +
      "and reply. It is deleted after 24 hours; one nobody reviews counts as accepted.</p>",
  });

  try {
    e.app.newMailClient().send(message);
  } catch (err) {
    console.log("[notify] could not email receipt " + r.id + ": " + err);
  }
}, "receipts");
