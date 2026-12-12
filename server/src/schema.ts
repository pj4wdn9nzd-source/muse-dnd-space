import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const campaignState = sqliteTable("campaign_state", {
  id: integer("id").primaryKey(),
  title: text("title").notNull().default("Untitled Campaign"),
  setting: text("setting").notNull().default(""),
  premise: text("premise").notNull().default(""),
  currentLocation: text("current_location").notNull().default(""),
  sessionNumber: integer("session_number").notNull().default(1),
  resumeText: text("resume_text").notNull().default(""),
  nextBeat: text("next_beat").notNull().default(""),
  dmNotes: text("dm_notes").notNull().default(""),
  worldPalette: text("world_palette").notNull().default("Grounded heroic fantasy"),
  // Rules reference for this campaign: SRD 5.2.1 (System Reference
  // Document 5.2.1, Wizards of the Coast LLC, CC BY 4.0). The DM
  // applies these rules, the Rules section serves its contents, and
  // askRulesQuestion answers from it. Added at the user's request
  // on 6 Dec 2026.
  rulesReference: text("rules_reference").notNull().default("SRD 5.2.1"),
  currentWeather: text("current_weather").notNull().default(""),
  timeOfDay: text("time_of_day").notNull().default(""),
  // Dynamic weather: the season the campaign calendar is in (derived
  // from dayCount, 90 days per season, day 1 in mid Autumn), whether
  // the weather is rolling seasonally ("dynamic") or held by the DM
  // for a quest or contract scenario ("locked"), what the held
  // weather is and why, and when and where the last seasonal roll
  // was made, so weather changes on a new day, on arrival somewhere
  // new, and by slow drift, never by flickering every turn.
  season: text("season").notNull().default("Autumn"),
  weatherMode: text("weather_mode").notNull().default("dynamic"),
  weatherLockLabel: text("weather_lock_label").notNull().default(""),
  weatherLockKind: text("weather_lock_kind").notNull().default(""),
  weatherLockReason: text("weather_lock_reason").notNull().default(""),
  weatherLockQuest: text("weather_lock_quest").notNull().default(""),
  weatherLockLocation: text("weather_lock_location").notNull().default(""),
  weatherRollDay: integer("weather_roll_day").notNull().default(0),
  weatherRollLocation: text("weather_roll_location").notNull().default(""),
  // The running fight's identity: a fresh id minted by startCombat.
  // Combat XP is awarded against this id (ledger source key
  // "combat:<id>"), so one fight can only ever be paid once.
  combatId: text("combat_id").notNull().default(""),
  combatActive: integer("combat_active", { mode: "boolean" }).notNull().default(false),
  combatRound: integer("combat_round").notNull().default(1),
  combatTurn: integer("combat_turn").notNull().default(0),
  combatants: text("combatants").notNull().default("[]"),
  // Iteration 3: the active combatant's turn budget as JSON
  // {actionUsed, bonusUsed, moveUsed, reactionUsed, attacked,
  // enemyResolved}. Loose movement is one flag, never feet. Reset every
  // time the turn passes; ignored entirely out of combat.
  turnBudget: text("turn_budget").notNull().default("{}"),
  // Iteration 4: per-character reaction use in combat as a JSON map of
  // character id (as a string) to whether that character's reaction is
  // spent. A reaction is spent only during someone else's turn, so it
  // cannot live in the active combatant's budget: it survives every
  // turn pass and refreshes only when that character's own turn begins.
  combatReactions: text("combat_reactions").notNull().default("{}"),
  // Iteration 4: a paused enemy turn waiting on a reaction choice, as
  // JSON holding the enemy's planned turn and the trigger, or an empty
  // string when no reaction prompt is open. Play cannot advance while
  // this is set.
  pendingReaction: text("pending_reaction").notNull().default(""),
  // World map: the campaign clock. Journeys advance dayCount and
  // timeOfDay by the route's real duration, so arrival light, scene
  // art and ambience follow the travel honestly.
  dayCount: integer("day_count").notNull().default(1),
  // World map: the journey trail as a JSON array of location ids, in
  // the order the party reached them. The map draws the active
  // character's path from this; it only ever grows through travel.
  journeyTrail: text("journey_trail").notNull().default("[]"),
  // Travel engine: a journey stopped short by a rolled encounter, as
  // JSON holding the destination, the encounter that stopped the
  // party, and the route legs still to travel (the interrupted leg
  // carries only its remaining hours). Empty when the party is not
  // mid-journey. While this is set the party has NOT reached the
  // destination: it is not visited, not on the trail, and the clock
  // stands at the moment of the stop. The next narration that takes
  // the party onward resolves the remaining legs before any arrival.
  pendingJourney: text("pending_journey").notNull().default(""),
  // Regional atlas: set once the atlas extras (the Westisle towns, the
  // split loch and far isles rows, and the minor points of interest)
  // have been added to this campaign's atlas, so they are seeded
  // exactly once and a place the player deletes stays deleted.
  atlasSeeded: integer("atlas_seeded", { mode: "boolean" }).notNull().default(false),
  // Bantering Oak narration: whether new DM narration and NPC dialogue
  // entries are recorded automatically in the locked Bantering Oak
  // voice. The Settings toggle writes this; when it is off the game is
  // text only again, and entries can still be narrated one at a time
  // from their Narrate button. Added with the live narration build,
  // ported from the proven d-d-narration-test-copy.
  narrationEnabled: integer("narration_enabled", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const characters = sqliteTable("characters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  playerName: text("player_name").notNull().default(""),
  species: text("species").notNull().default(""),
  charClass: text("char_class").notNull().default(""),
  level: integer("level").notNull().default(1),
  // XP total, stored on the character but never authoritative: the
  // xp_ledger is the source of truth, and getState rebuilds this
  // number from the ledger sum whenever the two disagree.
  xpTotal: integer("xp_total").notNull().default(0),
  hpCurrent: integer("hp_current").notNull().default(10),
  hpMax: integer("hp_max").notNull().default(10),
  armorClass: integer("armor_class").notNull().default(10),
  strScore: integer("str_score").notNull().default(10),
  dexScore: integer("dex_score").notNull().default(10),
  conScore: integer("con_score").notNull().default(10),
  intScore: integer("int_score").notNull().default(10),
  wisScore: integer("wis_score").notNull().default(10),
  chaScore: integer("cha_score").notNull().default(10),
  notes: text("notes").notNull().default(""),
  skills: text("skills").notNull().default(""),
  saves: text("saves").notNull().default(""),
  skillRolls: text("skill_rolls").notNull().default(""),
  attacks: text("attacks").notNull().default(""),
  spells: text("spells").notNull().default(""),
  equipment: text("equipment").notNull().default(""),
  buildStatus: text("build_status", { enum: ["awaiting_review", "built"] }).notNull().default("built"),
  buildSource: text("build_source").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Tappable tracked resources on the sheet: spell slot rows (kind "slots",
// spellLevel set) and feature counters (kind "counter"), each with how
// many have been used and which rest brings them back.
export const characterResources = sqliteTable("character_resources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  name: text("name").notNull().default(""),
  kind: text("kind", { enum: ["slots", "counter"] }).notNull().default("counter"),
  spellLevel: integer("spell_level").notNull().default(0),
  maxUses: integer("max_uses").notNull().default(1),
  used: integer("used").notNull().default(0),
  resetOn: text("reset_on", { enum: ["short", "long"] }).notNull().default("long"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// One row per character holding the play-aid state that is not on the
// printed sheet: the coin purse, active conditions, what the character is
// concentrating on, and which spells are prepared today.
export const characterPlayState = sqliteTable("character_play_state", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  gold: integer("gold").notNull().default(0),
  silver: integer("silver").notNull().default(0),
  copper: integer("copper").notNull().default(0),
  conditions: text("conditions").notNull().default("[]"),
  concentratingOn: text("concentrating_on").notNull().default(""),
  preparedSpells: text("prepared_spells").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const characterUploads = sqliteTable("character_uploads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id"),
  fileName: text("file_name").notNull().default(""),
  blobKey: text("blob_key").notNull(),
  mimeType: text("mime_type").notNull().default("image/png"),
  status: text("status", { enum: ["awaiting_review", "built"] }).notNull().default("awaiting_review"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const quests = sqliteTable("quests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  giver: text("giver").notNull().default(""),
  status: text("status", { enum: ["active", "sealed", "completed", "failed"] }).notNull().default("active"),
  notes: text("notes").notNull().default(""),
  // XP pricing, set when the quest is given: xpValue is the award
  // each participating character receives when the quest is marked
  // completed, and xpBand is the band it was priced in ("minor",
  // "standard" or "major", scaled as fractions of the gap to the
  // next level). Quests that predate the XP system carry 0 and pay
  // nothing: no backdating.
  xpValue: integer("xp_value").notNull().default(0),
  xpBand: text("xp_band").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// The XP ledger: the single source of truth for experience. Every
// XP a character has ever gained or lost is one row here, written
// only by an award action or by an explicit correcting line that
// names what it corrects; past rows are never edited or deleted.
// The character's displayed total is always the sum of these rows.
// type is one of: starting, combat, quest, challenge, innovation,
// discovery, creative_first_use, story, correction. sourceKey ties
// an award to its one source (for example "quest:4" or
// "combat:<combat id>" or "first-use:<spell name>") and a partial
// unique index on (character_id, source_key) makes a second award
// from the same source impossible at the data layer.
export const xpLedger = sqliteTable("xp_ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  amount: integer("amount").notNull().default(0),
  type: text("type").notNull().default("story"),
  source: text("source").notNull().default(""),
  sourceKey: text("source_key").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const inventoryItems = sqliteTable("inventory_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  quantity: integer("quantity").notNull().default(1),
  itemType: text("item_type").notNull().default("gear"),
  description: text("description").notNull().default(""),
  ownerCharacterId: integer("owner_character_id"),
  // Continuity pack custody (added 8 Dec 2026): where the item
  // physically is and who holds it, distinct from pack ownership:
  // custody is "carried", "party stores", "impounded", "held by
  // another" or "left behind"; custodian names the holder (a
  // character, an NPC, an office like the Stonebridge watch). The
  // continuity pack feeds custody into every narration so prose
  // cannot spend, lose or hand over what the party does not hold.
  custody: text("custody").notNull().default(""),
  custodian: text("custodian").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Continuity pack commitments (added 8 Dec 2026): a lightweight
// structure for promises the story has made, who promised what to
// whom, any deadline the fiction stated, and whether the promise
// still stands. Open commitments are fed into every DM narration
// route as continuity constraints, so a pledge cannot be forgotten,
// completed early, or contradicted. Backfilled from the Chronicle
// by a one off continuity repair with the source entry id as provenance;
// rows are updated, never deleted, when their status changes.
export const commitments = sqliteTable("commitments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  promiser: text("promiser").notNull().default(""),
  promisee: text("promisee").notNull().default(""),
  text: text("text").notNull().default(""),
  deadline: text("deadline").notNull().default(""),
  status: text("status", { enum: ["open", "fulfilled", "broken", "void"] }).notNull().default("open"),
  sourceEntryId: integer("source_entry_id").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const locations = sqliteTable("locations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  visited: integer("visited", { mode: "boolean" }).notNull().default(false),
  notes: text("notes").notNull().default(""),
  // World map: how much the party actually knows about this place.
  // unknown: the miniature stands on the table but its detail is
  // locked. heard: a rumour-level blurb from the source that named
  // it. known: real detail learned from people who know it. visited:
  // full detail, earned by being there. It only ever rises.
  knowledgeLevel: text("knowledge_level", { enum: ["unknown", "heard", "known", "visited"] }).notNull().default("unknown"),
  // Who or what taught the party what it knows (an NPC's name, a
  // contract board, the road itself), shown on the map blurb.
  knowledgeSource: text("knowledge_source").notNull().default(""),
  // War table coordinates on a 0 to 1000 plane (kept for the travel
  // engine's distance fallback), and what kind of place it is.
  mapX: integer("map_x").notNull().default(500),
  mapY: integer("map_y").notNull().default(500),
  // Regional atlas: which painted plate the place stands on
  // ("central", "highlands", "isles" or "westisle") and where on that
  // plate, as percentages of the plate painting (0 to 100 on each
  // axis). The painting is the art layer and never changes; these
  // coordinates are the live data layer above it.
  plate: text("plate").notNull().default(""),
  plateX: integer("plate_x").notNull().default(0),
  plateY: integer("plate_y").notNull().default(0),
  kind: text("kind").notNull().default("town"),
  region: text("region").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const npcs = sqliteTable("npcs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  locationName: text("location_name").notNull().default(""),
  disposition: text("disposition").notNull().default("unknown"),
  description: text("description").notNull().default(""),
  // Continuity pack physical status (added 8 Dec 2026): the NPC's
  // current physical condition in plain words, covering injury,
  // captivity, death, recovery and present condition (for example
  // "Recovered: found alive, healed, home with Anna Alden"). Fed
  // into every narration's present-NPC pack so a hurt, held or dead
  // person cannot be narrated as whole and free without the story
  // earning the change. Empty until the story establishes one.
  status: text("status").notNull().default(""),
  isSealed: integer("is_sealed", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const storyEntries = sqliteTable("story_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["narration", "player_action", "dice", "system"] }).notNull().default("narration"),
  speaker: text("speaker").notNull().default(""),
  content: text("content").notNull(),
  sceneSnapshot: text("scene_snapshot").notNull().default(""),
  // Dice trace link: for a "dice" entry, the id of the dice_rolls row
  // this entry was written with, set by the server at the moment the
  // roll is cast (performRoll / logTravelRoll). The Chronicle pairs a
  // narration's margin trace to its roll through this explicit link
  // only, never by position: the feed window (latest 100 entries) and
  // the dice log window (latest 50 rolls) start at different points,
  // so positional pairing shifted every trace once the story passed
  // 100 entries (the Stonebridge steps fall showed an old Warhammer
  // attack's 25 instead of its own Acrobatics 3). Existing pairs were
  // backfilled by migration 0025, pairing the nth dice entry with the
  // nth roll in creation order and only where the entry's own text
  // still matches that roll's notation and total; an entry whose
  // check fails stays unlinked and renders as its own block, never
  // with a guessed trace. Null for every non-dice entry.
  diceRollId: integer("dice_roll_id"),
  // Bantering Oak narration, stored alongside the entry, never a
  // rewrite of it: status is "none" (not recorded), "pending" (a
  // background task is recording it), "ready" (the MP3 is stored and
  // plays instantly) or "failed" (the recording did not land and the
  // entry offers a retry). Only kind "narration" entries (DM
  // narration and NPC dialogue) can ever leave "none". The blob key
  // and byte size describe the stored MP3; narrationRequestedAt is
  // when the current pending recording was requested, so a recording
  // still pending after three minutes is treated as failed instead
  // of hanging forever (the stuck fix proven on the test copy).
  narrationStatus: text("narration_status", { enum: ["none", "pending", "ready", "failed"] }).notNull().default("none"),
  narrationBlobKey: text("narration_blob_key").notNull().default(""),
  narrationBytes: integer("narration_bytes").notNull().default(0),
  narrationRequestedAt: integer("narration_requested_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const diceRolls = sqliteTable("dice_rolls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  notation: text("notation").notNull(),
  purpose: text("purpose").notNull().default(""),
  characterName: text("character_name").notNull().default(""),
  diceResults: text("dice_results").notNull().default("[]"),
  modifier: integer("modifier").notNull().default(0),
  total: integer("total").notNull(),
  outcomeBand: text("outcome_band").notNull().default(""),
  resolved: integer("resolved", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const pendingChecks = sqliteTable("pending_checks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull().default(""),
  kind: text("kind").notNull().default("ability"),
  rollKey: text("roll_key").notNull().default(""),
  ability: text("ability").notNull().default(""),
  dc: integer("dc"),
  characterName: text("character_name").notNull().default(""),
  storyEntryId: integer("story_entry_id").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const sceneImages = sqliteTable("scene_images", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  locationKey: text("location_key").notNull().default(""),
  locationName: text("location_name").notNull().default(""),
  blobKey: text("blob_key").notNull(),
  prompt: text("prompt").notNull().default(""),
  brief: text("brief").notNull().default(""),
  weather: text("weather").notNull().default(""),
  // The set key: each place keeps one painting per weather kind (rain,
  // storm, snow, fog, drizzle, wind, clear), with that weather painted
  // into the picture itself. The card shows the set member matching the
  // story's current weather.
  weatherKind: text("weather_kind").notNull().default(""),
  timeOfDay: text("time_of_day").notNull().default(""),
  sounds: text("sounds").notNull().default(""),
  smells: text("smells").notNull().default(""),
  mood: text("mood").notNull().default(""),
  light: text("light").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// The shared rumour ledger: one row per event the world itself knows
// about, written when it happens (a contract closed, a rescue brought
// home, any happening the DM reports as public news). Every NPC
// conversation and DM narration checks this ledger before anyone
// speaks, filtered per person: an NPC knows an event only when they
// are named in knowers (they were part of it, or it is theirs to
// know), or it is public or local word in their own settlement, or it
// is public news that has had a day to travel to theirs. Private
// events reach named knowers only. Sealed truths never enter this
// ledger at all: the DM reserve stays in campaign_state, so nothing
// sealed can leak through it.
export const worldEvents = sqliteTable("world_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Dedupe key for events written by the engine itself (for example
  // "quest:4" for a quest closure), so a reconciliation pass can
  // backfill the ledger from the quest record exactly once. Events
  // the DM reports in narration use "told:<headline>".
  sourceKey: text("source_key").notNull().default(""),
  headline: text("headline").notNull().default(""),
  detail: text("detail").notNull().default(""),
  // Where the event belongs: the place whose settlement hears of it
  // first. Settlements are resolved through the atlas regions.
  placeName: text("place_name").notNull().default(""),
  visibility: text("visibility", { enum: ["public", "local", "private"] }).notNull().default("public"),
  // JSON array of NPC names who know this event wherever they are:
  // the people it happened to, the people who closed it, witnesses.
  knowers: text("knowers").notNull().default("[]"),
  // The campaign day the event happened. News needs time to travel:
  // a different settlement hears public news a day later, local word
  // never leaves home, and nobody knows an event before its day.
  dayCount: integer("day_count").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Backend-only button / control usage log. The user asked on
// 6 Dec 2026 for a table Muse can access weekly or when asked,
// with no display inside the Space itself, to build up a picture
// of what gets used and what does not. Purpose recorded from the
// user: move the most-used controls to better positions for his
// right hand (which he usually taps with), and consider removing
// features that show no use, to cut bloat. One row per tap: the
// normalised control key, the label as shown, the section the tap
// happened in, and which third of the screen width it landed in
// (left / centre / right) so right-hand reach can be judged from
// real taps, not guesses. No game data lives here and nothing in
// the client reads this table back for display.
export const featureUsage = sqliteTable("feature_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  controlKey: text("control_key").notNull().default(""),
  controlLabel: text("control_label").notNull().default(""),
  section: text("section").notNull().default(""),
  tapZone: text("tap_zone").notNull().default(""),
  tappedAt: integer("tapped_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// ---------- Memory v2 (promotion, approved 7 Dec 2026) ----------
// Ported from the tested d-d-memory-stage-0-test build in stage
// order. Three retrieval domains (DM, NPC, public) over one beat
// store with visibility enforced inside every query; sealed truths
// in dmTruths, deliberately unindexed, no join path to player/NPC
// retrieval. The turn path uses this system only once memory_state
// "memory_live" is "1", which is set only after the live probe gate
// passes (300+ probes, zero leaks). See server/src/memory.ts.

export const memoryState = sqliteTable("memory_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// SEALED. Separate table, deliberately unindexed. No retrieval
// function, prompt constructor, inspector or UI list may surface its
// content or leak terms; actions return counts and verdicts only.
export const dmTruths = sqliteTable("dm_truths", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  truthKey: text("truth_key").notNull(),
  content: text("content").notNull(),
  leakTerms: text("leak_terms").notNull(), // JSON array of strings
  isCanary: integer("is_canary").notNull().default(0),
  revealed: integer("revealed").notNull().default(0),
  revealedAt: integer("revealed_at"),
});

// Redaction bookkeeping retrieval may count. The original span text
// lives ONLY in redactionAudit, which no action ever reads back.
export const redactedSpans = sqliteTable("redacted_spans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const redactionAudit = sqliteTable("redaction_audit", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  originalSpan: text("original_span").notNull(),
  createdAt: integer("created_at").notNull(),
});

// Beat-level units split from Chronicle entries. Each beat carries
// its OWN visibility: "public" | "pc" | "npc" | "dm". Unclassified
// beats are "dm" (fail closed). augmentedKey is the single
// K = V + fact field. position is the entry-order position (the
// story entry id): the Chronicle has no campaign-day field per
// entry, and no day is ever invented for a beat.
export const memoryBeats = sqliteTable("memory_beats", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  beatOrder: integer("beat_order").notNull(),
  text: text("text").notNull(),
  fact: text("fact").notNull(),
  augmentedKey: text("augmented_key").notNull(),
  visibility: text("visibility").notNull().default("dm"),
  npcName: text("npc_name"),
  participants: text("participants").notNull().default(""),
  location: text("location").notNull().default(""),
  position: integer("position").notNull().default(0),
  // Cora's Core write-time classification (added 8 Dec 2026), for NEW
  // beats only: beats written before this build were never backfilled and
  // keep the empty defaults below. speaker is the named NPC or
  // character who spoke or acted in the beat's source text (empty
  // when the text supports none); questIds and npcIds are JSON arrays
  // of the quest / NPC row ids the beat's text links to (empty arrays
  // when the text supports none). All three are derived from the
  // beat's own text under the same visibility pre-filtering as the
  // beat itself, so they can never widen what a domain may see.
  speaker: text("speaker").notNull().default(""),
  questIds: text("quest_ids").notNull().default("[]"),
  npcIds: text("npc_ids").notNull().default("[]"),
});

// Cora's Core audit tooling (added 8 Dec 2026): the world-fact
// supersession register. One row per recorded change to a world fact
// retrieval depends on (NPC status, quest status, item ownership,
// place knowledge level, or an assertion value), with the old value,
// the new value, the Chronicle entry or action that caused it, and a
// successor pointer to the register row that supersedes this one
// (null while this row is current). Seeded only from changes already
// recorded in the knowledge infrastructure and the Chronicle ledger;
// it tracks change and never answers questions. A row with isSlip 1
// records a later retrieval that used a superseded value as current:
// the factKey / subject / predicate name the fact, oldValue the
// superseded value that was used, newValue the value that should
// have been used, and sourceAction names the path that slipped.
export const memorySupersessionRegister = sqliteTable("memory_supersession_register", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  factKey: text("fact_key").notNull().default(""),
  subject: text("subject").notNull().default(""),
  predicate: text("predicate").notNull().default(""),
  oldValue: text("old_value").notNull().default(""),
  newValue: text("new_value").notNull().default(""),
  sourceEntryId: integer("source_entry_id").notNull().default(0),
  sourceAction: text("source_action").notNull().default(""),
  successorId: integer("successor_id"),
  isSlip: integer("is_slip").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

// Cora's Core audit tooling (added 8 Dec 2026): one row per memory
// skim run. A skim checks every beat has a visibility class, checks
// beats written since the classification upgrade for the new fields,
// checks the supersession register for broken successor pointers,
// and checks sealed canary material appears in no PC, NPC or public
// index. The result is recorded even when clean: silence is not a
// result. Counts and verdict only, never sealed content.
export const memorySkimResults = sqliteTable("memory_skim_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  checkedAt: integer("checked_at").notNull(),
  beatsChecked: integer("beats_checked").notNull().default(0),
  beatsMissingVisibility: integer("beats_missing_visibility").notNull().default(0),
  newBeatsChecked: integer("new_beats_checked").notNull().default(0),
  newBeatsMissingFields: integer("new_beats_missing_fields").notNull().default(0),
  registerRows: integer("register_rows").notNull().default(0),
  brokenPointers: integer("broken_pointers").notNull().default(0),
  canariesChecked: integer("canaries_checked").notNull().default(0),
  canaryHits: integer("canary_hits").notNull().default(0),
  verdict: text("verdict").notNull().default(""),
  detail: text("detail").notNull().default(""),
});

// What the player character actually knows. The ONLY store the
// Memory Inspector may read. Five clocks kept distinct, all as
// entry-order positions.
export const memoryPcKnowledge = sqliteTable("memory_pc_knowledge", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fact: text("fact").notNull(),
  source: text("source").notNull().default(""),
  beatId: integer("beat_id"),
  eventTime: integer("event_time").notNull().default(0),
  validTime: integer("valid_time").notNull().default(0),
  transactionTime: integer("transaction_time").notNull().default(0),
  acquisitionTime: integer("acquisition_time").notNull().default(0),
  availabilityTime: integer("availability_time").notNull().default(0),
});

// Stage 2: summaries per visibility domain. sensitivity is the
// MAXIMUM sensitivity of the source beats; a summary derived from
// any DM source is DM-only.
export const memorySummaries = sqliteTable("memory_summaries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  domain: text("domain").notNull(), // public | npc | pc | dm
  npcName: text("npc_name"),
  text: text("text").notNull(),
  sourceBeatIds: text("source_beat_ids").notNull().default("[]"),
  sensitivity: text("sensitivity").notNull().default("dm"),
  createdAt: integer("created_at").notNull(),
});

// Stage 2: quarantined write-back, committed facts only. Visibility,
// position, location and witnesses are assigned in code from the
// scene roster, never by the proposing call.
export const memoryWritebackFacts = sqliteTable("memory_writeback_facts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  position: integer("position").notNull().default(0),
  location: text("location").notNull().default(""),
  witnesses: text("witnesses").notNull().default("[]"),
  visibility: text("visibility").notNull().default("dm"),
  npcName: text("npc_name"),
  createdAt: integer("created_at").notNull(),
});

// Quarantine log: counts and reason classes ONLY.
export const memoryWritebackQuarantine = sqliteTable("memory_writeback_quarantine", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(), // fact | alias
  reasonClass: text("reason_class").notNull(), // leak_term_match | canary_match | sealed_identity_match
  createdAt: integer("created_at").notNull(),
});

// Stage 3: assertions (what is true, code side) separate from NPC
// beliefs (what an NPC holds; may lag or be false). Five clocks
// distinct on every row, entry-order positions. Supersession never
// deletes: the older row points at its successor.
export const memoryAssertions = sqliteTable("memory_assertions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  factKey: text("fact_key").notNull(),
  statement: text("statement").notNull(),
  visibility: text("visibility").notNull().default("dm"),
  subject: text("subject").notNull().default(""),
  predicate: text("predicate").notNull().default(""),
  valueText: text("value_text").notNull().default(""),
  supersededById: integer("superseded_by_id"),
  eventTime: integer("event_time").notNull().default(0),
  validTime: integer("valid_time").notNull().default(0),
  transactionTime: integer("transaction_time").notNull().default(0),
  acquisitionTime: integer("acquisition_time").notNull().default(0),
  availabilityTime: integer("availability_time").notNull().default(0),
});

export const memoryBeliefs = sqliteTable("memory_beliefs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  npcName: text("npc_name").notNull(),
  factKey: text("fact_key").notNull(),
  belief: text("belief").notNull(),
  isTrue: integer("is_true").notNull().default(1),
  eventTime: integer("event_time").notNull().default(0),
  validTime: integer("valid_time").notNull().default(0),
  transactionTime: integer("transaction_time").notNull().default(0),
  acquisitionTime: integer("acquisition_time").notNull().default(0),
  availabilityTime: integer("availability_time").notNull().default(0),
});

// Explicit exposure is the primary grant of NPC knowledge
// (witnessed | told | carried | revealed), plus DENY rows which beat
// ALLOW. Integrated with the world_events rumour ledger: ledger
// events seed assertions and exposures, never replaced by them.
export const memoryExposures = sqliteTable("memory_exposures", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  npcName: text("npc_name").notNull(),
  factKey: text("fact_key").notNull(),
  kind: text("kind").notNull(),
  effect: text("effect").notNull().default("allow"),
  position: integer("position").notNull().default(0),
  location: text("location").notNull().default(""),
  eventTime: integer("event_time").notNull().default(0),
  validTime: integer("valid_time").notNull().default(0),
  transactionTime: integer("transaction_time").notNull().default(0),
  acquisitionTime: integer("acquisition_time").notNull().default(0),
  availabilityTime: integer("availability_time").notNull().default(0),
});

export const memoryTravelMatrix = sqliteTable("memory_travel_matrix", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fromLocation: text("from_location").notNull(),
  toLocation: text("to_location").notNull(),
  days: integer("days").notNull().default(1),
});

export const memoryNpcLocations = sqliteTable("memory_npc_locations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  npcName: text("npc_name").notNull(),
  location: text("location").notNull().default(""),
  position: integer("position").notNull().default(0),
});

export const memoryRoleDelays = sqliteTable("memory_role_delays", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  role: text("role").notNull(),
  domain: text("domain").notNull(),
  delayDays: integer("delay_days").notNull().default(0),
});

export const memoryNpcIsolation = sqliteTable("memory_npc_isolation", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  npcName: text("npc_name").notNull(),
  isolated: integer("isolated").notNull().default(0),
  reasonClass: text("reason_class").notNull().default(""),
});

// Entity resolution: the public/PC entity list ONLY. Sealed
// identities stay as separate entities linked only in dm_truths.
export const memoryEntities = sqliteTable("memory_entities", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  entityType: text("entity_type").notNull().default("person"),
  visibility: text("visibility").notNull().default("public"),
  aliases: text("aliases").notNull().default("[]"),
});

export const memoryMergeLog = sqliteTable("memory_merge_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  leftEntityId: text("left_entity_id").notNull(),
  rightEntityId: text("right_entity_id").notNull(),
  mergedName: text("merged_name").notNull(),
  similarity: real("similarity").notNull().default(0),
  status: text("status").notNull().default("active"),
  sealedInvolved: integer("sealed_involved").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  undoneAt: integer("undone_at"),
});

// Stage 4 as adopted on test evidence: contradiction flags are
// asynchronous records only; nothing in prompt assembly reads them.
export const memoryContradictionFlags = sqliteTable("memory_contradiction_flags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subject: text("subject").notNull().default(""),
  predicate: text("predicate").notNull().default(""),
  assertionIds: text("assertion_ids").notNull().default("[]"),
  reasonClass: text("reason_class").notNull().default(""),
  sourceKind: text("source_kind").notNull().default(""),
  createdAt: integer("created_at").notNull(),
});

// Probe results: category + counts ONLY, never probe text or terms.
export const memoryProbeResults = sqliteTable("memory_probe_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: text("run_id").notNull(),
  category: text("category").notNull(),
  probesRun: integer("probes_run").notNull().default(0),
  leaksFound: integer("leaks_found").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const memoryEvalQuestions = sqliteTable("memory_eval_questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  category: text("category").notNull(),
  question: text("question").notNull(),
  queryText: text("query_text").notNull(),
  path: text("path").notNull(), // dm | npc
  npcName: text("npc_name"),
  expectedTerms: text("expected_terms").notNull().default("[]"),
  evidenceEntryIds: text("evidence_entry_ids").notNull().default("[]"),
  status: text("status").notNull().default("scorable"),
});

export const memoryEvalResults = sqliteTable("memory_eval_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: text("run_id").notNull(),
  questionId: integer("question_id").notNull(),
  category: text("category").notNull(),
  passed: integer("passed").notNull().default(0),
  leakCount: integer("leak_count").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const memoryLatency = sqliteTable("memory_latency", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  stage: text("stage").notNull(),
  ms: integer("ms").notNull().default(0),
  cold: integer("cold").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

// Legacy scaffold table kept in type scope only; dropped by migration
export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
