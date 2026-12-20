# Marketing images

Images for Upwork, the Google Business Profile, and email. None of this is part of the site build or deployed.

Each folder has an HTML source that uses the site's colors and fonts, and a script that renders it with your installed Chrome.

| Folder | What | Render |
|---|---|---|
| `upwork/` | Project Catalog covers: `cover.html` (launch your AI-built app) and `cover-consult.html` (30-minute review). Final files are the dark versions: `cover-1600x1200.png`, `cover-1000x750.png`, and the `cover-consult-` pair. | `node marketing/upwork/render.mjs cover-consult dark` |
| `google/` | Business Profile cover (`cover-1920x1080.png`, `cover-1200x1200.png`) and logo (`logo-720x720.png`). The papers come from the site's real 3D hero, rendered into `scene-wide.png` and `scene-square.png`. | `npm run build`, then `node marketing/google/render.mjs` (add `--keep-scene` to reuse the papers) |
| `portfolio/` | One 1600x1200 image per project (desktop and phone), plus WERLA before and after its redesign. `raw/` holds the captures. | `node marketing/portfolio/render.mjs` (add `--keep-captures` to skip recapturing, or name projects, like `graffiti-grimoire`, to redo only those) |
| `email/` | Email signature images, transparent: `logo.png` (the flask with "Manco Labs" under it; `logo-on-dark.png` has light text) and phone, mail, and globe icons (`icon-*.png` in the site's deep green, `icon-*-light.png` in the flask's green). Email apps insert images at their own size, so the plain files are already the right size (logo 120px wide, icons 14px); the `@2x` copies are twice that, for apps where you can set the size, and stay sharper on phones. The icons are Lucide's (ISC license, in `icons/`). | `node marketing/email/render.mjs` |

## Rules

- Upwork images: no Manco Labs logo, no URL, and no contact info anywhere, including address bars.
- Email signature: the logo is fine; the contact details stay as text beside it, so people can click and copy them.
- Google images: the logo is fine, but no phone number, email, URL, prices, or mention of AI.
- Google crops covers differently on phones and computers, so the headline and laptop stay inside the center 60%.
- Check headlines at small sizes: 300px wide for Upwork, 400px for Google. Each script saves a small preview to `.cache/review/`.
- Never use em dashes.
