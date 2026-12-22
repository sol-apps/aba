---
solhann_app: true
slug: aba
title: ABA receipts
description: Where the ABA iPhone app sends a donation receipt when someone ends a block early, and where the developer's reply to it is written.
---

# ABA receipts

Where the ABA iPhone app sends a donation receipt when someone ends a block
early, and where the developer's reply to it is written.

**Live:** https://aba.solhann.net

A solhann.net app with its own PocketBase (0.39.5). Nobody signs in. The app that
talks to it is the ABA iPhone app (its `Donation/ReceiptServer.swift`).

## What it holds

One collection, `receipts`. No accounts: the platform's public mode closes
sign-up, and nobody using ABA should need one.

- **Sending.** Each install of ABA makes a 256-bit key once and keeps it in the
  Keychain. It sends every receipt with that key in the `X-ABA-Install`
  header. `pb_hooks/receipts.pb.js` files the receipt under the key (a hidden
  field: no response ever carries it, and PocketBase ignores hidden fields in
  a non-superuser's request body, so the hook copies it from the header) and
  caps an install at twenty receipts a day.
- **Reading back.** An install lists and views only the receipts sent with
  its own key. Anyone else gets an empty list, and a 404 by id.
- **Replying.** `verdict` (accepted or flagged) and `reply` are written by a
  superuser in the dashboard; the sender can't set them (create rule) or
  change anything after (update rule: superusers only). ABA reads them back
  when it next comes to the front, shows the reply once, and keeps it under
  Receipts in Settings.
- **Screenshots** are protected files: never served without a file token.
  They can show a donor's name or email.
- **Kept for 24 hours.** `pb_hooks/cleanup.pb.js` runs hourly and deletes
  every receipt older than a day, screenshot and all, so one lives 24 to 25
  hours. One nobody reviewed in that time counts as accepted. ABA keeps its own
  copy of each receipt and of any verdict or reply it already read, so the
  phone loses nothing when the server forgets.
- **An email for each receipt.** `pb_hooks/notify.pb.js` mails the developer
  what was sent, with a link to the record in the dashboard. The mail server
  comes from runtime secrets (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`,
  `SMTP_PASSWORD`, `MAIL_FROM`, `MAIL_TO`, set with `pb-secret set aba.<KEY>`
  and sent with `push-secrets aba`). Without them it sends nothing. A failed
  send is logged and never fails the upload.
- **Retries** are safe: `proof` (the app's id for the receipt) is unique, so a
  second upload is refused as a duplicate, which the app counts as sent.

What anyone can do without the developer's login: load the page, send a receipt,
and list or view the receipts sent with their own install key. Its one schedule
is the clean-up.

## Run it locally

`pb-dev` from this checkout serves it at http://127.0.0.1:8090. Point ABA's
Demo build at it and queue a sample receipt without going through the donation
gate:

```sh
xcrun simctl launch <udid> net.solhann.ABA.demo -aba-server http://127.0.0.1:8090 -aba-receipt
```

Reply in the dashboard at http://127.0.0.1:8090/_/ (receipts ▸ the record ▸
verdict, reply ▸ Save), then bring ABA back to the front. On production it's
https://aba.solhann.net/_/, as `admin@solhann.net` with the password prod
generated (`/etc/pocketbase/aba.superuser`, root only).

The scaffold's example `pb_hooks/main.pb.js` is gone on purpose: its
commented-out `$http.send` and `cronAdd` examples fail the lint for an app
whose spec declares neither.
