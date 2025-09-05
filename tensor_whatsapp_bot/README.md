
# Tensor WhatsApp Bot (One-Click Style)

This is a minimal WhatsApp Cloud API bot you can run on **Replit** (easiest), **Render**, or **Railway**.

## What you need from Meta (WhatsApp Cloud API)
1. Go to developers.facebook.com → My Apps → Create App → **Business**
2. Add product **WhatsApp**.
3. Get:
   - **Permanent Access Token**
   - **WhatsApp Phone Number ID**
   - (Pick any) **VERIFY_TOKEN** e.g. `tensor-verify-123`

## Deploy on Replit (fastest)
1. Go to https://replit.com → Create Repl → Import from ZIP → upload this project zip.
2. In **Secrets (lock icon)**, add:
   - `WHATSAPP_TOKEN` = your permanent token
   - `WHATSAPP_PHONE_ID` = your phone number ID
   - `VERIFY_TOKEN` = your chosen verify token
   - (Optional) `BOOKING_LINK` = your booking link
3. Click **Run** → copy the public URL (looks like `https://<your-repl>.repl.co/`).

## Connect webhook in Meta
1. In **WhatsApp > Configuration** click **Edit** webhook.
2. **Callback URL** = `YOUR_PUBLIC_URL/webhook`
3. **Verify Token** = the same string you set in Replit (`VERIFY_TOKEN`).
4. Click **Verify and Save**.
5. Subscribe to **messages**.

## Test
Send a WhatsApp message to your business number from your phone: "hi", "services", "book", etc.

## Customize replies
- Edit **bot_kb.json** to change intents, triggers, and replies.
- Buttons are limited to **max 3** by WhatsApp.

