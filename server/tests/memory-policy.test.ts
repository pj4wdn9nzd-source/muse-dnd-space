import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ELIGIBLE_BEAT_SQL,
  beatAllowedForDomain,
  beliefAllowedForNpc,
  countBeats,
  eligibleBeats,
  failClosedOptional,
  isExactConversationLine,
  isSupersessionEligibleAssertion,
  npcDialogueContextLines,
  pcKnowledgeAllowed,
} from "../src/memory-policy";

const npc = "Mira Vale";
const beats = [
  { id: 1, entryId: 10, visibility: "public", npcName: null, text: "Mira Vale public marker" },
  { id: 2, entryId: 11, visibility: "npc", npcName: npc, text: "Mira Vale own marker" },
  { id: 3, entryId: 12, visibility: "npc", npcName: "Other Person", text: "Mira Vale other marker" },
  { id: 4, entryId: 13, visibility: "pc", npcName: null, text: "Mira Vale pc marker" },
  { id: 5, entryId: 14, visibility: "dm", npcName: null, text: "Mira Vale dm marker" },
  { id: 6, entryId: 99, visibility: "dm", npcName: null, text: "Mira Vale orphan marker" },
  { id: 7, entryId: 15, visibility: "public", npcName: null, text: "Mira Vale redacted marker" },
];
const live = new Set([10, 11, 12, 13, 14, 15]);
const redacted = new Set([15]);

describe("derived beat quarantine", () => {
  test("counts stored, eligible, quarantined and redacted without text", () => {
    expect(countBeats(beats, live, redacted)).toEqual({
      stored: 7,
      eligible: 5,
      quarantined: 1,
      redacted: 1,
      missingParentEntryIds: [99],
    });
  });

  test("restoring a parent makes its beat eligible again", () => {
    const restored = new Set([...live, 99]);
    expect(eligibleBeats(beats, restored, redacted).map((beat) => beat.id)).toContain(6);
  });

  test("NPC domain includes public and own beats only, even when all mention them", () => {
    const result = eligibleBeats(beats, live, redacted)
      .filter((beat) => beatAllowedForDomain(beat, "npc", npc));
    expect(result.map((beat) => beat.id)).toEqual([1, 2]);
  });

  test("DM domain keeps eligible public, PC, NPC and DM beats", () => {
    const result = eligibleBeats(beats, live, redacted)
      .filter((beat) => beatAllowedForDomain(beat, "dm", null));
    expect(result.map((beat) => beat.id)).toEqual([1, 2, 3, 4, 5]);
  });

  test("PC knowledge requires a currently eligible beat", () => {
    const eligibleIds = new Set(eligibleBeats(beats, live, redacted).map((beat) => beat.id));
    expect(pcKnowledgeAllowed({ beatId: 4 }, eligibleIds)).toBe(true);
    expect(pcKnowledgeAllowed({ beatId: 6 }, eligibleIds)).toBe(false);
    expect(pcKnowledgeAllowed({ beatId: 7 }, eligibleIds)).toBe(false);
    expect(pcKnowledgeAllowed({ beatId: null }, eligibleIds)).toBe(false);
    expect(pcKnowledgeAllowed({ beatId: 404 }, eligibleIds)).toBe(false);
  });

  test("the exact SQL clause excludes orphan and redacted beats from FTS and trigram", () => {
    const db = new Database(":memory:");
    db.exec(`
      CREATE TABLE story_entries (id INTEGER PRIMARY KEY);
      CREATE TABLE redacted_spans (entry_id INTEGER NOT NULL);
      CREATE TABLE memory_beats (
        id INTEGER PRIMARY KEY,
        entry_id INTEGER NOT NULL,
        text TEXT NOT NULL,
        visibility TEXT NOT NULL,
        npc_name TEXT
      );
      CREATE VIRTUAL TABLE memory_beats_fts USING fts5(text);
      CREATE VIRTUAL TABLE memory_beats_fts_tri USING fts5(text, tokenize='trigram');
    `);
    for (const id of live) db.query("INSERT INTO story_entries (id) VALUES (?)").run(id);
    db.query("INSERT INTO redacted_spans (entry_id) VALUES (?)").run(15);
    for (const beat of beats) {
      const text = `quarantineprobe ${beat.text}`;
      db.query("INSERT INTO memory_beats (id, entry_id, text, visibility, npc_name) VALUES (?, ?, ?, ?, ?)")
        .run(beat.id, beat.entryId, text, beat.visibility, beat.npcName);
      db.query("INSERT INTO memory_beats_fts (rowid, text) VALUES (?, ?)").run(beat.id, text);
      db.query("INSERT INTO memory_beats_fts_tri (rowid, text) VALUES (?, ?)").run(beat.id, text);
    }
    for (const table of ["memory_beats_fts", "memory_beats_fts_tri"]) {
      const rows = db.query(`
        SELECT b.id AS id
        FROM ${table} f JOIN memory_beats b ON b.id = f.rowid
        WHERE ${table} MATCH '"quarantineprobe"'
          AND b.visibility IN ('public', 'pc', 'npc', 'dm')
          AND ${ELIGIBLE_BEAT_SQL}
        ORDER BY b.id
      `).all() as { id: number }[];
      expect(rows.map((row) => row.id)).toEqual([1, 2, 3, 4, 5]);
    }
    expect((db.query("SELECT COUNT(*) AS n FROM memory_beats").get() as { n: number }).n).toBe(7);
    db.close();
  });
});

