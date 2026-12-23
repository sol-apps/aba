/// <reference path="../pb_data/types.d.ts" />
/*
 * receipt_log.pb.js — keeps a lasting row in receipt_log for every receipt.
 *
 * A row is written when a receipt arrives, and the verdict and reply are
 * copied across whenever they're saved in the dashboard. Only the details go
 * in, never the screenshot or the install key. A failure here is logged and
 * never fails the upload or the reply.
 */
onRecordAfterCreateSuccess((e) => {
  e.next();
  const r = e.record;
  try {
    const log = new Record(e.app.findCollectionByNameOrId("receipt_log"));
    for (const name of ["proof", "charity", "amount", "currency", "captured", "app",
                        "device", "block", "verdict", "reply"]) {
      log.set(name, r.get(name));
    }
    log.set("receipt", r.id);
    e.app.save(log);
  } catch (err) {
    console.log("[receipt_log] could not log receipt " + r.id + ": " + err);
  }
}, "receipts");

onRecordAfterUpdateSuccess((e) => {
  e.next();
  const r = e.record;
  try {
    const log = e.app.findFirstRecordByData("receipt_log", "proof", r.getString("proof"));
    log.set("verdict", r.get("verdict"));
    log.set("reply", r.get("reply"));
    e.app.save(log);
  } catch (err) {
    console.log("[receipt_log] could not update the log for receipt " + r.id + ": " + err);
  }
}, "receipts");
