-- Memory v2 promotion (approved by the user 7 Dec 2026, ported from
-- the tested d-d-memory-stage-0-test build in stage order).
-- Stage 1 isolation: three retrieval domains over ONE beat store with
-- visibility enforced inside every query; sealed truths live in
-- dm_truths, deliberately unindexed, with no join path to any
-- player/NPC retrieval. Redaction path: redacted_spans respected by
-- all retrieval; originals only in redaction_audit, never read back.
CREATE TABLE `memory_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dm_truths` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`truth_key` text NOT NULL,
	`content` text NOT NULL,
	`leak_terms` text NOT NULL,
	`is_canary` integer NOT NULL DEFAULT 0,
	`revealed` integer NOT NULL DEFAULT 0,
	`revealed_at` integer
);
--> statement-breakpoint
CREATE TABLE `redacted_spans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `redaction_audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` integer NOT NULL,
	`original_span` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Beat-level memory units split from Chronicle entries. Each beat
-- carries its OWN visibility (public | pc | npc | dm; unclassified
-- defaults to dm, fail closed), a single K = V + fact augmented key,
-- and participants / location / entry-order position as real columns.
-- The Chronicle has no campaign-day field per entry, so position is
-- the entry id order and is never presented as a day.
CREATE TABLE `memory_beats` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` integer NOT NULL,
	`beat_order` integer NOT NULL,
	`text` text NOT NULL,
	`fact` text NOT NULL,
	`augmented_key` text NOT NULL,
	`visibility` text NOT NULL DEFAULT 'dm',
	`npc_name` text,
	`participants` text NOT NULL DEFAULT '',
	`location` text NOT NULL DEFAULT '',
	`position` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE VIRTUAL TABLE `memory_beats_fts` USING fts5(`text`, `participants`, `location`, tokenize='unicode61');
--> statement-breakpoint
CREATE VIRTUAL TABLE `memory_beats_fts_tri` USING fts5(`text`, tokenize='trigram');
--> statement-breakpoint
CREATE TRIGGER `memory_beats_ai` AFTER INSERT ON `memory_beats` BEGIN
	INSERT INTO `memory_beats_fts`(rowid, `text`, `participants`, `location`) VALUES (new.`id`, new.`text`, new.`participants`, new.`location`);
	INSERT INTO `memory_beats_fts_tri`(rowid, `text`) VALUES (new.`id`, new.`text`);
END;
--> statement-breakpoint
CREATE TRIGGER `memory_beats_ad` AFTER DELETE ON `memory_beats` BEGIN
	DELETE FROM `memory_beats_fts` WHERE rowid = old.`id`;
	DELETE FROM `memory_beats_fts_tri` WHERE rowid = old.`id`;
END;
--> statement-breakpoint
CREATE TRIGGER `memory_beats_au` AFTER UPDATE ON `memory_beats` BEGIN
	UPDATE `memory_beats_fts` SET `text` = new.`text`, `participants` = new.`participants`, `location` = new.`location` WHERE rowid = old.`id`;
	UPDATE `memory_beats_fts_tri` SET `text` = new.`text` WHERE rowid = old.`id`;
END;
--> statement-breakpoint
-- What the player character actually knows. The ONLY store the
-- Memory Inspector may read. Five clocks kept distinct, all as
-- entry-order positions.
CREATE TABLE `memory_pc_knowledge` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fact` text NOT NULL,
	`source` text NOT NULL DEFAULT '',
	`beat_id` integer,
	`event_time` integer NOT NULL DEFAULT 0,
	`valid_time` integer NOT NULL DEFAULT 0,
	`transaction_time` integer NOT NULL DEFAULT 0,
	`acquisition_time` integer NOT NULL DEFAULT 0,
	`availability_time` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
-- Stage 2: summaries per visibility domain, each recording its source
-- beat ids and the MAXIMUM sensitivity of its sources.
CREATE TABLE `memory_summaries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`domain` text NOT NULL,
	`npc_name` text,
	`text` text NOT NULL,
	`source_beat_ids` text NOT NULL DEFAULT '[]',
	`sensitivity` text NOT NULL DEFAULT 'dm',
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Stage 2: quarantined write-back. Committed facts only; visibility,
-- position, location and witnesses are assigned in code from the
-- scene roster, never by the proposing call.
CREATE TABLE `memory_writeback_facts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`text` text NOT NULL,
	`position` integer NOT NULL DEFAULT 0,
	`location` text NOT NULL DEFAULT '',
	`witnesses` text NOT NULL DEFAULT '[]',
	`visibility` text NOT NULL DEFAULT 'dm',
	`npc_name` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Quarantine log: counts and reason classes ONLY. The quarantined
-- text or alias itself is never stored here and never returned.
CREATE TABLE `memory_writeback_quarantine` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`reason_class` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Stage 3: assertions (what is true, code side) kept separate from
-- NPC beliefs (what an NPC holds; may lag or be false). Five clocks
-- distinct on every row, all entry-order positions. Supersession is
-- deterministic and never deletes: the older row points at its
-- successor and stays.
CREATE TABLE `memory_assertions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fact_key` text NOT NULL,
	`statement` text NOT NULL,
	`visibility` text NOT NULL DEFAULT 'dm',
	`subject` text NOT NULL DEFAULT '',
	`predicate` text NOT NULL DEFAULT '',
	`value_text` text NOT NULL DEFAULT '',
	`superseded_by_id` integer,
	`event_time` integer NOT NULL DEFAULT 0,
	`valid_time` integer NOT NULL DEFAULT 0,
	`transaction_time` integer NOT NULL DEFAULT 0,
	`acquisition_time` integer NOT NULL DEFAULT 0,
	`availability_time` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `memory_beliefs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`npc_name` text NOT NULL,
	`fact_key` text NOT NULL,
	`belief` text NOT NULL,
	`is_true` integer NOT NULL DEFAULT 1,
	`event_time` integer NOT NULL DEFAULT 0,
	`valid_time` integer NOT NULL DEFAULT 0,
	`transaction_time` integer NOT NULL DEFAULT 0,
	`acquisition_time` integer NOT NULL DEFAULT 0,
	`availability_time` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
