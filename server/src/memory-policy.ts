// Pure memory eligibility and NPC dialogue policy.
//
// This module deliberately has no database or runtime imports. The
// live readers in memory.ts and actions.ts use these same rules, and
// the synthetic tests can exercise them without campaign data.
//
// Beat quarantine is derived, never stored and never hardcoded by id:
// a beat whose parent Chronicle entry is missing is quarantined. A
// beat whose parent exists but is redacted is also ineligible. Rows
// and FTS entries stay untouched, so restoring a parent makes its
// beats eligible again and reverting this code restores old reads.

export interface BeatPolicyRow {
  entryId: number;
  visibility: string;
  npcName: string | null;
}

export interface BeatCounts {
  stored: number;
  eligible: number;
  quarantined: number;
  redacted: number;
  missingParentEntryIds: number[];
}

// The SQL form of isEligibleBeat, for FTS queries that alias the beat
// store as b. Eligibility is checked inside the query, before rank
// and limit, so an ineligible beat cannot consume a result place.
export const ELIGIBLE_BEAT_SQL =
  "EXISTS (SELECT 1 FROM story_entries eligible_entry WHERE eligible_entry.id = b.entry_id) " +
  "AND NOT EXISTS (SELECT 1 FROM redacted_spans redacted_entry WHERE redacted_entry.entry_id = b.entry_id)";

export function isQuarantinedBeat(beat: BeatPolicyRow, liveEntryIds: ReadonlySet<number>): boolean {
  return !liveEntryIds.has(beat.entryId);
}

export function isEligibleBeat(
  beat: BeatPolicyRow,
  liveEntryIds: ReadonlySet<number>,
  redactedEntryIds: ReadonlySet<number>,
): boolean {
  return liveEntryIds.has(beat.entryId) && !redactedEntryIds.has(beat.entryId);
}

export function eligibleBeats<T extends BeatPolicyRow>(
  beats: readonly T[],
  liveEntryIds: ReadonlySet<number>,
  redactedEntryIds: ReadonlySet<number>,
): T[] {
  return beats.filter((beat) => isEligibleBeat(beat, liveEntryIds, redactedEntryIds));
}

export function countBeats(
  beats: readonly BeatPolicyRow[],
  liveEntryIds: ReadonlySet<number>,
  redactedEntryIds: ReadonlySet<number>,
): BeatCounts {
  let eligible = 0;
  let quarantined = 0;
  let redacted = 0;
  const missing = new Set<number>();
  for (const beat of beats) {
    if (!liveEntryIds.has(beat.entryId)) {
      quarantined++;
      missing.add(beat.entryId);
    } else if (redactedEntryIds.has(beat.entryId)) {
      redacted++;
    } else {
      eligible++;
    }
  }
  return {
    stored: beats.length,
    eligible,
    quarantined,
    redacted,
    missingParentEntryIds: [...missing].sort((a, b) => a - b),
  };
}

const DM_VISIBILITIES = new Set(["public", "pc", "npc", "dm"]);

// Domain membership after eligibility. Mention, speaker, participants
// and linked ids are not knowledge grants and play no part here.
export function beatAllowedForDomain(
  beat: BeatPolicyRow,
  domain: "public" | "npc" | "dm",
  npcName: string | null,
): boolean {
  if (domain === "public") return beat.visibility === "public";
  if (domain === "npc") {
    return beat.visibility === "public"
      || (beat.visibility === "npc" && npcName !== null && npcName !== "" && beat.npcName === npcName);
  }
  return DM_VISIBILITIES.has(beat.visibility);
}

// PC knowledge is beat-derived. Only a row naming a currently
// eligible beat may answer or be counted. Null, missing, quarantined
// and redacted beat references all fail closed.
export function pcKnowledgeAllowed(
  row: { beatId: number | null },
  eligibleBeatIds: ReadonlySet<number>,
): boolean {
  return row.beatId !== null && eligibleBeatIds.has(row.beatId);
}

