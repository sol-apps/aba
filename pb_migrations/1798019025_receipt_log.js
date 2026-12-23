/// <reference path="../pb_data/types.d.ts" />
/*
 * receipt_log: what each receipt said, kept for a year after the receipt
 * itself (screenshot and all) is deleted at 24 hours.
 *
 * The owner decided on 2026-12-23 that the details are worth keeping to look
 * back on, but the screenshot is not: it can show a donor's name or email.
 * So this holds no image and no install key. pb_hooks/receipt_log.pb.js writes
 * a row when a receipt arrives and copies the verdict and reply across when
 * they're set in the dashboard; pb_hooks/cleanup.pb.js deletes rows older than
 * 365 days. The privacy policy says the same.
 *
 * Superusers only: every rule is null, so nothing about it is public.
 */
migrate((app) => {
  const log = new Collection({
    type: "base",
    name: "receipt_log",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      // The receipt's record id while it still exists, for the link back.
      { name: "receipt", type: "text", required: true, max: 15 },
      { name: "proof", type: "text", required: true, min: 36, max: 36 },
      { name: "charity", type: "text", required: true, max: 80 },
      { name: "amount", type: "number", required: true, onlyInt: true },
      { name: "currency", type: "text", required: true, max: 3 },
      { name: "captured", type: "date" },
      { name: "app", type: "text", max: 40 },
      { name: "device", type: "text", max: 36 },
      { name: "block", type: "text", max: 36 },
      { name: "verdict", type: "select", values: ["accepted", "flagged"], maxSelect: 1 },
      { name: "reply", type: "text", max: 1000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX `idx_receipt_log_proof` ON `receipt_log` (`proof`)",
      "CREATE INDEX `idx_receipt_log_device` ON `receipt_log` (`device`)",
      "CREATE INDEX `idx_receipt_log_created` ON `receipt_log` (`created`)",
    ],
  });
  app.save(log);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("receipt_log"));
});