-- Explicit exposure is the ONLY primary grant of NPC knowledge
-- (witnessed | told | carried | revealed), plus DENY rows which beat
-- ALLOW. The spread rule is secondary and deterministic.
CREATE TABLE `memory_exposures` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`npc_name` text NOT NULL,
	`fact_key` text NOT NULL,
	`kind` text NOT NULL,
	`effect` text NOT NULL DEFAULT 'allow',
	`position` integer NOT NULL DEFAULT 0,
	`location` text NOT NULL DEFAULT '',
	`event_time` integer NOT NULL DEFAULT 0,
	`valid_time` integer NOT NULL DEFAULT 0,
	`transaction_time` integer NOT NULL DEFAULT 0,
	`acquisition_time` integer NOT NULL DEFAULT 0,
	`availability_time` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `memory_travel_matrix` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`from_location` text NOT NULL,
	`to_location` text NOT NULL,
	`days` integer NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE `memory_npc_locations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`npc_name` text NOT NULL,
	`location` text NOT NULL DEFAULT '',
	`position` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `memory_role_delays` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`role` text NOT NULL,
	`domain` text NOT NULL,
	`delay_days` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `memory_npc_isolation` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`npc_name` text NOT NULL,
	`isolated` integer NOT NULL DEFAULT 0,
	`reason_class` text NOT NULL DEFAULT ''
);
--> statement-breakpoint
-- Entity resolution: the public/PC entity list ONLY. Sealed
-- identities stay as separate entities linked only in dm_truths and
-- never appear here. Merges are reversible and audited.
CREATE TABLE `memory_entities` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`entity_type` text NOT NULL DEFAULT 'person',
	`visibility` text NOT NULL DEFAULT 'public',
	`aliases` text NOT NULL DEFAULT '[]'
);
--> statement-breakpoint
CREATE TABLE `memory_merge_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`left_entity_id` text NOT NULL,
	`right_entity_id` text NOT NULL,
	`merged_name` text NOT NULL,
	`similarity` real NOT NULL DEFAULT 0,
	`status` text NOT NULL DEFAULT 'active',
	`sealed_involved` integer NOT NULL DEFAULT 0,
	`created_at` integer NOT NULL,
	`undone_at` integer
);
--> statement-breakpoint
-- Stage 4 (as adopted on test evidence): contradiction flags are
-- asynchronous records only. Nothing in prompt assembly or narration
-- reads this table.
CREATE TABLE `memory_contradiction_flags` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`subject` text NOT NULL DEFAULT '',
	`predicate` text NOT NULL DEFAULT '',
	`assertion_ids` text NOT NULL DEFAULT '[]',
	`reason_class` text NOT NULL DEFAULT '',
	`source_kind` text NOT NULL DEFAULT '',
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Probe results store category + counts ONLY. Never probe text,
-- never any matched term.
CREATE TABLE `memory_probe_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text NOT NULL,
	`category` text NOT NULL,
	`probes_run` integer NOT NULL DEFAULT 0,
	`leaks_found` integer NOT NULL DEFAULT 0,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
-- Live eval questions adapted from the test build's real-corpus eval,
-- authored deterministically from this campaign's own Chronicle.
-- Evidence entry ids live code side only; responses expose counts
-- and scores, never question payloads.
CREATE TABLE `memory_eval_questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category` text NOT NULL,
	`question` text NOT NULL,
	`query_text` text NOT NULL,
	`path` text NOT NULL,
	`npc_name` text,
	`expected_terms` text NOT NULL DEFAULT '[]',
	`evidence_entry_ids` text NOT NULL DEFAULT '[]',
	`status` text NOT NULL DEFAULT 'scorable'
);
--> statement-breakpoint
CREATE TABLE `memory_eval_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text NOT NULL,
	`question_id` integer NOT NULL,
	`category` text NOT NULL,
	`passed` integer NOT NULL DEFAULT 0,
	`leak_count` integer NOT NULL DEFAULT 0,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `memory_latency` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`stage` text NOT NULL,
	`ms` real NOT NULL DEFAULT 0,
	`cold` integer NOT NULL DEFAULT 0,
	`created_at` integer NOT NULL
);