// Exact Talk conversation lines only: the NPC's own lines, and lines
// addressed with the stored arrow form to that exact NPC. A player
// character's general actions and lines to anyone else stay out.
export function isExactConversationLine(speaker: string, npcName: string): boolean {
  return speaker === npcName || speaker.endsWith(` → ${npcName}`);
}

export interface BeliefPolicyRow {
  npcName: string;
  factKey: string;
}

export interface ExposurePolicyRow {
  npcName: string;
  factKey: string;
  effect: string;
}

// A belief may enter that NPC's Talk context only when it is theirs,
// its assertion exists and is not DM-only, and no DENY exposure for
// the same person and fact overrides it.
export function beliefAllowedForNpc(
  belief: BeliefPolicyRow,
  npcName: string,
  assertion: { visibility: string } | undefined,
  exposures: readonly ExposurePolicyRow[],
): boolean {
  if (belief.npcName !== npcName) return false;
  if (!assertion || assertion.visibility === "dm") return false;
  return !exposures.some(
    (exposure) => exposure.npcName === npcName
      && exposure.factKey === belief.factKey
      && exposure.effect === "deny",
  );
}

// Assertions have no stored type column. Ledger events use event:
// keys and are never single-valued. Everything else is unknown and
// fails closed unless a future writer explicitly uses the
// single-valued: discriminator. No current writer does, so this
// intentionally disables assertion supersession for current data.
export function isSupersessionEligibleAssertion(assertion: { factKey: string }): boolean {
  return assertion.factKey.startsWith("single-valued:");
}

// Optional prompt context fails closed as one unit. If any part of
// the gated assembly throws, the caller gets the empty context, not
// a partial context and not an unfiltered fallback.
export async function failClosedOptional<T>(load: () => Promise<T>, empty: T): Promise<T> {
  try {
    return await load();
  } catch {
    return empty;
  }
}

export interface NpcDialogueContext {
  npcName: string;
  day: number;
  timeOfDay: string;
  presentLocation: string;
  gatedMemoryText: string;
  gatedContinuityText: string;
  ledgerText: string;
  beliefTexts: readonly string[];
  exactConversationText: string;
}

// The complete campaign-data block for NPC Talk. The input type is
// the boundary: name, observable day, time and present location,
// gated public or own-NPC beats, ledger events known to them,
// checked beliefs and the exact conversation. There is no field for
// description, disposition, status, role, commitments, quests,
// journey detail, campaign setting, party state or DM notes.
export function npcDialogueContextLines(context: NpcDialogueContext): string[] {
  const lines = [
    `It is day ${context.day} of the campaign, ${context.timeOfDay || "time of day not yet established"}, at ${context.presentLocation || "where this face to face conversation happens"}.`,
    `You are playing exactly one person: ${context.npcName}.`,
  ];
  if (context.gatedMemoryText.trim()) {
    lines.push(`What you yourself remember from public word and beats scoped to you:\n${context.gatedMemoryText}`);
  }
  if (context.gatedContinuityText.trim()) {
    lines.push(`Your last established state in that same gated memory, newest first:\n${context.gatedContinuityText}`);
  }
  lines.push(
    context.ledgerText.trim()
      ? `What you know from the shared rumour ledger, checked for you before this conversation:\n${context.ledgerText}\nYou know these things as settled fact. Refer to them naturally when they bear on what is said, and never treat them as news to you.`
      : "The shared rumour ledger holds nothing that has reached you yet. You must not reference, hint at or act on campaign events that are not supplied here.",
  );
  if (context.beliefTexts.length > 0) {
    lines.push(`Your checked recorded beliefs:\n${context.beliefTexts.join("\n")}`);
  }
  if (context.exactConversationText.trim()) {
    lines.push(`This exact conversation so far:\n${context.exactConversationText}`);
  }
  return lines;
}
