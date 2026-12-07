## Start here

- Read [HANDOFF.md](HANDOFF.md) for owner preferences, interaction contracts, prior reversals, and open work. Use [README.md](README.md) for the developer setup and deployment. Inspect Git status and the current implementation before editing; the handoff's status snapshot will age.

## Project rules

- Keep owner-editable copy and project records in [src/content/](src/content/). Page and project JSON are the authored data; TypeScript loads, validates, and renders it. A new case study should not require layout code. Keep project slugs stable and shared headings in shared content; don't add per-project title overrides or duplicate labels without a reason.
- Keep the portfolio static: no database or paid APIs. The contact form validates with Zod in [contact.ts](src/lib/contact.ts) and opens a `mailto:` link. Gallery records without a `path` render labelled placeholders; records with a path use media from [src/assets/](src/assets/).
- Make focused changes to the existing site. Preserve surrounding copy, responsive layout, motion, and interactions. In a proofread, preserve the owner's voice and only rephrase if necessary. Check the actual renderer for JSON newline requests; word wrap in the editor is separate from site rendering.
- Treat gallery flipping and process routing as interaction contracts, not redesign opportunities. For layout or animation changes, check actual browser behavior at representative widths and zoom. Prioritize reliable routing over cosmetic jitter. Keep local Playwright tooling and screenshots outside the repository.
- Don't hand-edit generated files such as [routeTree.gen.ts](src/routeTree.gen.ts) unless specifically required. Preserve unrelated work and keep commits scoped. Don't assume untracked material is for publication: use only approved media and public-facing details, and leave the private résumé out of project docs and commits.
