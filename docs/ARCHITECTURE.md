# Architecture

How the D&D Campaign Space is structured, and how the pieces fit together. For the story of why it looks like this, read the README. For taking the code into your own Muse, read `docs/IMPORT.md`.

## Shape at a glance

The Space is a TypeScript web artifact with three layers:

- `client/`: a React single page app. It renders the Chronicle, the character sheet, the atlas, the turn menu, the rules section and settings, and it calls server actions for everything that changes state. It holds no campaign truth of its own.
- `server/`: server actions in `server/src/actions.ts`, the database schema in `server/src/schema.ts`, the memory system in `server/src/memory.ts`, the pure memory eligibility and NPC dialogue policy in `server/src/memory-policy.ts` with synthetic tests in `server/tests/`, the SRD index in `server/src/srd.ts`, and the Open5e source list in `server/src/open5e.ts`.
- `drizzle/`: ordered SQL migrations that build the database from nothing. A fresh import runs them in order; the schema in code and the migrations describe the same tables.

State lives in the Space's own database (SQLite through Drizzle). Nothing about a campaign lives in the client bundle, in files, or in the model's context between turns. Every turn rebuilds its context from the database.

## The client

- `client/src/App.tsx`: the whole interface. Main areas: the Chronicle feed (narration, player actions, dice traces, ledger lines, scene header with weather and time chips), the character hub and collapsible sheet (six core abilities always visible at the top, saves and skills tappable to roll), the atlas (four painted plates with a live data layer), the turn menu, the Campaign tab (including the Memory Inspector), the Rules section, and Settings (including the narration toggle).
- `client/src/spells.ts`: spell cards for the example cleric list, with casting time, range, duration, concentration and a plain summary effect line. A spell with no card still shows on the sheet from the character's own spell list.
- `client/src/ambience.ts` and `client/src/audio.ts`: the scene ambience engine. The campaign's current weather and scene kind choose a bundled audio loop; dice sounds play on rolls. Audio assets live in `client/src/assets/audio/` and are generic weather and place loops.
- `client/src/assets/`: artwork. The atlas plates, the world map painting and the campaign table painting are text free by design: no place name is ever baked into art, because names, markers, the party token and the journey trail are drawn from the atlas data layer at run time. The compass rose and the wax seal (the DM status seal in the Chronicle) are generic ornaments.
- `client/build.mjs` and the tsconfig files: the standard Muse Space build wiring. You do not run these by hand; the Space builder does. See `docs/IMPORT.md`.

## The server

`server/src/actions.ts` is the engine room. Its exported actions cover:

- **State and story**: `getState`, `getStoryPage`, `addStoryEntry`, session start and campaign reset, and the campaign record itself (title, setting, premise, current location, session number, resume text, next beat, sealed DM notes, world palette), seeded from the `START` constant on first run.
- **Play turns**: `playTurn` is the main DM route. Supporting routes resolve prompted rolls (`resolveRoll`, `sheetRoll`, `rollDice`), NPC conversation (`talkToNpc`), quick choices, and scene image generation.
- **Combat and the turn menu**: `startCombat`, `takeMenuAction`, `castSpell`, `useFeature`, `stepEnemyTurn`, reactions, and `endCombat`. The server holds the turn budget (action, bonus action, movement, reaction) and spends spell slots itself; the client only offers what the server says is legal.
- **Progression**: `awardXp`, `previewLevelUp`, `applyLevelUp`. XP lives in a ledger table; the character total is a view of the ledger sum, never a separate number that can drift.
- **World systems**: weather (`rollWeather`, `lockWeather`, `releaseWeatherLock`), the atlas and travel engine (map definitions, routes with honest durations, knowledge levels per place, the journey trail and pending journeys), the rumour ledger of world events, commitments, and item custody.
- **Characters and records**: character save and delete, screenshot upload and character build import, quests, items (the Pack), locations, NPCs, hit points, rests, resources, conditions, concentration and the coin purse.
- **Narration**: `requestNarration`, `saveNarrationAudio`, `failNarration`, `retryStaleNarration`, `setNarrationEnabled`. See the narration section below.
- **Rules and inspiration**: `getSrdReference`, `askRulesQuestion`, `searchMonsterInspiration`.
- **Memory**: `getMemoryStatus`, `runMemoryGate`, `promoteMemory`, `getMemoryInspector`, `explainNpcKnowledge`.

### How one DM turn flows

1. The player's text is classified by intent (transaction, movement, meeting, learning, combat, spell, quest, rest, conversation) and routed to the systems it touches.
2. The server assembles the DM context: campaign state, the continuity pack (present NPCs with disposition, last emotional state, status, location, and what they know, believe and witnessed; open commitments and the current objective; day, time and pending journeys as hard constraints; player character state, purse and custody), the weather engine's current weather, the SRD digest, and memory retrieval for the scene.
3. The model returns one structured answer: narration prose, scene state, at most one prompted check, and a world record of changes (people met, places, coin, items, quests, knowledge, public events, XP).
4. The world record is applied in the same turn (Pack, purse, quests, knowledge, XP ledger), then a reconciliation pass re-reads the prose against the applied state, so prose and state do not diverge.
5. The narration is saved to the Chronicle, split sentence by sentence into classified memory beats, and queued for voice narration in the background.

