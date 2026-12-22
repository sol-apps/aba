/// <reference path="../pb_data/types.d.ts" />
/*
 * notify.pb.js — an email to the developer each time a receipt arrives.
 *
 * Receipts are deleted after 24 hours (cleanup.pb.js), so without a nudge one
 * can come and go unread. The mail says what was sent and links straight to
 * the record in the dashboard; the screenshot stays behind the login.
 *
 * This server can't send mail itself (no mail program, and outbound port 25 is
 * blocked), so it hands the message to a Cloudflare Worker, kit/notify-worker,
 * which sends it through Cloudflare Email Routing. Two runtime secrets
 * (pb-secret set aba.<KEY>, then push-secrets aba):
 *
 *   NOTIFY_URL     the Worker's address
 *   NOTIFY_TOKEN   the shared secret it checks
 *
 * Without them it does nothing, so pb-dev carries on as before. A failed send
 * is logged and never fails the upload: the receipt is already saved, and the
 * phone must hear that it was.
 */
onRecordAfterCreateSuccess((e) => {
  e.next();

  const url = $os.getenv("NOTIFY_URL");
  const token = $os.getenv("NOTIFY_TOKEN");
  if (!url || !token) return;

  const r = e.record;
  const amount = r.getInt("amount");
  const currency = r.getString("currency");
  const charity = r.getString("charity");
  const link = "https://aba.solhann.net/_/#/collections?collection=" +
    r.collection().id + "&recordId=" + r.id;

  const text = [
    "A new receipt has arrived.",
    "",
    "Charity:  " + charity,
    "Amount:   " + amount + " " + currency,
    "Ended:    " + (r.getString("app") || "a block"),
    "Captured: " + r.getString("captured"),
    "Device:   " + r.getString("device"),
    "",
    "See the screenshot and reply in the dashboard:",
    link,
    "",
    "It is deleted after 24 hours; one nobody reviews counts as accepted.",
  ].join("\n");

  try {
    const res = $http.send({
      url: url,
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + token },
      body: JSON.stringify({
        subject: "ABA receipt: " + amount + " " + currency + " to " + charity,
        text: text,
      }),
      timeout: 10,
    });
    if (res.statusCode !== 200) {
      console.log("[notify] email for receipt " + r.id + " failed: HTTP " + res.statusCode);
    }
  } catch (err) {
    console.log("[notify] could not email receipt " + r.id + ": " + err);
  }
}, "receipts");
