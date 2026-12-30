# Principal Michael Lee · Digital Business Card

An interactive, Warm Editorial Studio digital business card built for a school principal—featuring relationship-based sharing editions, offline QR code generation, one-tap `.vcf` contact downloads, tactile animations & synthesized audio, and a privacy-first "Where We Met" exchange.

## Key Features

- **3 Relationship Editions**: Switch between **School & Families**, **Work & Educators**, and **Personal & Friends** to control exactly which contact details appear on the card and inside downloadable `.vcf` files (for example, keeping a personal cell phone hidden in School & Work editions).
- **Offline QR Studio**: Generates scannable QR codes right in the browser pointing to non-identifying edition URLs (`/?v=school`, `/?v=work`, `/?v=personal`)—zero personal info in URLs, zero external QR servers.
- **Tailored Visitor Experience & Share Back**: When someone scans your QR, they land directly on their edition of the card and can save your contact (`.vcf`), copy details, press the Principal's Stamp, or fill out a quick "Nice to Meet You" slip that generates a scannable **Return QR Code** and pre-filled Email/Text handoff.
- **Privacy-First Local Storage**: All saved "Where We Met" notes and local card edits stay strictly on the user's device with manual JSON export/import backups, zero ads/trackers, and Cloudflare server request logging disabled.

## Local Development

```bash
npm install
npm run dev
```

## Updating Sample Details

All public sample details live in one file: [`src/data/sampleProfile.ts`](src/data/sampleProfile.ts). Update that file when you are ready to replace the sample school/contact information, then rebuild and redeploy.

## Deploying to Cloudflare Workers

```bash
npm run deploy
```

Configured in [`wrangler.jsonc`](wrangler.jsonc) to deploy as Cloudflare Workers Static Assets to `https://card.michaellee.app` on the free tier, with server request logging disabled for privacy.