### Dice

Dice results are decided server side with a cryptographic random generator (`crypto.getRandomValues`, one draw per die, modulo the sides, with a `Math.random` fallback), and every roll is written to the dice log with its notation, purpose, character and outcome bands. Any animation in the client is presentation landing on the logged result, never the source of it.

### Weather

The weather engine owns the weather; narration may not invent it. Seasons run 90 days. Weather is generated against the season, re-rolls on a new day, on arrival, on a long rest and on slow drift, and can be held by a quest lock that auto releases when the scenario ends. The current weather drives the scene picture variant and the ambience loop.

### The atlas

Four plates (Central Belt, Highlands, Isles, and the second isle), each a locked painting. Every place has a map definition: coordinates on the world map and on its plate, a kind, a region, and a starting knowledge level (unknown, heard, known, visited). Knowledge only rises, and asking people about places raises it. Routes between places carry a mode (foot, road, track, ferry), honest hours and a wildness rating; travel takes that time, and a pending journey blocks arrival narration until the travel engine resolves it.

### Memory

`server/src/memory.ts` implements memory v2:

- The Chronicle is indexed into beats, one or a few sentences each, classified at write time by visibility: player character known, DM only, NPC scoped, or public. Classification is deterministic and rule based.
- Retrieval is a full text search spine (SQLite FTS5, including a trigram index) over those beats, scoped by visibility, so sealed material never enters a narrator prompt. The Memory Inspector shows player character known facts only.
- A knowledge layer tracks assertions, exposures and beliefs per NPC, seeded from the rumour ledger: who could know what, where, and since when, with a deny beating an allow.
- Answer time discipline (the Cora's Core additions): a type match rule for multi hop questions, a sequence sanity check against entry order, and a conflict rule where a later entry wins an unmarked conflict and the conflict is flagged. A supersession register records world fact changes, and a periodic skim checks beats for missing fields, missing visibility and broken pointers, logging its result even when clean.
- A probe gate (300 plus probes, zero leaks required) guards promotion and can be re-run from `runMemoryGate`. Embeddings, a reranker and hop expansion were tested during development and rejected on measured results; the FTS5 spine is the final configuration on purpose.
- Eligibility is derived at read time in `server/src/memory-policy.ts`, a pure module with no database or runtime imports, so the live readers and the synthetic tests use the same rules. A beat whose parent Chronicle entry is missing is quarantined, a beat whose parent is redacted is ineligible, and nothing is hardcoded by id or deleted. The SQL form of the rule sits inside the full text query, before rank and limit. Counts split stored, eligible, quarantined and redacted beats. Player character knowledge counts or answers only when it names a currently eligible beat. Ledger event assertions and unknown assertion types never supersede each other; only an explicitly single valued assertion can, and no current writer creates one. Memory status is a read and never starts maintenance.

### NPC Talk

Talk is not a scoped DM turn. The continuity pack is a DM audience function only, and `talkToNpc` never calls it. A Talk prompt may carry only the typed boundary in `npcDialogueContextLines`: name, observable day, time and present location, eligible public beats and beats scoped to that person, rumour ledger events checked as known to them, checked beliefs (theirs, with a non DM assertion and no deny exposure), the exact conversation (their own lines, and lines addressed to that exact person), and the current fenced player message. Description, disposition, status, role, commitments, quests, journey detail, campaign setting, party state and DM notes have no field to travel in. Optional context fails closed as one unit: any assembly error gives the empty context, never a partial context and never an unfiltered fallback to the recent Chronicle.

### Narration audio

Narration is server side and asynchronous. When a narration entry is saved, a background task records it with the locked voice identifier in `actions.ts` (the Bantering Oak voice), splitting entries over 1,000 characters at sentence boundaries and joining the parts into one MP3, which is stored as a blob against the entry. Text always lands first and play is never blocked. A pending entry older than three minutes is treated as failed so it can be retried. To use a different voice in your own import, change the voice identifier constant.

### Rules and monsters

`server/src/srd.ts` holds the SRD 5.2.1 index: chapters, a rules index with page numbers and plain summaries, the DM digest, class hit dice, and the XP tables. It does not hold the SRD text; you supply the document (see `docs/IMPORT.md`). `server/src/open5e.ts` holds the Open5e source list and the inspiration digest; monster search calls the live Open5e API and credits each source on the result.

## Data model highlights

The schema (see `server/src/schema.ts` and the migrations) centres on: `campaign_state` (one row, including weather, season, turn budget, pending journey and the atlas seeded flag), `characters` (with structured saves, skills and attacks parsed from sheet text), `story_entries` (the Chronicle, including scene snapshots and narration fields), `dice_rolls`, `quests`, `inventory_items` (with custody), `coin_purse` state on the play aids, `locations`, `npcs` (with status), `world_events` (the rumour ledger), `commitments`, `xp_ledger`, the memory tables (beats, the FTS indexes, assertions, exposures, beliefs, NPC locations, supersession register, contradiction flags), and `feature_usage` (backend only tap counts, no display in the Space).

## Importing into your own Muse

The short version: create a new Muse Space from this source, let the builder run the migrations, supply your own SRD, replace the example seed, and make your character. The full steps are in `docs/IMPORT.md`.
