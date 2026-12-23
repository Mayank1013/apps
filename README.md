# Apps

Small static apps, built by voice and published automatically with Claude.

Each app lives in its own folder and is listed in `apps.json` (`name`, `slug`, `description`, `date`; optional `tag` for the small label, `url` to link a page hosted elsewhere (such as a Claude page) instead of a folder here, and `art` for the small illustration (`app`, `bottle`, `download`, `forecast`, `gauge`, `hello`, `signals`, `snapshot`, `tracker` or `vrm`)).
Live site: https://mayank1013.github.io/apps/

Everything in this repository is public. Do not add secrets or confidential material.

## Download and versions

`download/` lists the files in `download/files/` (titles, notes and dates come from `download/files.json`). When a file is replaced, the old copy is kept in `download/versions/` and shown on the card under "Earlier versions".

- Replace a file and keep the old one: `node tools/download-version.mjs <new-file> [<new-file> ...] --note "what changed"`. The current file becomes `<name>-vN` in `download/versions/`, and the new one is vN+1. A new name is added as v1.
- Dropping a file straight into `download/files/` on GitHub still works, but it overwrites the old copy; it stays in git history only.

## Private apps

An app can be kept out of the public list. It is sealed into `vault/` (AES-256-GCM, key from a 4-digit code), its folder is not published, and its card only appears on the Apps page after the code is entered (lock button, left rail or bottom bar). Pages are opened through `private/`.

- Seal or update: `VAULT_CODE=<code> node tools/vault.mjs add <page.html> --name "Name" --tag Tag --art art [--description ".."] [--k <id>]`
- Also: `list`, `get <id> [out.html]`, `remove <id>`, and `rekey` (needs `NEW_VAULT_CODE` too).
- The code is never stored in this repository. A 4-digit code keeps casual visitors out; it is not strong protection, and anything committed earlier stays in git history.
