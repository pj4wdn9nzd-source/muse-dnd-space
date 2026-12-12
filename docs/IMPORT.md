# Importing this Space into your own Muse

Step by step: take this code, turn it into a working Muse Space of your own, supply your own rules document, and make your own character. No step requires the original campaign, its database, or its author.

You do not have to do any of this by hand. `docs/TALK_TO_YOUR_MUSE.md` gives you plain words to copy and paste to your own Muse for every step below, and most people should start there. This document is the technical version, for anyone who wants the file names and the detail underneath.

## What you need

- A Muse account that can create Spaces.
- This repository's files.
- Your own copy of the System Reference Document 5.2.1 (free, from Wizards of the Coast, under CC BY 4.0). It is not in this repository and must never be committed to a public copy of yours either.
- Optional: a character sheet (a D&D Beyond PDF or a screenshot) if you want to import an existing character.

## Step 1: Create the Space from this source

1. In Muse, start a new Space and choose to build it from existing source files, then provide this repository's contents (upload the files, or point Muse at your clone of the repository and ask it to build a Space from the source at the repository root).
2. Keep the layout exactly as it is: `space.json` at the root, `client/` with `client/src/`, `client/index.html`, `client/build.mjs` and `client/tsconfig.json`, `server/` with `server/src/` and `server/tsconfig.json`, `drizzle/` with the SQL migrations and `drizzle/meta/_journal.json`, plus `package.json`, `tsconfig.base.json` and `bunfig.toml`.
3. Let the Space builder build and publish it. Do not run `bun run build` by hand and do not edit anything under a `.space-build` folder; the builder owns the built output.
4. The builder runs the Drizzle migrations in `drizzle/` in order against a fresh database. That creates every table empty. There is no database file to copy, and none is included.

## Step 2: First open, and the example seed

On first use, the server seeds one campaign record from the `START` constant in `server/src/actions.ts`, and, the first time state is read, an example starting world: an example harbour town, its inn, hall, store and shrine, a handful of example people, two example contracts and one sealed example quest, and a small example atlas of invented places that match the bundled plate paintings.

This seed is a worked example, clearly labelled in the code. It exists so you can press things and see how a turn, a purchase, a weather roll and a memory lookup behave before you commit to your own world. Play a throwaway session with it if you like. Then make it yours (Step 4), or reset and start empty (Step 5).

## Step 3: Supply your own SRD

1. Download the free System Reference Document 5.2.1 from Wizards of the Coast: https://www.dndbeyond.com/srd (CC BY 4.0).
2. You do not need to put the document in the code. The Space already carries an SRD index, page references, summaries and the DM digest in `server/src/srd.ts`, and its Rules section links to the official page and carries the required attribution. Keep your downloaded copy for your own reference at the table.
3. Keep the attribution intact. It lives in the Rules section of the client and in `docs/CREDITS.md` of this repository.
4. Monster search works out of the box against the live Open5e API and needs no key. Results are inspiration only and are credited per source in the interface.

## Step 4: Make the campaign yours

Edit the seed before real play, in `server/src/actions.ts`:

1. Replace the `START` constant: your campaign title, setting, premise, starting location, world palette, next beat, resume text, and your sealed DM notes. The sealed notes are the spoiler firewall's content: never write sealed truths anywhere player facing.
2. Replace or extend the example starting world in `seedStartingWorld` (locations, NPCs, quests, starting items), and the atlas definitions (`MAP_DEFS`, `ROUTE_DEFS`, `ATLAS_EXTRAS` in the same file) if your world differs from the example geography. The bundled plate paintings show a northern mainland, western and northern isles, and a second isle across a narrow sea; if your world looks different, replace the paintings in `client/src/assets/` with your own text free art and update the plate definitions in `client/src/App.tsx`. Keep names out of the artwork: labels belong in the data layer.
3. Ask Muse to rebuild the Space after your edits (an edit through the Space builder, not a hand build), then open it and check the Campaign tab shows your title, setting and starting place.
4. If you already played with the example seed, use the Space's reset instead of editing under live data: see Step 5, then your edited seed is what the fresh campaign starts from.

## Step 5: Optional, start from a completely empty campaign

Use the `resetCampaign` action from the Campaign settings in the Space (or ask Muse to run it) to wipe play data back to the seed. To ship no seed at all, replace the `START` fields with your own opening and empty the arrays in `seedStartingWorld`; the upstream framework this descends from ships with no campaign, and this code works the same way once the example is removed.

## Step 6: Make your character

Two routes, both built in:

1. **From a sheet you already have.** In the Space, open the character area and use the screenshot upload: upload a character sheet screenshot (or build from a D&D Beyond style sheet), check the parsed result carefully (abilities, saves, skills, attacks, spells, equipment), and confirm it before play. The sheet parser reads structured rolls out of sheet text, so check any number it could not find rather than assuming it.
2. **From scratch.** Ask the DM in the Space to help you build a character under SRD 5.2.1, then enter it through the character editor: name, species, class, level, ability scores, hit points, armour class, skills, spells and equipment. Note the SRD scope: it includes one subclass per class (for Clerics, the Life Domain). A character using Handbook content, such as a War Domain cleric, is fully playable: those features come from the character's own sheet, and the Space's rules index flags them as Handbook content where relevant.
3. Add a portrait if you like, through the same upload route. This repository ships no character portrait on purpose.
4. Set your starting coin in the purse and your gear in the Pack. From then on, let the systems move them: buys, loot, gifts and losses update the Pack, the purse and the Chronicle ledger in the same turn.

## Step 7: Play, and a few habits worth keeping

- Say what your character does in the action box, or use the turn menu in combat. Prompted checks appear inline in the Chronicle with their DC and modifier; one tap rolls them.
- The Chronicle is the record. If prose and state ever disagree, the ledger lines and the system records win, and corrections are appended as explicit correcting lines, never silent edits. That rule comes straight from the upstream framework and is the reason long campaigns stay honest.
- Weather, travel time and XP are engine owned. Do not ask the DM to fudge them; ask it to show you the log.
- Narration audio is on by default in Settings. It records new narration entries in the background in the voice identified in `server/src/actions.ts`. Change that constant to a voice available to your own Muse if you want a different narrator, or turn narration off and keep the Space text only, with ambience and dice sounds.
- Back up by exporting your Space's data from Muse, and keep your own copy of this repository with your seed edits. Your campaign data lives in your Space's database, not in this repository, and it is yours alone.

## Troubleshooting

- **The Space builds but opens empty.** The migrations have not run or the first `getState` call has not seeded yet. Ask Muse to rebuild the Space and open it again; check `drizzle/meta/_journal.json` still lists every migration file in `drizzle/`.
- **A place name appears on a map painting.** It should not: art is text free by design and labels come from data. If you replaced the art with labelled art, swap it for a text free version and keep the names in `MAP_DEFS`.
- **Monster search returns nothing.** It calls the live Open5e API; check the Space has network access, and try a broader name or a lower challenge rating filter.
- **Narration never becomes ready.** Recordings are background tasks with a three minute stale limit, after which the entry is marked failed and can be retried from the entry. Check the narration toggle in Settings is on, and that the voice identifier in `server/src/actions.ts` names a voice your Muse can use.
