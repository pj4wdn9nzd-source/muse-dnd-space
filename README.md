# D&D Campaign Space: a persistent solo campaign, built in Muse

A complete, importable Muse Space that runs a long, persistent Dungeons and Dragons campaign with Muse as the Dungeon Master. It has persistent characters, a Chronicle that resumes where play stopped, honest server side dice, a dynamic weather engine, a painted atlas with a live data layer, full Pack and purse transactions, a counting XP ledger, a rules reference built on SRD 5.2.1, and a memory system designed so the DM does not contradict itself over a long campaign.

This repository contains the code and the story of how it was built. It contains no real campaign content. The original character, the original campaign's people, places, quests and story have all been removed. What ships here is the machinery, plus one small, clearly labelled example opening (an example town, example people, an example contract) so a fresh import runs end to end. Replace the example with your own campaign before you play, or delete it and start empty. See `docs/IMPORT.md`. If you would rather not deal with code at all, start with `docs/TALK_TO_YOUR_MUSE.md`: it gives you plain words to copy and paste to your own Muse for every step, from building the Space to designing your world and making your character.

## Start here: the credit that matters most

This project began from someone else's work, and that work deserves to be named first and prominently.

**The original framework: [Claude-based-dnd-framework-complete](https://github.com/hawaiidocpsb-dev/Claude-based-dnd-framework-complete) by hawaiidocpsb-dev, built with Claude (Anthropic).** Public repository, created 29 November 2026. Its code is MIT licensed and its written material is CC BY 4.0. That framework is the base and the idea this Space started from: a ready to play structure for running a long, persistent, rules honest D&D 5e campaign with Claude as Dungeon Master, with audited modules, a spoiler firewall, honest dice, and a record that survives every conversation. None of the framework's campaign content existed to copy, because it ships with none, and none of this repository's campaign content is included either, for the same reason.

Everything in this repository after that starting point, the Space itself, its interface, its engines and its memory build, was built by **Joseph Pisani** and **Cora (Muse)** in December 2026. Full credits and licences are in `docs/CREDITS.md`.

Rules credit: the System Reference Document 5.2.1 is by Wizards of the Coast LLC, used under CC BY 4.0. It is not redistributed in this repository. You supply your own copy, as the upstream framework also requires. Monster inspiration comes from Open5e and its openly licensed sources. See `docs/CREDITS.md`.

## The full story, from the start to now

### The base: a framework for an honest campaign (29 November 2026)

The upstream framework solved the hard problem of a long AI run campaign on paper first: modules built and audited before play, a spoiler firewall so sealed material never leaks into player facing text, honest dice with a log, state written the moment it changes, and a status record so a new conversation starts warm instead of cold. It was a folder of Markdown and Python tools, designed for Claude Code. The idea to take from it was not any single file. It was the discipline: the DM must not invent what the record says, must not leak what is sealed, and must be able to prove its numbers.

### 5 December 2026: the framework becomes a living Space

On 5 December 2026 the framework became a persistent Muse Space for solo play, with room for extra players in the same room. Muse is the DM. Characters persist with their hit points, inventory, quests and resume state, so play continues across sessions inside one place instead of being rebuilt in every chat. The Chronicle is the story record: one large card carrying narration, player actions, dice results and ledger lines. A character screenshot upload area lets a future player upload a sheet screenshot for Muse to read and build into a character, checked before play.

The first character was added the same day from a D&D Beyond PDF. That character, and everything about the original campaign's world as it was actually played, is personal campaign content and is not in this repository. The seed in this repository is a neutral example written for export.

Ease of life systems approved and built from the start: rest and resource tracking with tappable spell slot pips and counters, short and long rest resets, spell cards, a coin purse counter (gold, silver and copper, never below zero), conditions and concentration tracking, and a light combat strip for turn order and enemy health.

### 6 December 2026: atlas, weather, action economy, transactions, rules, dice

This was the biggest single build day.

- **The atlas.** The early single world map was rejected and replaced with a regional atlas of painted plates, strict flat top down at uniform scale, never one world map. The art layer is locked and carries no text. Labels, markers, the party token and the journey trail live in a live data layer above the art, gated by what the party has actually learned. A permanent floating compass opens on the party's current plate, and its centre is a real "you are here" button.
- **The weather engine.** Truly dynamic weather, generated server side against the current season (90 days per season, rain is one of seven seasonal outcomes), re-rolled on a new day, on arrival, on a long rest and on slow drift. The DM narrates the engine's weather exactly. A quest can lock a set weather, and the lock auto releases when the scenario ends, with a fresh seasonal roll. Scene pictures carry baked in weather versions rather than an animated overlay.
- **The dynamic action economy and turn menu.** Actions, attacks and spells work dynamically: spell slots are spent automatically on casting and tracked until a long rest, combat runs in proper turns (one action, one bonus action and movement), enemy turns step through one at a time, and casting a levelled spell asks which slot to spend, for upcasting control. The turn menu shows only the options that can actually be made at that point, in categories (Attack, Spells, Features, Items, Move and More), with a status strip for hit points, slots, concentration and the remaining budget. Unavailable options are hidden completely, not greyed out.
- **The NPC rumour ledger.** A shared ledger of world events, checked before narration and NPC conversation, filtered per NPC by settlement, named knowers, role and trade, elapsed campaign days, and public, local or private visibility. Sealed truths never enter it. This fixed a real failure in the original campaign, where an NPC did not know about a completed public event because completed quests vanished from what the DM was shown.
- **Full Pack and purse transactions.** Any buy, gift, giveaway, loot, drop, consumption or loss must update every proper area in the same turn: the Pack or inventory with its owner set, the purse, consumable counts, and a Chronicle ledger line. Prose alone is never the record. Player input is classified by intent (transaction, movement, meeting, learning, combat, spell, quest, rest, conversation) and routed to the systems it touches, with a reconciliation check so prose and state never diverge.
- **The rules reference.** SRD 5.2.1, the free CC BY 4.0 ruleset the framework expects, became the Space's official rules reference, with a searchable rules index, page numbers, and a DM digest carried in every narration prompt. Open5e monster sources were added as inspiration only: 8 sources, 3,207 monsters when last checked, each result credited, reskinned into the campaign world, never overriding the fiction, and no Product Identity creatures.
- **Dice fairness.** The campaign roller was examined in a separate test Space: results are decided by a cryptographic random generator, and any animation is presentation landing on that result. A fairness lab ran batches from 1,000 to 100,000 rolls with chi-square verdicts. Both the test roller and the campaign method were judged consistent with uniform in a 10,000 roll head to head. The honest dice log in the Chronicle records every roll and its method.

### 7 December 2026: memory v2, XP, and a voice

- **Memory v2.** A full memory build was made and tested in a separate test Space first, against a frozen snapshot of the live campaign, with a release gate of more than 300 leak probes and zero leaks required. The winning design is a full text search spine (FTS5) over the Chronicle, split into classified beats: player character known, DM only, NPC scoped, and public, classified deterministically, with sealed material never entering narrator prompts. Embeddings, a reranker and bounded hop expansion were all tested and rejected on measured results, and that rejection is part of the record. The build was promoted live the same day on the instruction "Build in", verified against the frozen baseline, with write time classification active for new beats. A Memory Inspector in the Campaign tab shows player character known facts only, with no spoiler toggle.
- **The XP system.** A counting XP system, not milestones: combat awards by challenge rating table split evenly among participants and payable once only, quests priced in bands when given, non-combat challenges priced like encounters, discovery and creative first use bonuses, all as Chronicle ledger lines naming amount, type and source. The displayed total must equal the sum of the ledger lines, and the ledger wins any dispute. Level up is flagged, never automatic, and the player confirms each change.
- **Bantering Oak narration.** After testing generic text to speech voices on campaign passages, one voice, Bantering Oak (British, very deep and wry, older), was chosen. Narration was first built in a test copy, checked on a phone, then built live on 7 December 2026 at 18:35. Every new DM narration entry is recorded automatically in the background, text lands immediately, and playback appears when the clip is ready. Older entries get a Narrate button on tap, with no automatic backfill. Player actions, dice lines and ledger lines are never narrated.
- **The character sheet** became collapsible the same day, with the header, the six abilities and saves pinned and tappable, and the remaining sections remembering their open or closed state.

### 8 December 2026: discipline, continuity, and demeanour

- **Cora's Core discipline additions.** Three proven rules from Cora's Core, the memory discipline Joseph and Cora built for Cora herself and which grew out of this campaign's memory build, were added live: a type match and multi hop completion rule, a sequence sanity check against entry order, and a conflict rule (a later entry wins an unmarked conflict, and the conflict is flagged in a log). New beats only get stronger write time classification, with no backfill of existing beats. A derived campaign core and routing state index, a memory skim, and a world fact supersession register sit behind the memory status action. The extended gate run passed with zero leaks. What was not built is also recorded: embeddings, reranking and fact layer answering stayed rejected or unadopted.
- **NPC demeanour continuity.** A fix for a real drift problem: an NPC's manner had changed between scenes with no cause in the record. Before each DM turn the system now puts each present NPC's stored disposition and description, plus their last established emotional state from recent beats, into the DM's context as continuity constraints. Demeanour changes only gradually, with a visible cause, and a public statement contradicting a private admission is signalled as self presentation while the admitted fact stays the truth in the record.
- **The continuity pack.** Later the same day, the demeanour fix was generalised into one continuity pack assembled for every narration route: present NPCs with disposition, description, last emotional state, physical status, location, presence, and what each one knows, believes and witnessed; open commitments and the current objective; campaign day, time and pending journeys as hard constraints, with arrival blocked while a journey is pending; and player character state and item custody guarded, so the gate flags casting with no slot left or healing at full health. Stale rows in the original campaign were repaired by update with provenance, never by resetting anything.
- **Presentation.** The Chronicle's outer card gained the Thin Gold Frame (set 4) as its border on 8 December, and on 9 December 2026 a scaled down version of the same frame was added around the Attack, Spells, Move and More tiles on the turn menu.

## What is in this repository

- `client/`: the React client (the Chronicle, character sheet, atlas, turn menu, rules section, settings), its build script, and its assets. Assets are generic: weather ambience audio, a compass rose, a wax seal, a campaign table painting, an unlabelled world map painting, and four text free atlas plate paintings. Place names are never baked into the art; they live in the data layer.
- `server/`: the server actions (the DM turn engine, combat, weather, atlas, memory, narration, rules and monster search), the Drizzle schema, the memory system, the SRD index and the Open5e source list.
- `drizzle/`: the SQL migrations, in order, that build the database from nothing.
- `docs/ARCHITECTURE.md`: how it is structured, and how the pieces fit.
- `docs/TALK_TO_YOUR_MUSE.md`: the plain words version. Copy and paste prompts for talking to your own Muse about every setup task, no code knowledge needed.
- `docs/IMPORT.md`: step by step, taking this code into your own Muse and making it your own campaign.
- `docs/CREDITS.md`: every credit and licence, in full.

## What is deliberately not here

- The original character, including portraits. The two character portrait images were removed entirely. Add your own through the screenshot upload.
- The original campaign's people, places, quests, sealed truths and story. The seed data in this export is a neutral, clearly labelled example with invented example names, written for this repository. The five one off data repair actions that existed only to fix the original live campaign's records were removed; they had no meaning for any other campaign. Their general lessons live on in the continuity pack, which is included in full.
- The SRD 5.2.1 text itself. The code carries an index, summaries and a digest written for this table. The document is yours to download from Wizards of the Coast under CC BY 4.0.
- Any database, Chronicle entries, narration audio, or play data. A fresh import starts with an empty campaign and the example seed.

## Licence

Code in this repository is MIT, copyright Joseph Pisani. See `LICENSE`. Upstream, SRD and Open5e terms are set out in `docs/CREDITS.md` and remain theirs.
