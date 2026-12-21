# Apps

Small static apps, built by voice and published automatically with Claude.

Each app lives in its own folder and is listed in `apps.json` (`name`, `slug`, `description`, `date`; optional `tag` for the small label, `url` to link a page hosted elsewhere (such as a Claude page) instead of a folder here, and `art` for the small illustration (`app`, `bottle`, `download`, `forecast`, `gauge`, `hello`, `signals`, `snapshot`, `tracker` or `vrm`)).
Live site: https://mayank1013.github.io/apps/

Everything in this repository is public. Do not add secrets or confidential material.

## Private apps

An app can be kept out of the public list. It is sealed into `vault/` (AES-256-GCM, key from a 4-digit code), its folder is not published, and its card only appears on the Apps page after the code is entered (lock button, left rail or bottom bar). Pages are opened through `private/`.

- Seal or update: `VAULT_CODE=<code> node tools/vault.mjs add <page.html> --name "Name" --tag Tag --art art [--description ".."] [--k <id>]`
- Also: `list`, `get <id> [out.html]`, `remove <id>`, and `rekey` (needs `NEW_VAULT_CODE` too).
- The code is never stored in this repository. A 4-digit code keeps casual visitors out; it is not strong protection, and anything committed earlier stays in git history.