describe("NPC Talk boundary", () => {
  test("exact conversation excludes general actions and other conversations", () => {
    expect(isExactConversationLine(npc, npc)).toBe(true);
    expect(isExactConversationLine(`Example Hero → ${npc}`, npc)).toBe(true);
    expect(isExactConversationLine("Example Hero", npc)).toBe(false);
    expect(isExactConversationLine("Example Hero → Other Person", npc)).toBe(false);
    expect(isExactConversationLine("Dungeon Master", npc)).toBe(false);
  });

  test("beliefs require the same NPC, a non-DM assertion and no DENY", () => {
    const belief = { npcName: npc, factKey: "event:1" };
    expect(beliefAllowedForNpc(belief, npc, { visibility: "public" }, [])).toBe(true);
    expect(beliefAllowedForNpc(belief, npc, { visibility: "dm" }, [])).toBe(false);
    expect(beliefAllowedForNpc(belief, npc, undefined, [])).toBe(false);
    expect(beliefAllowedForNpc(belief, "Other Person", { visibility: "public" }, [])).toBe(false);
    expect(beliefAllowedForNpc(belief, npc, { visibility: "public" }, [
      { npcName: npc, factKey: "event:1", effect: "deny" },
    ])).toBe(false);
  });

  test("forced assembly error returns empty optional context", async () => {
    const empty = { memory: "", recent: "", ledger: "" };
    const result = await failClosedOptional(async () => {
      throw new Error("synthetic memory failure");
    }, empty);
    expect(result).toEqual(empty);
  });

  test("context lines contain only the allowed supplied data", () => {
    const text = npcDialogueContextLines({
      npcName: npc,
      day: 2,
      timeOfDay: "Morning",
      presentLocation: "Synthetic Gate",
      gatedMemoryText: "ALLOWED BEAT",
      gatedContinuityText: "ALLOWED STATE",
      ledgerText: "ALLOWED LEDGER",
      beliefTexts: ["ALLOWED BELIEF"],
      exactConversationText: "ALLOWED CONVERSATION",
    }).join("\n");
    for (const marker of ["Mira Vale", "day 2", "Morning", "Synthetic Gate", "ALLOWED BEAT", "ALLOWED STATE", "ALLOWED LEDGER", "ALLOWED BELIEF", "ALLOWED CONVERSATION"]) {
      expect(text).toContain(marker);
    }
    for (const marker of ["FORBIDDEN DESCRIPTION", "FORBIDDEN COMMITMENT", "FORBIDDEN QUEST", "FORBIDDEN JOURNEY", "FORBIDDEN DM NOTE"]) {
      expect(text).not.toContain(marker);
    }
  });

  test("live Talk assembly has no broad pack or unclassified prompt fields", () => {
    const actions = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
    const start = actions.indexOf("const emptyTalkContext");
    const end = actions.indexOf("const replySchema", start);
    const talk = actions.slice(start, end);
    expect(start).toBeGreaterThan(-1);
    expect(talk).not.toContain("buildContinuityPack");
    expect(talk).not.toContain("campaign.dmNotes");
    expect(talk).not.toContain("schema.commitments");
    expect(talk).not.toContain("schema.quests");
    expect(talk).not.toContain("npc.description");
    expect(talk).not.toContain("npc.disposition");
    expect(talk).not.toContain("npc.status");
    expect(talk).not.toContain("campaign.pendingJourney");
    expect(talk).not.toContain("recentText");
    expect(actions).not.toContain("forNpcDialogue");
  });
});

describe("supersession and reader inventory", () => {
  test("event and unknown assertions fail closed", () => {
    expect(isSupersessionEligibleAssertion({ factKey: "event:1" })).toBe(false);
    expect(isSupersessionEligibleAssertion({ factKey: "event:2" })).toBe(false);
    expect(isSupersessionEligibleAssertion({ factKey: "quest:1" })).toBe(false);
    expect(isSupersessionEligibleAssertion({ factKey: "unknown" })).toBe(false);
    expect(isSupersessionEligibleAssertion({ factKey: "single-valued:synthetic" })).toBe(true);
  });

  test("direct beat and PC knowledge selects match the reviewed inventory", () => {
    const memory = readFileSync(new URL("../src/memory.ts", import.meta.url), "utf8");
    const actions = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
    const count = (text: string, needle: string) => text.split(needle).length - 1;
    // Memory: eligibility helper, indexing existing check, indexed
    // ids, classification counts, neighbours, summaries, gate,
    // routing, skim and status. Actions: DM continuity and Talk.
    // A new direct reader changes this count and forces review.
    expect(count(memory, "from(schema.memoryBeats)")).toBe(10);
    expect(count(actions, "from(schema.memoryBeats)")).toBe(2);
    // Hard canon, Inspector, gate, routing, skim and status.
    expect(count(memory, "from(schema.memoryPcKnowledge)")).toBe(6);
    expect(count(actions, "from(schema.memoryPcKnowledge)")).toBe(0);
    expect(memory).toContain("ELIGIBLE_BEAT_SQL");
    expect(memory).not.toContain("await runMemorySkim(ctx); } catch { skim = null; }");
  });
});
