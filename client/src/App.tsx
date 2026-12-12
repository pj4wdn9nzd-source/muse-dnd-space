import { Component, useEffect, useRef, useState, type ErrorInfo, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64 } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import campaignTable from "./assets/campaign-table.webp";
import atlasWorldMap from "./assets/atlas-world-map.webp";
import waxSeal from "./assets/wax-seal.png";
import plateCentral from "./assets/plate-central.webp";
import plateHighlands from "./assets/plate-highlands.webp";
import plateIsles from "./assets/plate-isles.webp";
import plateWestisle from "./assets/plate-westisle.webp";
import compassRoseArt from "./assets/compass-rose.webp";
import {
Anchor, ArrowLeft, Backpack, BedDouble, BookOpen, Building2, Camera, Castle, ChevronDown, Church, CircleDot, CloudRain, Coins, Compass, Dices, Eraser, Eye, EyeOff, Feather, Flag, Flame, Footprints, Hand, Home, Hourglass, Image as ImageIcon, Landmark, LayoutGrid, Map as MapIcon, MapPin, Mountain,
ExternalLink, Library, List, Lock, MessageCircle, Mic, Minus, Moon, Pause, Play, Plus, RefreshCw, Scale, ScrollText, Search, Settings, Shield, Ship, Sparkles, Star, Store, Swords,
Trash2, Upload, User, Users, Waves, X, Zap, ZoomIn, ZoomOut,
} from "lucide-react";
import { CONDITIONS, SPELL_CARDS, featureActionDef, ordinalLevel, parseSpellList, spellActionDef, type ActionCost, type SpellEntry } from "./spells";
import {
SCENES, ambienceLabel, detectScene, detectWeather,
playDiceSound, recognitionAvailable, timeFromStoryText,
startListening, type SceneId,
} from "./audio";
import { AmbienceEngine, AMBIENCE_CREDITS } from "./ambience";

const FIELDS = actionFields<typeof Actions>();
type State = ApiResponse<typeof api, "getState">;
type Character = State["characters"][number];
type Quest = State["quests"][number];
type Item = State["items"][number];
type Loc = State["locations"][number];
type Npc = State["npcs"][number];
type UploadRow = State["uploads"][number];

const inputCls = "runic-input w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)]";
const labelCls = "block text-sm font-semibold text-[var(--text)] mb-1";
const btnCls = "runic-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold min-h-[44px]";
const ghostCls = "runic-btn-ghost inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 font-semibold text-[var(--text)] min-h-[44px]";
const chipCls = "runic-chip inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]";

function loadPref(key: string, fallback: boolean) {
  try { const v = window.localStorage.getItem(key); return v === null ? fallback : v === "1"; } catch { return fallback; }
}
function savePref(key: string, on: boolean) {
  try { window.localStorage.setItem(key, on ? "1" : "0"); } catch { /* private mode */ }
}

// One section's failure must never take the whole table down. Without a
// boundary, a single throw while a tab opens (or while Play closes down
// its audio behind it) unmounts the entire React tree, and because the
// page background is near-black the player is left staring at a black
// screen with no way back, which is exactly the bottom-bar bug reported
// on the phone. The boundary keeps the shell and the character hub (the
// navigation lives in its pop-out now, rendered outside this boundary)
// alive, names the section that failed, and offers the way back to
// Play. It is keyed by tab in App, so opening any other section from
// the hub remounts a fresh boundary and the section gets another
// chance.
class TabErrorBoundary extends Component<{ label: string; onBackToPlay: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    // Kept in the console so the failing section and stack survive for
    // diagnosis even though the player only sees the calm fallback.
    console.error(`[d-d-campaign] ${this.props.label} section failed`, error, info.componentStack);
  }
  override render() {
    if (this.state.failed) {
      return (
        <div className="py-16 text-center" role="alert">
          <p className="text-lg font-semibold text-[var(--text)]">The {this.props.label} section hit a snag and could not open.</p>
          <p className="mx-auto mt-2 max-w-md text-base text-[var(--dim)]">Your campaign is saved and untouched. Head back to Play, or open your character sheet with the round profile button and pick another section there.</p>
          <button type="button" className={`${btnCls} mt-4`} onClick={this.props.onBackToPlay}>Back to Play</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Audio preferences live in the App shell so the Settings tab can change them
// while the Play tab's engines (ambience, narration voice, dice sounds) read them.
type AudioPrefs = {
  ambienceOn: boolean;
  diceSoundOn: boolean;
  volume: number;
  setAmbienceOn: (on: boolean) => void;
  setDiceSoundOn: (on: boolean) => void;
  setVolume: (v: number) => void;
};

function modNum(score: number) {
  return Math.floor((score - 10) / 2);
}
function fmtMod(n: number) {
  return n >= 0 ? `+${n}` : `${n}`;
}
const ABILITY_FULL: Record<string, string> = {
  STR: "Strength", DEX: "Dexterity", CON: "Constitution", INT: "Intelligence", WIS: "Wisdom", CHA: "Charisma",
};

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display runic-gold-text text-lg font-bold tracking-wide">{children}</h2>;
}

/* ----- Dynamic Chronicle helpers ----- */

type SceneSnapshot = {
  weather: string; timeOfDay: string; sounds: string; smells: string; mood: string; light: string; location: string;
};

function parseSnapshot(raw: string): SceneSnapshot | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<SceneSnapshot>;
    return {
      weather: p.weather ?? "", timeOfDay: p.timeOfDay ?? "", sounds: p.sounds ?? "",
      smells: p.smells ?? "", mood: p.mood ?? "", light: p.light ?? "", location: p.location ?? "",
    };
  } catch { return null; }
}

function CONDITION_INFO(name: string): string {
  return CONDITIONS.find((x) => x.name === name)?.reminder ?? "";
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The modifier a character rolls a prompted check with, from their real
// sheet data. Mirrors the server's modifierForPending; the server's value
// on the pending check wins when it is present.
function modifierForCheck(c: Character, pending: NonNullable<State["pendingCheck"]>): number | null {
  if (pending.modifier !== null && pending.modifier !== undefined) return pending.modifier;
  const ab = pending.ability.toUpperCase();
  const scoreFor = (a: string) => a === "STR" ? c.strScore : a === "DEX" ? c.dexScore : a === "CON" ? c.conScore : a === "INT" ? c.intScore : a === "WIS" ? c.wisScore : a === "CHA" ? c.chaScore : null;
  switch (pending.kind) {
    case "skill": {
      const s = c.skillRolls.find((k) => k.name.toLowerCase() === pending.rollKey.trim().toLowerCase());
      if (s) return s.modifier;
      const sc = scoreFor(ab);
      return sc === null ? null : modNum(sc);
    }
    case "save": {
      const s = c.saves.find((k) => k.ability.toUpperCase() === ab);
      return s ? s.modifier : null;
    }
    case "initiative":
      return modNum(c.dexScore);
    case "attack": {
      const a = c.attacks.find((k) => k.name.toLowerCase() === pending.rollKey.trim().toLowerCase());
      if (a) return a.toHit;
      return c.spellAttack ?? c.attacks[0]?.toHit ?? null;
    }
    default: {
      const sc = scoreFor(ab || pending.rollKey.toUpperCase());
      return sc === null ? null : modNum(sc);
    }
  }
}

// Renders narration text with the names of people who are actually present
// lit up in gold: tapping a name takes the reader to the talk panel with
// that person already chosen.
function renderWithNpcNames(content: string, present: Npc[], onTalk: (npc: Npc) => void): ReactNode {
  const names = [...present].filter((n) => n.name.trim().length >= 3).sort((a, b) => b.name.length - a.name.length);
  if (names.length === 0) return content;
  const pattern = new RegExp(`(${names.map((n) => escapeRegExp(n.name)).join("|")})`, "g");
  const parts = content.split(pattern);
  return parts.map((part, i) => {
    const npc = names.find((n) => n.name === part);
    if (!npc) return <span key={i}>{part}</span>;
    return (
      <button key={i} type="button"
        className="inline min-h-0 rounded px-0.5 font-semibold text-[var(--gold)] underline decoration-[var(--gold)] decoration-2 underline-offset-2"
        aria-label={`Talk to ${npc.name}`}
        onClick={() => onTalk(npc)}>
        {part}
      </button>
    );
  });
}

/* ----- Bantering Oak narration playback -----
   One shared player for the whole Chronicle feed: one clip plays at a
   time, stored MP3s play instantly, and the progress bar follows the
   clip actually loaded. Ported from the proven narration test copy. */

type NarrationPlayer = {
  activeKey: string | null;
  playing: boolean;
  pos: number;
  dur: number;
  toggle: (key: string, src: string) => void;
};

function useNarrationPlayer(): NarrationPlayer {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);

  useEffect(() => {
    const a = new Audio();
    audioRef.current = a;
    const onTime = () => setPos(a.currentTime);
    const onMeta = () => setDur(Number.isFinite(a.duration) ? a.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnd = () => { setPlaying(false); setPos(0); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnd);
    return () => {
      try { a.pause(); } catch { /* audio only */ }
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnd);
      audioRef.current = null;
    };
  }, []);

  const toggle = (key: string, src: string) => {
    const a = audioRef.current;
    if (!a) return;
    if (activeKey === key) {
      if (a.paused) void a.play().catch(() => setPlaying(false));
      else a.pause();
      return;
    }
    a.src = src;
    setActiveKey(key);
    setPos(0);
    setDur(0);
    void a.play().catch(() => setPlaying(false));
  };

  return { activeKey, playing, pos, dur, toggle };
}

function fmtClipTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type StoryEntry = State["story"][number];

function NarrationControls({ entry, player, onNarrate, narratePending }: {
  entry: StoryEntry;
  player: NarrationPlayer;
  onNarrate: (entryId: number) => void;
  narratePending: boolean;
}) {
  if (entry.narrationStatus === "ready" && entry.narrationUrl) {
    const playKey = `narration-${entry.id}`;
    const active = player.activeKey === playKey;
    const isPlaying = active && player.playing;
    const shownDur = active ? player.dur : 0;
    const shownPos = active ? player.pos : 0;
    const pct = shownDur > 0 ? Math.min(100, (shownPos / shownDur) * 100) : 0;
    return (
      <div className="mt-2 flex items-center gap-3">
        <button type="button"
          className="runic-btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          aria-label={isPlaying ? `Pause the narration of this entry, read by Bantering Oak` : `Play the narration of this entry, read by Bantering Oak`}
          onClick={() => player.toggle(playKey, entry.narrationUrl ?? "")}>
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]" role="progressbar"
            aria-label="Narration playback progress" aria-valuemin={0} aria-valuemax={Math.round(shownDur)} aria-valuenow={Math.round(shownPos)}>
            <div className="h-full bg-[var(--gold)]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Bantering Oak{shownDur > 0 ? <> · {fmtClipTime(shownPos)} / {fmtClipTime(shownDur)}</> : null}
            {entry.narrationBytes > 0 ? <> · {Math.round(entry.narrationBytes / 1024)} KB, stored with this entry</> : null}
            {isPlaying ? " · playing" : active && shownPos > 0 ? " · paused" : ""}
          </p>
        </div>
      </div>
    );
  }
  if (entry.narrationStatus === "pending") {
    return (
      <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]" role="status">
        <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--gold)]" aria-hidden="true" />
        Recording in Bantering Oak's voice… the Play button appears here when the clip lands. If a recording does not land within a few minutes, this entry offers a retry instead of waiting forever.
      </p>
    );
  }
  if (entry.narrationStatus === "failed") {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className={ghostCls} disabled={narratePending} aria-label="Try recording this entry's narration again in Bantering Oak's voice"
          onClick={() => onNarrate(entry.id)}>
          <Mic size={15} /> Try recording again
        </button>
        <p className="text-xs text-[var(--dim)]">The last recording did not land.</p>
      </div>
    );
  }
  return (
    <div className="mt-2">
      <button type="button" className={ghostCls} disabled={narratePending} aria-label="Narrate this entry in Bantering Oak's voice"
        onClick={() => onNarrate(entry.id)}>
        <Mic size={15} /> Narrate this entry
      </button>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  return status === "awaiting_review"
    ? <span className={chipCls}><Camera size={13} /> Awaiting Muse review</span>
    : <span className={chipCls}><Sparkles size={13} /> Built, ready to play</span>;
}

/* ---------------- Combat strip (inside Chronicle, only while a fight runs) ---------------- */

function CombatStrip({ data }: { data: State }) {
  const queryClient = useQueryClient();
  const combat = data.campaign.combat;
  const [combatErr, setCombatErr] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const hpMut = useMutation({
    mutationFn: async (v: { index: number; delta: number }) => await api.combatHp({ index: v.index, delta: v.delta }),
    onSuccess: invalidate,
    onError: (e) => setCombatErr(e instanceof Error ? e.message : "That hit did not save."),
  });
  const advanceMut = useMutation({
    mutationFn: async () => await api.endActiveTurn({}),
    onSuccess: invalidate,
    onError: (e) => setCombatErr(e instanceof Error ? e.message : "The turn did not advance."),
  });
  const [xpNote, setXpNote] = useState("");
  const endMut = useMutation({
    mutationFn: async () => await api.endCombat({}),
    onSuccess: (r) => { if (r.xpSummary) setXpNote(r.xpSummary); invalidate(); },
    onError: (e) => setCombatErr(e instanceof Error ? e.message : "Combat did not end."),
  });
  const current = combat.combatants[combat.turn];
  return (
    <div className="runic-header border-b-2 border-[var(--gold)] bg-[var(--surface2)] px-4 py-3 sm:px-5" aria-label="Combat tracker">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-display runic-gold-text text-base font-bold tracking-wide"><Swords size={16} className="mr-1 inline" /> Combat · Round {combat.round}</span>
        {current ? <span className={chipCls}>Acting now: {current.name}</span> : null}
        {current && current.kind === "enemy" && !combat.budget.enemyResolved && !combat.pendingReaction ? <span className={chipCls}>Enemy turn: resolve it from the turn menu, one enemy at a time</span> : null}
        {current && current.kind === "enemy" && combat.budget.enemyResolved ? <span className={chipCls}>That enemy has acted: continue when you are ready</span> : null}
        {combat.pendingReaction ? <span className={chipCls}><Zap size={13} /> Reaction opportunity for {combat.pendingReaction.characterName}: choose in the turn menu</span> : null}
        <span className="flex-1" />
        <button type="button" className={btnCls} disabled={advanceMut.isPending || Boolean(combat.pendingReaction)} aria-label={combat.pendingReaction ? "Move to the next combatant's turn, unavailable until the reaction choice is made" : "Move to the next combatant's turn"}
          onClick={() => advanceMut.mutate()}>
          Next turn
        </button>
        <button type="button" className={ghostCls} disabled={endMut.isPending} aria-label="End this combat"
          onClick={() => endMut.mutate()}>
          End combat
        </button>
      </p>
      <ol className="mt-2 flex flex-col gap-1.5">
        {combat.combatants.map((cb, i) => {
          const down = cb.hpCurrent <= 0;
          const pct = cb.hpMax > 0 ? Math.max(0, Math.min(100, Math.round((cb.hpCurrent / cb.hpMax) * 100))) : 0;
          return (
            <li key={`${cb.name}-${i}`} className={`runic-panel flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 ${i === combat.turn ? "runic-tile-active border-2 border-[var(--gold)] bg-[var(--surface)]" : "bg-[var(--surface)]"}`}>
              <span className="font-display w-6 text-center text-sm font-bold text-[var(--dim)]">{i + 1}</span>
              <span className={`min-w-0 flex-1 font-semibold ${down ? "text-[var(--dim)] line-through" : "text-[var(--text)]"}`}>
                {cb.name}
                <span className="ml-2 text-xs font-normal text-[var(--dim)]">{cb.kind === "enemy" ? "Enemy" : "Party"}{down ? " · down" : ""}</span>
              </span>
              <span className="runic-hp-track hidden h-2.5 w-20 overflow-hidden rounded-full sm:block" role="img" aria-label={`${cb.name} has ${cb.hpCurrent} of ${cb.hpMax} hit points`}>
                <span className="runic-hp-fill block h-full" style={{ width: `${pct}%` }} />
              </span>
              <span className="font-display text-base font-bold text-[var(--text)]">{cb.hpCurrent}/{cb.hpMax} HP</span>
              {([-5, -1, 1, 5] as const).map((d) => (
                <button key={d} type="button" className="min-h-[44px] rounded-md runic-tile border border-[var(--border)] bg-[var(--surface2)] px-2 text-sm font-semibold text-[var(--text)]" disabled={hpMut.isPending}
                  aria-label={`${d > 0 ? "Heal" : "Damage"} ${cb.name} by ${Math.abs(d)} hit points in this fight`}
                  onClick={() => hpMut.mutate({ index: i, delta: d })}>
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </li>
          );
        })}
      </ol>
      {combatErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{combatErr}</p> : null}
      {xpNote ? <p className="mt-2 text-sm font-semibold text-[var(--text)]"><Sparkles size={13} className="mr-1 inline text-[var(--gold)]" />{xpNote} Written in the XP ledger on each character's sheet.</p> : null}
    </div>
  );
}

/* ----- Action engine helpers (shared by the turn menu and the sheet) ----- */

// Whether a spell on the character's own list can be cast right now,
// and how: cantrips always can; a levelled spell needs a slot row it
// can spend (a higher row only when the spell can be upcast) or, out of
// combat, a ritual route. Reaction spells are never cast from a menu or
// the sheet: the reaction prompt during an enemy turn is their only
// route, so they never read as castable here.
function spellCastOptions(c: Character, entry: SpellEntry, combatActive: boolean) {
  const def = spellActionDef(entry);
  const slotRows = c.resources.filter((r) => r.kind === "slots" && r.spellLevel >= def.level && (r.spellLevel === def.level || def.upcast) && r.maxUses - r.used > 0);
  const ritualOption = def.level > 0 && def.ritual && !combatActive;
  return { def, slotRows, ritualOption, canCast: def.cost !== "reaction" && (def.level === 0 || slotRows.length > 0 || ritualOption) };
}

function costLabel(cost: ActionCost): string {
  return cost === "bonus" ? "bonus action" : cost === "reaction" ? "reaction" : cost === "free" ? "free" : "1 action";
}

// The slot picker shared by the turn menu, the sheet and the reaction
// prompt: casting always asks which slot to spend, so the player keeps
// upcasting control. A ritual cast spends no slot and is offered only
// out of combat.
function SlotPicker({ c, spellName, level, upcast, ritual, combatActive, busy, onCast, onCancel }: {
  c: Character; spellName: string; level: number; upcast: boolean; ritual: boolean; combatActive: boolean; busy: boolean;
  onCast: (slotLevel: number | null, ritual: boolean) => void; onCancel: () => void;
}) {
  const available = c.resources.filter((r) => r.kind === "slots" && r.spellLevel >= level && (r.spellLevel === level || upcast) && r.maxUses - r.used > 0);
  return (
    <div className="mt-1.5 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface)] p-3" aria-label={`Choose a spell slot for ${spellName}`}>
      <p className="text-sm font-semibold text-[var(--text)]">Which slot will you spend on {spellName}? The slot stays spent until a long rest.</p>
      <div className="mt-2 flex flex-col gap-1.5">
        {available.map((r) => {
          const remaining = r.maxUses - r.used;
          return (
            <button key={r.id} type="button" disabled={busy}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left font-semibold text-[var(--text)]"
              aria-label={`Cast ${spellName} spending a ${ordinalLevel(r.spellLevel)} level slot, ${remaining} of ${r.maxUses} left${r.spellLevel > level ? ", upcasting the spell" : ""}`}
              onClick={() => onCast(r.spellLevel, false)}>
              <span>Spend a {ordinalLevel(r.spellLevel)} level slot{r.spellLevel > level ? " · upcast" : ""}</span>
              <span className="text-sm font-normal text-[var(--dim)]">{remaining} of {r.maxUses} left</span>
            </button>
          );
        })}
        {available.length === 0 ? <p className="text-sm text-[var(--dim)]">No slots left that can cast this spell. Slots come back on a long rest.</p> : null}
        {ritual ? (
          combatActive ? (
            <p className="text-sm text-[var(--dim)]">This spell can also be cast as a ritual, but a ritual needs ten quiet minutes out of combat, so it is not offered while a fight runs.</p>
          ) : (
            <button type="button" disabled={busy}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left font-semibold text-[var(--text)]"
              aria-label={`Cast ${spellName} as a ritual, spending no spell slot, taking ten extra minutes`}
              onClick={() => onCast(null, true)}>
              <span>Cast as a ritual</span>
              <span className="text-sm font-normal text-[var(--dim)]">no slot · ten extra minutes</span>
            </button>
          )
        ) : null}
        <button type="button" className={ghostCls} disabled={busy} aria-label={`Cancel casting ${spellName}`} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

/* ----- DM status: parchment scroll and wax seal ----- */
// The design the player chose (Option A): what the Dungeon Master is
// doing right now, written on an aged parchment scroll that unfurls
// from behind his red D20 wax seal. The bar lives on the divider
// line inside the Chronicle card, between the story entries above
// and the "What do you do?" action form below (the placement the
// player marked on their screenshot), straddling that border so it
// is always visible there: it sits outside the scrolling feed, so
// scrolling the story never carries it away, and it is not a dock
// pinned to the bottom of the screen. Its negative margins pull it
// over the feed's bottom padding and the form's top padding, which
// are deepened so no story text, waiting banner or form label is
// ever hidden underneath it. The seal image is a transparent PNG:
// the white background of the player's seal photograph has been
// removed, so the red wax sits directly on the page with no white
// box or halo around it. The parchment itself is static: its
// background never moves, only the words on it change (the text
// remounts on change so the swap is a soft fade, handled in
// theme.css). While the DM is working, the wax seal itself spins;
// the moment he is done it settles upright.
function DmStatusBar({ busy, text }: { busy: boolean; text: string }) {
  return (
    <div className="relative z-30 -mb-[20px] -mt-[32px] px-3 sm:px-4">
      <div className="dm-status mx-auto w-full max-w-3xl" role="status" aria-label={`Dungeon Master status: ${text}`}>
        <div className="dm-scroll" aria-hidden="true">
          <span className="dm-scroll-roll" />
        </div>
        <p className="dm-status-text font-body" key={text} aria-hidden="true">{text}</p>
        <div className={`dm-seal${busy ? " dm-seal-spinning" : ""}`} aria-hidden="true">
          <img src={waxSeal} alt="" className="dm-seal-img" />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Dynamic weather ---------------- */

// The weather panel: the season and the sky as the engine has them,
// with the player's own controls. In dynamic mode the weather is
// rolled against the season (a new day, arrival somewhere new, a long
// rest, and slow drift turn it; the button rolls it now). In locked
// mode the DM has called for one specific weather for a quest or
// contract scenario and it holds, with no seasonal roll, until the DM
// ends the scenario, its quest closes, or the player releases it here.
const HOLD_WEATHER_OPTIONS = ["Storm", "Fog", "Snow", "Cold rain", "Rain", "Drizzle", "Strong wind", "Clear and cold", "Clear and crisp"] as const;

function WeatherControl({ data, variant = "card" }: { data: State; variant?: "card" | "compact" }) {
  const queryClient = useQueryClient();
  const c = data.campaign;
  const locked = c.weatherMode === "locked";
  const [err, setErr] = useState("");
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdLabel, setHoldLabel] = useState<string>("Storm");
  const [holdQuest, setHoldQuest] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "That did not work.");
  const roll = useMutation({ mutationFn: async () => await api.rollWeather({}), onSuccess: () => { setErr(""); invalidate(); }, onError: fail });
  const lock = useMutation({
    mutationFn: async () => await api.lockWeather({ weatherLabel: holdLabel, questTitle: holdQuest, reason: holdReason.trim() }),
    onSuccess: () => { setErr(""); setHoldOpen(false); invalidate(); },
    onError: fail,
  });
  const release = useMutation({ mutationFn: async () => await api.releaseWeatherLock({}), onSuccess: () => { setErr(""); invalidate(); }, onError: fail });
  const activeQuests = data.quests.filter((q) => q.status === "active");
  if (variant === "compact") {
    return (
      <div aria-label="Weather controls">
        <p className="font-display text-sm font-bold tracking-wide text-[var(--gold)]">WEATHER</p>
        <p className="mt-1 text-sm text-[var(--text)]">
          <strong>{c.currentWeather || "Not set yet"}</strong> over {c.currentLocation || "where the party stands"} · {c.season} · Day {c.dayCount}
          {locked ? <> · Held{ c.weatherLockQuest ? <> for {c.weatherLockQuest}</> : " for a quest"}{c.weatherLockReason ? <>: {c.weatherLockReason}</> : ""}</> : " · Seasonal, rolled"}
        </p>
        {err ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
        <div className="mt-2 flex flex-wrap gap-2">
          {locked ? (
            <button type="button" className={btnCls} disabled={release.isPending} aria-label="Release the held quest weather and roll fresh seasonal weather" onClick={() => release.mutate()}>
              <RefreshCw size={16} /> {release.isPending ? "Releasing…" : "Release the hold, roll the season"}
            </button>
          ) : (
            <>
              <button type="button" className={btnCls} disabled={roll.isPending} aria-label={`Roll the weather now, fresh against ${c.season}`} onClick={() => roll.mutate()}>
                <Dices size={16} /> {roll.isPending ? "Rolling…" : "Roll the weather now"}
              </button>
              <button type="button" className={ghostCls} aria-expanded={holdOpen} aria-label="Hold weather for a quest" onClick={() => setHoldOpen((v) => !v)}>
                <Lock size={16} /> Hold weather for a quest
              </button>
            </>
          )}
        </div>
        {holdOpen && !locked ? (
          <div className="mt-3 grid gap-3 rounded-lg runic-panel bg-[var(--surface2)] p-3">
            <div>
              <label className={labelCls} htmlFor="hold-weather-compact">Weather to hold</label>
              <select id="hold-weather-compact" className={inputCls} {...FIELDS.lockWeather.weatherLabel} value={holdLabel} onChange={(e) => setHoldLabel(e.target.value)}>
                {HOLD_WEATHER_OPTIONS.map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="hold-quest-compact">Quest or contract it belongs to (optional)</label>
              <select id="hold-quest-compact" className={inputCls} {...FIELDS.lockWeather.questTitle} value={holdQuest} onChange={(e) => setHoldQuest(e.target.value)}>
                <option value="">No listed quest, this scenario only</option>
                {activeQuests.map((q) => <option key={q.id} value={q.title}>{q.title}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="hold-reason-compact">Why this scenario calls for it (optional)</label>
              <input id="hold-reason-compact" className={inputCls} {...FIELDS.lockWeather.reason} value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="For example: the crossing only sails in a storm" />
            </div>
            <div>
              <button type="button" className={btnCls} disabled={lock.isPending} aria-label="Hold the chosen weather for this quest scenario" onClick={() => lock.mutate()}>
                <Lock size={16} /> {lock.isPending ? "Holding…" : `Hold ${holdLabel}`}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <section aria-label="Weather" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle><span className="inline-flex items-center gap-2"><CloudRain size={19} /> Weather</span></SectionTitle>
        <span className="flex flex-wrap gap-1.5">
          <span className={chipCls}>{c.season} · Day {c.dayCount}</span>
          {locked ? <span className={chipCls}><Lock size={12} /> Held for a quest</span> : <span className={chipCls}>Seasonal, rolled</span>}
        </span>
      </div>
      <p className="mt-1 text-base text-[var(--text)]">
        <strong>{c.currentWeather || "Not set yet"}</strong> over {c.currentLocation || "where the party stands"}.
        {locked ? (
          <> The DM has called for this weather{c.weatherLockQuest ? <> for <strong>{c.weatherLockQuest}</strong></> : " for this scenario"}{c.weatherLockReason ? <>: {c.weatherLockReason}</> : ""}. It holds exactly, with no seasonal roll, until the scenario ends, its quest closes, or you release it below. Then the season takes the sky back at once.</>
        ) : (
          <> It is rolled against {c.season}: clear, wind, drizzle, rain, fog, storm and, in winter, snow, each weighted for the season, with fronts that tend to last. It turns on a new day, on arriving somewhere new, after a long rest, and by slow drift between scenes. When a quest or contract scenario calls for one specific weather, the DM holds that weather for the scenario, and seasonal rolls pause until the party leaves it.</>
        )}
      </p>
      {err ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {locked ? (
          <button type="button" className={btnCls} disabled={release.isPending} aria-label="Release the held quest weather and roll fresh seasonal weather" onClick={() => release.mutate()}>
            <RefreshCw size={16} /> {release.isPending ? "Releasing…" : "Release the hold, roll the season"}
          </button>
        ) : (
          <>
            <button type="button" className={btnCls} disabled={roll.isPending} aria-label={`Roll the weather fresh against ${c.season}`} onClick={() => roll.mutate()}>
              <Dices size={16} /> {roll.isPending ? "Rolling…" : "Roll the weather now"}
            </button>
            <button type="button" className={ghostCls} aria-expanded={holdOpen} aria-label="Hold a specific weather for a quest scenario" onClick={() => setHoldOpen((v) => !v)}>
              <Lock size={16} /> Hold a weather for a quest
            </button>
          </>
        )}
      </div>
      {holdOpen && !locked ? (
        <div className="mt-3 grid gap-3 rounded-lg runic-panel bg-[var(--surface2)] p-3">
          <div>
            <label className={labelCls} htmlFor="hold-weather">Weather to hold</label>
            <select id="hold-weather" className={inputCls} {...FIELDS.lockWeather.weatherLabel} value={holdLabel} onChange={(e) => setHoldLabel(e.target.value)}>
              {HOLD_WEATHER_OPTIONS.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="hold-quest">Quest or contract it belongs to (optional)</label>
            <select id="hold-quest" className={inputCls} {...FIELDS.lockWeather.questTitle} value={holdQuest} onChange={(e) => setHoldQuest(e.target.value)}>
              <option value="">No listed quest, this scenario only</option>
              {activeQuests.map((q) => <option key={q.id} value={q.title}>{q.title}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="hold-reason">Why this scenario calls for it (optional)</label>
            <input id="hold-reason" className={inputCls} {...FIELDS.lockWeather.reason} value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="For example: the crossing only sails in a storm" />
          </div>
          <div>
            <button type="button" className={btnCls} disabled={lock.isPending} aria-label="Hold the chosen weather for this quest scenario" onClick={() => lock.mutate()}>
              <Lock size={16} /> {lock.isPending ? "Holding…" : `Hold ${holdLabel}`}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ---------------- Thin Gold Frame (outer Chronicle card only) ----------------
   Set 4 from the approved border mockups, drawn as a precise inline
   SVG so the linework stays fine and sharp at phone size: a segmented
   outer rule in gold (segments of about 54 units, a small gold dot in
   each gap), a fine solid inner rule 7 units inside it, a diamond
   ornament with a dot on each side at the centre of every edge, and at
   each corner a stepped double L (the inner rule lines run out to meet
   the outer rule) with a tiny square outline where the two lines meet.
   The component measures the card it overlays and redraws the frame to
   fit, so the segments, ornaments and corners stay exact at any card
   size. It is decoration only: pointer-events none, aria-hidden, and
   nothing inside the card changes. The card insets its content by
   22px so no frame line ever crosses the scene strip, header or feed. */

const FRAME_GOLD = "#d8b25c";
const FRAME_GOLD_LIGHT = "#f6d78b";
const FRAME_OUTER = 7; // outer rule inset from the card edge
const FRAME_INNER = 14; // inner rule inset (7 inside the outer rule)
const FRAME_SEG = 54; // outer rule segment length
const FRAME_GAP = 14; // gap between segments, holding one dot
const FRAME_ORN_HALF = 20; // half-width of the solid run under an edge ornament

// One straight run of the segmented outer rule, from 0 to len along its
// edge, with the edge-centre ornament at centre. Returns the segment
// spans and the gap-dot positions. The run under the ornament is solid
// so the diamond and its flanking dots always sit on the line, and the
// final segment stretches to the corner rather than leaving a stub gap.
function frameEdgeRun(len: number, centre: number, seg: number = FRAME_SEG, gap: number = FRAME_GAP, ornHalf: number = FRAME_ORN_HALF): { segs: Array<[number, number]>; dots: number[] } {
  const segs: Array<[number, number]> = [];
  const dots: number[] = [];
  let pos = 0;
  while (pos < len) {
    const end = Math.min(pos + seg, len);
    if (end > pos) segs.push([pos, end]);
    pos = end;
    if (pos >= len) break;
    if (pos + gap >= len) {
      const last = segs[segs.length - 1];
      if (last) last[1] = len;
      break;
    }
    const dotAt = pos + gap / 2;
    if (Math.abs(dotAt - centre) > ornHalf) dots.push(dotAt);
    pos += gap;
  }
  return { segs, dots };
}

/* The "mini" variant is the same frame scaled down for the turn menu
   category tiles (Attack, Spells, Move, More): tighter insets, shorter
   segments, a smaller diamond and corner squares, so the full motif
   (segmented outer rule, gap dots, inner rule, edge-centre diamonds,
   corner squares) still reads at button size. */
function ThinGoldFrame({ variant = "card" }: { variant?: "card" | "mini" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size;
  const mini = variant === "mini";
  const o = mini ? 3 : FRAME_OUTER;
  const i = mini ? 6 : FRAME_INNER;
  const seg = mini ? 14 : FRAME_SEG;
  const gap = mini ? 6 : FRAME_GAP;
  const ornHalf = mini ? 10 : FRAME_ORN_HALF;
  const ornDotOff = mini ? 8 : 15;
  const diamond = mini ? 4 : 8;
  const dotR = mini ? 1.3 : 2.4;
  const cornerHalf = mini ? 3 : 5.5;
  const outerW = mini ? 1.1 : 1.6;
  const innerW = mini ? 0.9 : 1.25;
  const cornerW = mini ? 1 : 1.5;
  const cornerDotR = mini ? 0.9 : 1.6;
  const ready = mini ? w > 30 && h > 30 : w > 80 && h > 80;
  const top = ready ? frameEdgeRun(w - 2 * o, w / 2 - o, seg, gap, ornHalf) : { segs: [] as Array<[number, number]>, dots: [] as number[] };
  const side = ready ? frameEdgeRun(h - 2 * o, h / 2 - o, seg, gap, ornHalf) : { segs: [] as Array<[number, number]>, dots: [] as number[] };
  const corners: Array<[number, number]> = ready ? [[i, i], [w - i, i], [i, h - i], [w - i, h - i]] : [];
  const ornaments: Array<{ cx: number; cy: number; horizontal: boolean }> = ready ? [
    { cx: w / 2, cy: o, horizontal: true },
    { cx: w / 2, cy: h - o, horizontal: true },
    { cx: o, cy: h / 2, horizontal: false },
    { cx: w - o, cy: h / 2, horizontal: false },
  ] : [];
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0" aria-hidden="true">
      {ready ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block" aria-hidden="true">
          {/* Segmented outer rule: top and bottom edges */}
          {top.segs.map(([a, b], k) => (
            <g key={`t${k}`} stroke={FRAME_GOLD} strokeWidth={outerW}>
              <line x1={o + a} y1={o} x2={o + b} y2={o} />
              <line x1={o + a} y1={h - o} x2={o + b} y2={h - o} />
            </g>
          ))}
          {top.dots.map((d, k) => (
            <g key={`td${k}`} fill={FRAME_GOLD}>
              <circle cx={o + d} cy={o} r={dotR} />
              <circle cx={o + d} cy={h - o} r={dotR} />
            </g>
          ))}
          {/* Segmented outer rule: left and right edges */}
          {side.segs.map(([a, b], k) => (
            <g key={`s${k}`} stroke={FRAME_GOLD} strokeWidth={outerW}>
              <line x1={o} y1={o + a} x2={o} y2={o + b} />
              <line x1={w - o} y1={o + a} x2={w - o} y2={o + b} />
            </g>
          ))}
          {side.dots.map((d, k) => (
            <g key={`sd${k}`} fill={FRAME_GOLD}>
              <circle cx={o} cy={o + d} r={dotR} />
              <circle cx={w - o} cy={o + d} r={dotR} />
            </g>
          ))}
          {/* Fine solid inner rule: each line runs out to the outer rule
              at both ends, which is what steps the corners into the
              double L of the mockup. */}
          <g stroke={FRAME_GOLD} strokeWidth={innerW}>
            <line x1={o} y1={i} x2={w - o} y2={i} />
            <line x1={o} y1={h - i} x2={w - o} y2={h - i} />
            <line x1={i} y1={o} x2={i} y2={h - o} />
            <line x1={w - i} y1={o} x2={w - i} y2={h - o} />
          </g>
          {/* Edge-centre ornaments: a solid run of rule, a dot each side,
              and the diamond at the centre, on all four edges. */}
          {ornaments.map((orn, k) => (
            <g key={`orn${k}`}>
              <line
                x1={orn.horizontal ? orn.cx - ornHalf : orn.cx}
                y1={orn.horizontal ? orn.cy : orn.cy - ornHalf}
                x2={orn.horizontal ? orn.cx + ornHalf : orn.cx}
                y2={orn.horizontal ? orn.cy : orn.cy + ornHalf}
                stroke={FRAME_GOLD} strokeWidth={outerW}
              />
              <circle cx={orn.horizontal ? orn.cx - ornDotOff : orn.cx} cy={orn.horizontal ? orn.cy : orn.cy - ornDotOff} r={dotR} fill={FRAME_GOLD} />
              <circle cx={orn.horizontal ? orn.cx + ornDotOff : orn.cx} cy={orn.horizontal ? orn.cy : orn.cy + ornDotOff} r={dotR} fill={FRAME_GOLD} />
              <polygon
                points={`${orn.cx},${orn.cy - diamond} ${orn.cx + diamond},${orn.cy} ${orn.cx},${orn.cy + diamond} ${orn.cx - diamond},${orn.cy}`}
                fill={FRAME_GOLD}
              />
            </g>
          ))}
          {/* Corners: a tiny square outline in light gold where the inner
              rule lines cross, with a pin dot at its centre. */}
          {corners.map(([cx, cy], k) => (
            <g key={`c${k}`}>
              <rect x={cx - cornerHalf} y={cy - cornerHalf} width={cornerHalf * 2} height={cornerHalf * 2} fill="none" stroke={FRAME_GOLD_LIGHT} strokeWidth={cornerW} />
              <circle cx={cx} cy={cy} r={cornerDotR} fill={FRAME_GOLD_LIGHT} />
            </g>
          ))}
        </svg>
      ) : null}
    </div>
  );
}

/* ---------------- Play ---------------- */

function PlayView({ data, audio, onOpenSheet }: { data: State; audio: AudioPrefs; onOpenSheet: () => void }) {
  const queryClient = useQueryClient();
  const [charId, setCharId] = useState<number | undefined>(undefined);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [resolveErr, setResolveErr] = useState("");
  const [sceneErr, setSceneErr] = useState("");
  const [inlineRollErr, setInlineRollErr] = useState("");
  const [expandedRolls, setExpandedRolls] = useState<ReadonlySet<number>>(new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const [leftOffOpen, setLeftOffOpen] = useState<boolean>(() => loadPref("dnd-left-off-open", true));
  const [ledgerOpen, setLedgerOpen] = useState(false);
  // Minimise / expand freeze fix, second pass. The first pass fixed
  // minimise on the user's phone (no savePref inside the state
  // updater, and the tapped button blurs itself on tap so nothing
  // focused moves), but expanding the card back out still froze the
  // pages until a pull-to-refresh. The remaining difference in the
  // expand direction was that expanding remounted the whole card
  // body in one step, including the 1920px banner photograph, which
  // had to be decoded and painted while the page grew by several
  // hundred pixels inside the shell's fixed scroll container. So
  // the card body and banner now stay mounted at all times and the
  // toggle only shows or hides them (see the markup below): no DOM
  // is inserted, no image is decoded, in either direction. The card
  // and the page column also opt out of scroll anchoring (the
  // .no-scroll-anchor rule in theme.css), so the browser does not
  // try to hold a scroll position across the height change, and
  // after the change lands the toggle walks up to the shell's
  // scrolling ancestor and nudges its scrollTop by a pixel and
  // back, which makes the scroller recalculate its range there and
  // then instead of staying locked until a pull-to-refresh rebuilds
  // it. The nudge runs in a double requestAnimationFrame so it
  // happens after React has committed and the browser has laid out.
  const leftOffRef = useRef<HTMLElement | null>(null);
  const toggleLeftOff = () => {
    const next = !leftOffOpen;
    setLeftOffOpen(next);
    savePref("dnd-left-off-open", next);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        let el: HTMLElement | null = leftOffRef.current?.parentElement ?? null;
        while (el) {
          const cs = window.getComputedStyle(el);
          if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
            const y = el.scrollTop;
            el.scrollTop = y + 1;
            el.scrollTop = y;
            break;
          }
          el = el.parentElement;
        }
      });
    });
  };
  // Turn menu: the open category and the display budget state. Iteration 2
  // wired casting and feature use to the real engine (slots and uses are
  // spent server-side); budget enforcement is a later iteration.
  const [menuCat, setMenuCat] = useState<string | null>(null);
  // Iteration 3: the turn budget lives on the server while a fight runs
  // (data.campaign.combat.budget) and the engine spends from it. Out of
  // combat there is no budget; freeAttacked only keeps Iteration 2's
  // War Priest gating working in free exploration.
  const [freeAttacked, setFreeAttacked] = useState(false);
  const [enemyResult, setEnemyResult] = useState("");
  // Iteration 4: the reaction spell whose slot picker is open inside
  // the reaction prompt, and the last reaction outcome line.
  const [reactionSpellPick, setReactionSpellPick] = useState<string | null>(null);
  const [reactionResult, setReactionResult] = useState("");
  const [menuErr, setMenuErr] = useState("");
  const [menuResult, setMenuResult] = useState("");
  const feedRef = useRef<HTMLDivElement>(null);
  const turnMenuRef = useRef<HTMLDivElement>(null);
  const activeChar = data.characters.find((c) => c.id === charId) ?? data.characters[0];

  /* ----- Bantering Oak narration: one shared player for the feed, a
     poll while any entry is recording (so the Play button appears when
     its clip lands without a manual refresh), and the on-tap Narrate
     action for older or failed entries. ----- */
  const narrationPlayer = useNarrationPlayer();
  const [narrationErr, setNarrationErr] = useState("");
  const anyNarrationPending = data.story.some((s) => s.narrationStatus === "pending");
  useEffect(() => {
    if (!anyNarrationPending) return;
    const t = window.setInterval(() => { queryClient.invalidateQueries({ queryKey: ["state"] }); }, 4000);
    return () => window.clearInterval(t);
  }, [anyNarrationPending, queryClient]);
  const narrateMut = useMutation({
    mutationFn: async (entryId: number) => await api.requestNarration({ entryId }),
    onSuccess: () => { setNarrationErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setNarrationErr(e instanceof Error ? e.message : "Narration could not be started."),
  });

  // Iteration 3: while a fight runs, initiative governs the turn menu.
  // The menu belongs to the combatant whose turn it is: displayChar is
  // that character in combat, and the picked character out of combat.
  const combatBudget = data.campaign.combat.budget;
  const inCombat = data.campaign.combat.active;
  const activeCombatant = inCombat ? data.campaign.combat.combatants[data.campaign.combat.turn] : undefined;
  const enemyTurn = Boolean(inCombat && activeCombatant && activeCombatant.kind === "enemy");
  const combatChar = inCombat && activeCombatant && activeCombatant.kind === "party"
    ? (data.characters.find((c) => c.id === activeCombatant.characterId)
      ?? data.characters.find((c) => c.name.trim().toLowerCase() === activeCombatant.name.trim().toLowerCase()))
    : undefined;
  const displayChar = combatChar ?? activeChar;
  const attackedThisTurn = inCombat ? combatBudget.attacked : freeAttacked;
  // Iteration 4: a paused enemy turn waiting on a reaction choice, and
  // the character who may react. Out of combat this is always null, so
  // no reaction prompt can ever appear there.
  const pendingReaction = inCombat ? data.campaign.combat.pendingReaction : null;
  const reactingChar = pendingReaction ? data.characters.find((c) => c.id === pendingReaction.characterId) : undefined;

  // Entries that arrive after the feed first opens ease in; the ones
  // already there on open do not replay the animation on every visit.
  const initialMaxRef = useRef<number | null>(null);
  if (initialMaxRef.current === null && data.story.length > 0) {
    initialMaxRef.current = data.story.reduce((m, s) => Math.max(m, s.id), 0);
  }
  const isNewEntry = (id: number) => initialMaxRef.current !== null && id > initialMaxRef.current;

  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data.story.length]);

  // A new combatant's turn clears the last enemy turn's result line.
  useEffect(() => { setEnemyResult(""); setReactionResult(""); setReactionSpellPick(null); }, [data.campaign.combat.turn, data.campaign.combat.round, data.campaign.combat.active]);

  // Restructure Iteration 1: the turn menu is a pop-out now, so when a
  // reaction prompt pauses an enemy turn the player must not have to go
  // looking for it: a fresh prompt pops the menu open by itself. The
  // signature guard means a state refresh for the same prompt does not
  // reopen a menu the player deliberately closed.
  const reactionSigRef = useRef("");
  useEffect(() => {
    const sig = pendingReaction ? `${pendingReaction.enemyName}|${data.campaign.combat.round}|${pendingReaction.characterId}` : "";
    if (sig && sig !== reactionSigRef.current) {
      reactionSigRef.current = sig;
      setMenuOpen(true);
    }
    if (!sig) reactionSigRef.current = "";
  }, [pendingReaction, data.campaign.combat.round]);

  /* ----- audio: scene ambience and dice sounds (settings live in the Settings tab) ----- */
  const { ambienceOn, diceSoundOn, volume } = audio;
  const engineRef = useRef<AmbienceEngine | null>(null);
  const lastSeenRef = useRef<number | null>(null);

  const latestNarration = [...data.story].reverse().find((s) => s.kind === "narration");
  const latestSnapshot = latestNarration ? parseSnapshot(latestNarration.sceneSnapshot) : null;
  // Weather is the engine's now: the campaign's current weather (rolled
  // against the season, or held for a quest scenario) is the sky as it
  // stands and outranks any one entry's snapshot, which is that
  // moment's history and may predate the last roll. Time of day still
  // reads story first below, since the fiction states it directly.
  const weatherInfo = detectWeather(
    data.campaign.currentWeather,
    latestSnapshot?.weather ?? "",
    data.sceneImage?.weather ?? "",
    latestNarration?.content ?? "",
  );
  const weatherLabel = data.campaign.currentWeather || latestSnapshot?.weather || data.sceneImage?.weather || weatherInfo.label || "";
  const timeOfDay =
    timeFromStoryText(latestNarration?.content ?? "") ||
    latestSnapshot?.timeOfDay ||
    timeFromStoryText(data.sceneImage?.brief ?? "") ||
    data.sceneImage?.timeOfDay ||
    data.campaign.timeOfDay ||
    "";
  const scene: SceneId = detectScene(data.campaign.currentLocation, latestNarration?.content ?? "", data.campaign.nextBeat, weatherLabel);
  const ambLabel = ambienceLabel(scene, weatherLabel, weatherInfo.kind, timeOfDay);

  useEffect(() => {
    // The engine's own methods already swallow audio errors; this outer
    // guard is the second lock on the door, because this effect and its
    // cleanup run on every tab switch away from Play, and an uncaught
    // throw here is what turned the screen black on the phone.
    try {
      if (!engineRef.current) engineRef.current = new AmbienceEngine();
      const engine = engineRef.current;
      if (ambienceOn) {
        engine.start(scene, volume, weatherInfo.kind);
        // Browsers only unlock audio on a user gesture: (re)start on the first tap or click.
        const kick = () => { try { engine.start(scene, volume, weatherInfo.kind); } catch { /* audio only */ } };
        document.addEventListener("pointerdown", kick);
        return () => document.removeEventListener("pointerdown", kick);
      }
      engine.stop();
    } catch { /* ambience is decoration; the story never depends on it */ }
    return undefined;
  }, [ambienceOn, scene, volume, weatherInfo.kind]);

  useEffect(() => () => { try { engineRef.current?.stop(); } catch { /* audio only */ } }, []);

  // Dice clatter when a new roll lands in the chronicle.
  useEffect(() => {
    const last = data.story[data.story.length - 1];
    if (!last) return;
    if (lastSeenRef.current === null) { lastSeenRef.current = last.id; return; }
    if (last.id <= lastSeenRef.current) return;
    lastSeenRef.current = last.id;
    if (last.kind === "dice" && diceSoundOn) playDiceSound();
  }, [data.story, diceSoundOn]);

  /* ----- talk to a character ----- */
  const hereLower = data.campaign.currentLocation.trim().toLowerCase();
  const talkableNpcs = data.npcs.filter((n) => {
    if (n.isSealed) return false;
    if (/missing/i.test(`${n.role} ${n.description}`)) return false;
    if (!n.locationName || n.locationName.trim().toLowerCase() === "unknown") return false;
    if (!hereLower) return true;
    const loc = n.locationName.trim().toLowerCase();
    return hereLower.includes(loc) || loc.includes(hereLower);
  });
  const [talkNpcId, setTalkNpcId] = useState<number | undefined>(undefined);
  const talkNpc = talkableNpcs.find((n) => n.id === talkNpcId) ?? talkableNpcs[0];
  const [talkText, setTalkText] = useState("");
  const [talkErr, setTalkErr] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const recRef = useRef<{ stop: () => void } | null>(null);

  // Tapping a lit-up name in the narration: choose that person in Talk
  // (inside More in the turn menu now) and pop the turn menu open on it.
  function talkToPresentNpc(npc: Npc) {
    setTalkNpcId(npc.id);
    setMenuCat("more");
    setMenuOpen(true);
    window.setTimeout(() => {
      const box = document.getElementById("talk-text");
      if (box) (box as HTMLTextAreaElement).focus({ preventScroll: true });
    }, 350);
  }

  const toggleIn = (set: ReadonlySet<number>, id: number, apply: (s: ReadonlySet<number>) => void) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    apply(next);
  };

  /* ----- inline roll button for the DM's prompted check ----- */
  // The character the prompted roll belongs to: the one the DM named, else
  // whoever is acting.
  const pendingChar = data.pendingCheck
    ? (data.pendingCheck.characterName
      ? data.characters.find((c) => c.name.trim().toLowerCase() === data.pendingCheck!.characterName.trim().toLowerCase()) ?? activeChar
      : activeChar)
    : undefined;
  const pendingModifier = data.pendingCheck && pendingChar ? modifierForCheck(pendingChar, data.pendingCheck) : null;
  const inlineRoll = useMutation({
    mutationFn: async () => {
      const p = data.pendingCheck;
      if (!p || !pendingChar) throw new Error("There is no character to roll for yet. Add one in the Party tab first.");
      const kind = (p.kind === "ability" || p.kind === "save" || p.kind === "skill" || p.kind === "initiative" || p.kind === "attack") ? p.kind : "ability";
      return await api.sheetRoll({ characterId: pendingChar.id, kind, key: p.rollKey || p.ability, ability: p.ability });
    },
    onSuccess: () => {
      setInlineRollErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setInlineRollErr(e instanceof Error ? e.message : "That roll did not go through. Try again, or tap it on the character sheet."),
  });

  // The DM entry the inline button belongs to: the entry that prompted the
  // check when we know it, else the newest DM narration in the feed.
  const pendingEntryId = data.pendingCheck
    ? (data.pendingCheck.storyEntryId > 0 && data.story.some((s) => s.id === data.pendingCheck!.storyEntryId)
      ? data.pendingCheck.storyEntryId
      : [...data.story].reverse().find((s) => s.kind === "narration" && s.speaker === "Dungeon Master")?.id ?? 0)
    : 0;

  const inlineRollButton = data.pendingCheck ? (
    <div className="mt-3 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] p-3">
      <button type="button" className={`${btnCls} w-full`} disabled={inlineRoll.isPending || !pendingChar}
        aria-label={`Roll ${data.pendingCheck.label}${data.pendingCheck.dc !== null ? `, DC ${data.pendingCheck.dc}` : ""}${pendingModifier !== null ? `, modifier ${fmtMod(pendingModifier)}` : ""} for ${pendingChar?.name ?? "your character"}. The DM narrates the result`}
        onClick={() => inlineRoll.mutate()}>
        <Dices size={18} />
        {inlineRoll.isPending
          ? "Rolling, the DM is narrating…"
          : `Roll ${data.pendingCheck.label}${data.pendingCheck.dc !== null ? `, DC ${data.pendingCheck.dc}` : ""}${pendingModifier !== null ? ` · ${fmtMod(pendingModifier)}` : ""}`}
      </button>
      <p className="mt-1.5 text-sm text-[var(--dim)]">
        {pendingChar ? <>For {pendingChar.name}. One tap rolls it with the real modifier, and the DM narrates the result honouring the dice.</> : "Add a character in the Party tab to roll this."}
      </p>
      {inlineRollErr ? <p className="mt-1 text-sm font-semibold text-[var(--accent)]">{inlineRollErr}</p> : null}
    </div>
  ) : null;

  /* ----- dice traces: the roll that decided each narration ----- */
  // Each dice story entry carries the id of the roll it was written
  // with (diceRollId, set server-side when the roll was cast, and
  // backfilled for the existing pairs), and the trace pairs through
  // that link only. Pairing by position, the nth dice entry in the
  // feed with the nth roll in the log, broke once the story passed
  // the feed's 100-entry window while the log served only its latest
  // 50 rolls: the two windows start at different points, so every
  // trace in view shifted to an older roll (the Stonebridge steps fall
  // showed a Warhammer attack's 25 instead of its own Acrobatics 3).
  // getState also serves any linked roll that falls outside the log
  // window, so a linked trace always resolves. A dice entry with no
  // link (or whose roll is somehow not served) gets no trace and
  // renders as its own block, never with a guessed roll.
  const rollById = new Map<number, State["rolls"][number]>(data.rolls.map((r) => [r.id, r]));
  const diceEntryRoll = new Map<number, State["rolls"][number]>();
  for (const s of data.story) {
    if (s.kind === "dice" && s.diceRollId != null) {
      const r = rollById.get(s.diceRollId);
      if (r) diceEntryRoll.set(s.id, r);
    }
  }
  // A DM narration carries the trace of the dice entry immediately before
  // it; that dice entry is then not shown as its own block.
  const traceForEntry = new Map<number, State["rolls"][number]>();
  const tracedDiceIds = new Set<number>();
  data.story.forEach((s, i) => {
    if (s.kind !== "narration") return;
    const prev = data.story[i - 1];
    if (prev && prev.kind === "dice") {
      const r = diceEntryRoll.get(prev.id);
      if (r) { traceForEntry.set(s.id, r); tracedDiceIds.add(prev.id); }
    }
  });

  const talk = useMutation({
    mutationFn: async (message: string) => await api.talkToNpc({ npcId: talkNpc?.id, npcName: talkNpc?.name ?? "", characterId: activeChar?.id, message }),
    onSuccess: () => {
      setTalkText(""); setTalkErr("");
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setTalkErr(e instanceof Error ? e.message : "That conversation did not go through. Try again."),
  });

  function sendTalk(message: string) {
    const msg = message.trim();
    if (!talkNpc) { setTalkErr("There is nobody available to talk to here yet."); return; }
    if (!msg) { setTalkErr("Say something first, by voice or by typing it below."); return; }
    talk.mutate(msg);
  }
  function toggleMic() {
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    setVoiceNote(""); setTalkErr("");
    const rec = startListening({
      onFinal: (transcript) => { setTalkText(transcript); sendTalk(transcript); },
      onError: (m) => { setVoiceNote(m); setListening(false); },
      onEnd: () => setListening(false),
    });
    if (!rec) { setVoiceNote("Voice input is not available in this browser or view. Type your line below instead, it reaches the character exactly the same way."); return; }
    recRef.current = rec;
    setListening(true);
  }

  const play = useMutation({
    mutationFn: async () => await api.playTurn({ characterId: activeChar?.id, actionText: text.trim() }),
    onSuccess: () => { setText(""); setErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That action did not go through. Try again."),
  });
  const resolve = useMutation({
    mutationFn: async (rollId: number) => await api.resolveRoll({ rollId }),
    onSuccess: () => { setResolveErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setResolveErr(e instanceof Error ? e.message : "The DM could not narrate that roll just now. Try again."),
  });
  const scenePaint = useMutation({
    mutationFn: async (force: boolean) => await api.generateSceneImage({ force }),
    onSuccess: () => { setSceneErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setSceneErr(e instanceof Error ? e.message : "The scene could not be painted just now. Try again in a moment."),
  });

  // Turn menu actions: attacks roll through sheetRoll so prompted-check
  // matching works exactly as on the sheet, and in combat the roll
  // spends the turn's action on the server.
  // Iteration 3: narrated menu actions (items, moves, standard actions)
  // go through takeMenuAction, which spends their typed cost from the
  // turn budget on the server while a fight runs.
  const menuActionMut = useMutation({
    mutationFn: async (v: { actionText: string; cost: "action" | "bonus" | "move" | "free" }) => await api.takeMenuAction({ characterId: displayChar?.id, actionText: v.actionText, cost: v.cost }),
    onSuccess: () => { setMenuErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That action did not go through. Try again."),
  });
  const menuAttackRoll = useMutation({
    mutationFn: async (v: { kind: "attack"; key: string; label: string }) =>
      await api.sheetRoll({ characterId: displayChar?.id ?? 0, kind: v.kind, key: v.key, ability: "" }),
    onSuccess: (r, v) => {
      setMenuResult(`${r.roll.purpose || v.label}: ${r.roll.notation} [${r.roll.diceResults.join(", ")}]${r.roll.modifier !== 0 ? ` ${fmtMod(r.roll.modifier)}` : ""} = ${r.roll.total}${r.roll.outcomeBand ? ` · ${r.roll.outcomeBand}` : ""}${r.matchedPrompt ? ". That was the DM's prompted check, and the DM has narrated the result in Chronicle." : ""}`);
      setMenuErr("");
      // A weapon attack is the Attack action: it unlocks War Priest's
      // bonus action attack. In combat the server tracks that in the
      // budget; out of combat the local flag does it.
      if (!inCombat && v.key !== "Spell attack") setFreeAttacked(true);
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That attack roll did not work."),
  });
  // Iteration 2: casting and feature use go through the action engine.
  // The engine spends the chosen slot or the feature use, sets
  // concentration, writes the ledger line to Chronicle and narrates.
  const castMut = useMutation({
    mutationFn: async (v: { spellName: string; slotLevel: number | null; ritual: boolean; cost: ActionCost }) =>
      await api.castSpell({ characterId: displayChar?.id ?? 0, spellName: v.spellName, slotLevel: v.slotLevel, ritual: v.ritual }),
    onSuccess: (r) => {
      setMenuResult(r.ledger.replace(/^Ledger: /, ""));
      setMenuErr("");
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That spell did not cast."),
  });
  const featureMut = useMutation({
    mutationFn: async (v: { resourceId: number; cost: ActionCost; narrateText: string }) =>
      await api.useFeature({ characterId: displayChar?.id ?? 0, resourceId: v.resourceId, narrateText: v.narrateText }),
    onSuccess: (r) => {
      setMenuResult(r.ledger.replace(/^Ledger: /, ""));
      setMenuErr("");
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That feature did not work."),
  });
  // War Priest's bonus action attack: spend the feature use through the
  // engine first, then roll the weapon attack exactly like any other.
  const warPriestMut = useMutation({
    mutationFn: async (v: { resourceId: number; attackName: string }) => {
      await api.useFeature({ characterId: displayChar?.id ?? 0, resourceId: v.resourceId, narrateText: "" });
      return await api.sheetRoll({ characterId: displayChar?.id ?? 0, kind: "attack" as const, key: v.attackName, ability: "", bonusAttack: true });
    },
    onSuccess: (r, v) => {
      setMenuResult(`War Priest bonus attack, ${v.attackName}: ${r.roll.notation} [${r.roll.diceResults.join(", ")}]${r.roll.modifier !== 0 ? ` ${fmtMod(r.roll.modifier)}` : ""} = ${r.roll.total}${r.roll.outcomeBand ? ` · ${r.roll.outcomeBand}` : ""}. The War Priest use is spent and written in Chronicle's ledger.`);
      setMenuErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "The War Priest attack did not work."),
  });
  const menuDamageRoll = useMutation({
    mutationFn: async (v: { notation: string; purpose: string }) => await api.rollDice({ notation: v.notation, purpose: v.purpose, characterName: displayChar?.name ?? "", free: true, mode: "normal" }),
    onSuccess: (r, v) => {
      setMenuResult(`${v.purpose}: ${r.notation} [${r.diceResults.join(", ")}]${r.modifier !== 0 ? ` ${fmtMod(r.modifier)}` : ""} = ${r.total}${r.outcomeBand ? ` · ${r.outcomeBand}` : ""}`);
      setMenuErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That damage roll did not work."),
  });
  // Iteration 3: End Turn in combat hands play to the next combatant
  // through the turn engine (budgets reset, the round advances when the
  // order wraps, the handover is logged). Out of combat it simply posts
  // the turn line to Chronicle as before.
  const endTurnMut = useMutation({
    mutationFn: async () => {
      if (inCombat) return await api.endActiveTurn({});
      return await api.addStoryEntry({ kind: "system", speaker: "Chronicle", content: `${displayChar?.name ?? "Traveller"} ends their turn.` });
    },
    onSuccess: () => {
      setMenuErr(""); setMenuCat(null);
      setFreeAttacked(false);
      setEnemyResult("");
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "End Turn did not work."),
  });
  // Iteration 3: resolving one enemy's turn. The DM resolves only that
  // enemy, with its rolls in the dice log and damage applied, then play
  // pauses here until End Turn (Continue) is tapped.
  // Iteration 4: if the enemy's planned movement or attack triggers a
  // legal reaction, stepEnemyTurn pauses before any enemy dice are
  // cast instead, and the prompt below offers the reaction. The enemy
  // turn then only continues through takeReaction or declineReaction.
  const stepEnemyMut = useMutation({
    mutationFn: async () => await api.stepEnemyTurn({}),
    onSuccess: (r) => {
      if (r.paused && r.pendingReaction) {
        setEnemyResult("");
        setReactionResult(`${r.pendingReaction.enemyName}'s turn is paused. ${r.pendingReaction.triggerDescription} ${r.pendingReaction.characterName} may react below, or let it pass. No enemy dice have been rolled yet.`);
      } else {
        setEnemyResult(`${r.enemyName} attacked ${r.targetName}: ${r.attackNotation} = ${r.attackTotal}, ${r.hit ? `a hit${r.damage !== null ? ` for ${r.damage} damage, ${r.targetName} is on ${r.targetHp}/${r.targetHpMax} HP` : ""}` : "a miss"}. That is this enemy's whole turn. Continue when you are ready.`);
        setReactionResult("");
      }
      setMenuErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That enemy's turn did not resolve."),
  });
  // Iteration 4: taking the offered reaction. It spends the character's
  // reaction on the server, rolls into the dice log, writes its ledger
  // line, and then the paused enemy turn continues in the same call.
  const takeReactionMut = useMutation({
    mutationFn: async (v: { optionId: string; slotLevel: number | null }) => await api.takeReaction({ optionId: v.optionId, slotLevel: v.slotLevel }),
    onSuccess: (r) => {
      setReactionResult(`${r.reactionSummary} Then ${r.enemyName}'s turn continued: ${r.attackNotation ? `${r.attackNotation} = ${r.attackTotal}, ${r.hit ? `a hit${r.damage !== null ? ` for ${r.damage} damage, ${r.targetName} is on ${r.targetHp}/${r.targetHpMax} HP` : ""}` : "a miss"}` : `${r.targetName} was not attacked, the enemy could not finish its turn`}. Continue when you are ready.`);
      setEnemyResult("");
      setReactionSpellPick(null);
      setMenuErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "That reaction did not work."),
  });
  const declineReactionMut = useMutation({
    mutationFn: async () => await api.declineReaction({}),
    onSuccess: (r) => {
      setReactionResult(`The reaction was let pass, nothing was spent. ${r.enemyName}'s turn then resolved: ${r.attackNotation} = ${r.attackTotal}, ${r.hit ? `a hit${r.damage !== null ? ` for ${r.damage} damage, ${r.targetName} is on ${r.targetHp}/${r.targetHpMax} HP` : ""}` : "a miss"}. Continue when you are ready.`);
      setEnemyResult("");
      setReactionSpellPick(null);
      setMenuErr("");
      if (diceSoundOn) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setMenuErr(e instanceof Error ? e.message : "Letting the reaction pass did not work."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) { setErr("Write what your character does first."); return; }
    play.mutate();
  }
  const lastRoll = data.rolls[0];
  // Rolls arrive newest first, and the story can only ever be waiting on the
  // newest roll: an older unresolved roll was superseded by the rolls and
  // narration that came after it, so it must never resurrect the banner once
  // the newest roll has been resolved.
  const pendingRoll = lastRoll && !lastRoll.resolved ? lastRoll : undefined;

  /* ----- quick choices: three contextual actions for this scene -----
     Generated server-side from the live scene (suggestQuickChoices)
     and keyed to the newest Chronicle entry, so they regenerate when
     the story moves and never go stale against an old scene. While
     the story is waiting on a roll or the DM's prompted check, those
     flows own the moment and no choices are fetched or shown. A tap
     sends the choice's full action text through playTurn, exactly as
     if it had been typed into "What do you do?". */
  const latestEntryId = data.story.length > 0 ? data.story[data.story.length - 1]!.id : 0;
  const quickChoicesBlocked = Boolean(pendingRoll) || Boolean(data.pendingCheck);
  const quickChoices = useQuery({
    queryKey: ["quickChoices", latestEntryId],
    queryFn: async () => await api.suggestQuickChoices({}),
    enabled: !quickChoicesBlocked && data.story.length > 0,
    staleTime: Infinity,
    retry: false,
  });
  const quickPlay = useMutation({
    mutationFn: async (actionText: string) => await api.playTurn({ characterId: activeChar?.id, actionText }),
    onSuccess: () => { setText(""); setErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That action did not go through. Try again."),
  });
  const [quickPick, setQuickPick] = useState<string | null>(null);
  const quickList = !quickChoicesBlocked && quickChoices.data && quickChoices.data.basedOnEntryId === latestEntryId
    ? quickChoices.data.choices
    : [];

  // The scene picture set: this place keeps one painting per weather, with
  // the weather painted into the picture itself. The card shows the set
  // member for the weather the story is in now (the server picks it);
  // tapping another member of the set previews it here.
  const hereKey = (data.campaign.currentLocation || "").trim().toLowerCase();
  const sceneSet = data.sceneImages.filter((s) => s.locationName.trim().toLowerCase() === hereKey);
  const currentSetMember = weatherInfo.kind ? sceneSet.find((s) => s.weatherKind === weatherInfo.kind) : undefined;
  const shownScene = data.sceneImage;
  const missingWeatherPainting = Boolean(weatherInfo.kind) && !currentSetMember && sceneSet.length > 0;
  // Ledger lines are the background bookkeeping (weather rolls, coin,
  // pack and quest movements). They no longer sit as yellow text in
  // the story feed: they live behind the Ledger log button in the
  // Chronicle header, newest first, with the full history to scroll.
  const isLedgerEntry = (s: State["story"][number]) => s.kind === "system" && s.content.trim().startsWith("Ledger:");
  const ledgerEntries = data.story.filter(isLedgerEntry);

  // Turn menu derived data, all from the menu character's real sheet
  // and pack (the active combatant's character while a fight runs).
  const menuSpells = displayChar ? parseSpellList(displayChar.spells) : [];
  const menuFeatures = displayChar ? displayChar.resources.filter((r) => r.kind === "counter") : [];
  const menuItems = data.items.filter((it) => it.quantity > 0 && (it.ownerCharacterId === null || it.ownerCharacterId === undefined || (displayChar ? it.ownerCharacterId === displayChar.id : false)));
  const menuSlotRows = displayChar ? displayChar.resources.filter((r) => r.kind === "slots") : [];
  const menuHpPct = displayChar && displayChar.hpMax > 0 ? Math.max(0, Math.min(100, Math.round((displayChar.hpCurrent / displayChar.hpMax) * 100))) : 0;
  const menuUpload = displayChar ? data.uploads.find((u) => u.characterId === displayChar.id) : undefined;
  const portraitSrc = menuUpload?.imageUrl;
  const menuBusy = menuActionMut.isPending || menuAttackRoll.isPending || menuDamageRoll.isPending || endTurnMut.isPending || castMut.isPending || featureMut.isPending || warPriestMut.isPending || stepEnemyMut.isPending || takeReactionMut.isPending || declineReactionMut.isPending;
  // Legality, Iterations 2 and 3: only what can actually be done right
  // now is shown. A levelled spell with no spendable slot and no ritual
  // route is not a castable option; a spent feature is gone; War Priest
  // waits for the Attack action this turn; and while a fight runs, any
  // option whose cost the remaining turn budget cannot pay for (action,
  // bonus action, movement or reaction already spent) is hidden
  // completely. Out of combat no budget filter applies.
  const budgetBlocks = (cost: ActionCost | "move"): boolean => {
    if (!inCombat) return false;
    if (cost === "action") return combatBudget.actionUsed;
    if (cost === "bonus") return combatBudget.bonusUsed;
    // Iteration 4: a character's reaction is tracked per character,
    // not in the active combatant's budget, because it is spent on
    // other combatants' turns and refreshes at the start of their own.
    if (cost === "reaction") return displayChar ? data.campaign.combat.reactions[String(displayChar.id)] === true : combatBudget.reactionUsed;
    if (cost === "move") return combatBudget.moveUsed;
    return false;
  };
  const menuSpellOptions = displayChar ? menuSpells.map((s) => ({ entry: s, ...spellCastOptions(displayChar, s, data.campaign.combat.active) })) : [];
  const castableSpells = menuSpellOptions.filter((o) => o.canCast && !budgetBlocks(o.def.cost));
  const visibleFeatures = menuFeatures.filter((r) => {
    if (r.maxUses - r.used <= 0) return false;
    const def = featureActionDef(r.name);
    if (def.requiresAttackAction && !attackedThisTurn) return false;
    if (budgetBlocks(def.cost)) return false;
    return true;
  });
  const warPriestRow = menuFeatures.find((r) => r.name === "War Priest");
  const warPriestReady = Boolean(attackedThisTurn && warPriestRow && warPriestRow.maxUses - warPriestRow.used > 0 && !budgetBlocks("bonus"));
  const attacksVisible = Boolean(displayChar && displayChar.attacks.length > 0 && (!budgetBlocks("action") || warPriestReady));
  // Restructure Iteration 1: More now holds the standard actions plus
  // Features, Items and Talk, so the tile shows whenever any of those
  // has something in it: the standard actions and items need the action
  // unspent, features arrive already legality filtered, and Talk is
  // always free while someone is present.
  // Navigation sweep: More also holds the dice tray now (the separate
  // floating dice button is gone), and the dice tray is always usable,
  // so More is available whenever there is a character to roll for.
  const moreAvailable = Boolean(displayChar);
  // The Reaction chip follows the character shown in the status strip:
  // on their own turn it is their per-character reaction state, and on
  // an enemy's turn it still shows whether they could still react.
  const chipBudget = inCombat
    ? { action: combatBudget.actionUsed, bonus: combatBudget.bonusUsed, move: combatBudget.moveUsed, reaction: displayChar ? data.campaign.combat.reactions[String(displayChar.id)] === true : combatBudget.reactionUsed }
    : { action: false, bonus: false, move: false, reaction: false };

  // DM status bar (the parchment scroll at the foot of Chronicle): one
  // line that always says what the Dungeon Master is doing right now.
  // Every narration-shaped mutation feeds it; when none is running it
  // falls back to what the story is waiting on, so the scroll never
  // sits blank. The wax seal spins exactly while dmBusy is true.
  const dmBusyText =
    inlineRoll.isPending ? "Rolling the DM's check, the DM is narrating the result…"
    : resolve.isPending ? "The Dungeon Master is narrating the result of your roll…"
    : play.isPending || quickPlay.isPending ? "The Dungeon Master is narrating…"
    : talk.isPending ? `The Dungeon Master is voicing ${talkNpc?.name ?? "the room"}…`
    : stepEnemyMut.isPending ? "The Dungeon Master is resolving this enemy's turn…"
    : takeReactionMut.isPending ? "The reaction is taken, the DM is continuing the enemy's turn…"
    : declineReactionMut.isPending ? "Letting it pass, the DM is resolving the enemy's turn…"
    : castMut.isPending ? "Casting, the DM is narrating…"
    : menuActionMut.isPending || menuAttackRoll.isPending || warPriestMut.isPending ? "The Dungeon Master is narrating…"
    : endTurnMut.isPending ? "The Dungeon Master is passing the turn…"
    : scenePaint.isPending ? "The Dungeon Master is painting the scene…"
    : null;
  const dmStatusText = dmBusyText
    ?? (data.pendingCheck && !pendingRoll
      ? `The DM is waiting for a roll: ${data.pendingCheck.label}${data.pendingCheck.dc !== null ? `, DC ${data.pendingCheck.dc}` : ""}.`
      : pendingRoll
        ? "Your roll is cast, the DM is ready to narrate what it means."
        : "The Dungeon Master awaits your move.");
  const dmBusy = dmBusyText !== null;

  return (
    <div className="flex flex-col gap-4">
      <section ref={leftOffRef} aria-label="Where you left off" className="no-scroll-anchor overflow-hidden rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)]">
        {/* The banner and the expanded body stay mounted in both
            states and are only hidden while minimised, so expanding
            never remounts or re-decodes the photograph: see the
            freeze fix note on toggleLeftOff above. */}
        <img src={campaignTable} alt="A lantern lit table with a hand drawn map, dice and an open chronicle" decoding="async" aria-hidden={!leftOffOpen} className={`runic-frame-img h-32 w-full object-cover sm:h-44 ${leftOffOpen ? "" : "hidden"}`} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold tracking-widest text-[var(--gold)]">WHERE YOU LEFT OFF</p>
              <h1 className="font-display runic-gold-text mt-1 text-2xl font-bold">{data.campaign.title}</h1>
              <p className="mt-1 text-sm text-[var(--dim)]">Session {data.campaign.sessionNumber} · {data.campaign.currentLocation || "Somewhere in Aldermark"}</p>
            </div>
            <button type="button" className={`${ghostCls} shrink-0`} aria-expanded={leftOffOpen} aria-label={leftOffOpen ? "Minimise the Where you left off card" : "Expand the Where you left off card"} onClick={(e) => { e.currentTarget.blur(); toggleLeftOff(); }}>
              <ChevronDown size={16} className={leftOffOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              {leftOffOpen ? "Minimise" : "Expand"}
            </button>
          </div>
          <div className={leftOffOpen ? "" : "hidden"} aria-hidden={!leftOffOpen}>
            {data.campaign.resumeText ? <p className="font-body mt-2 text-base leading-relaxed text-[var(--text)]">{data.campaign.resumeText}</p> : null}
            {data.campaign.nextBeat ? <p className="mt-2 text-sm text-[var(--text)]"><span className="font-semibold">Next beat: </span>{data.campaign.nextBeat}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={chipCls}><Users size={13} /> {data.characters.length} in the party</span>
              <span className={chipCls}><ScrollText size={13} /> {data.quests.filter((q) => q.status === "active").length} open contracts</span>
              <span className={chipCls}><BookOpen size={13} /> {data.storyCount} Chronicle entries</span>
            </div>
          </div>
        </div>
      </section>

      {data.characters.length === 0 ? (
        <section className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <SectionTitle>No character yet</SectionTitle>
          <p className="mt-1 text-base text-[var(--text)]">Open the Party tab to add your character, paste a build you already have, or upload a screenshot of your sheet for Muse to build from. You can still explore below as a traveller, but the story is better with a name.</p>
        </section>
      ) : null}

      <section aria-label="Chronicle" className="runic-card-chronicle relative overflow-hidden rounded-xl border border-[#39445a] bg-[var(--surface)] p-[22px] shadow-[var(--shadow-card)]">
        <ThinGoldFrame />
        {shownScene ? (
          <div className="runic-frame relative">
            <img src={shownScene.imageUrl} alt={`Painted view of ${shownScene.locationName}${shownScene.weather ? ` in ${shownScene.weather.toLowerCase()}` : ""}, the scene at the head of the Chronicle`} className="h-44 w-full object-cover sm:h-60" />
            <div className="absolute bottom-2 left-2 flex flex-wrap gap-1.5">
              {shownScene.weather ? <span className={chipCls}><CloudRain size={13} /> {shownScene.weather}</span> : null}
              {shownScene.timeOfDay ? <span className={chipCls}>{shownScene.timeOfDay}</span> : null}
              <span className={chipCls}><Waves size={13} /> {ambLabel}</span>
            </div>
            <button type="button" className={`${ghostCls} absolute right-2 top-2 bg-[var(--surface)]/90`} disabled={scenePaint.isPending} aria-label="Repaint the scene picture in the Chronicle header for the story's current weather"
              onClick={() => scenePaint.mutate(true)}>
              <RefreshCw size={15} /> {scenePaint.isPending ? "Painting…" : "Repaint"}
            </button>
          </div>
        ) : (
          <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
            <p className="text-sm text-[var(--text)]">No picture of {data.campaign.currentLocation || "where you are"} yet. Paint one and it will head the Chronicle, changing with the place and the weather as the story moves.</p>
            <button type="button" className={`${btnCls} mt-2`} disabled={scenePaint.isPending} aria-label="Paint a picture of the current scene for the Chronicle header"
              onClick={() => scenePaint.mutate(false)}>
              <ImageIcon size={16} /> {scenePaint.isPending ? "Painting the scene…" : "Paint this scene"}
            </button>
          </div>
        )}
        {shownScene && missingWeatherPainting ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-4 py-2 sm:px-5">
            <p className="text-sm text-[var(--text)]">The weather here is now {weatherLabel || weatherInfo.kind}, and this place has no painting of it yet. The newest painting stands in above.</p>
            <button type="button" className={ghostCls} disabled={scenePaint.isPending} aria-label={`Paint ${shownScene.locationName} in the story's current weather, ${weatherLabel || weatherInfo.kind}`}
              onClick={() => scenePaint.mutate(false)}>
              <ImageIcon size={15} /> {scenePaint.isPending ? "Painting…" : `Paint it in the ${weatherLabel || weatherInfo.kind}`}
            </button>
          </div>
        ) : null}
        {sceneErr ? <p className="border-b border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--accent)] sm:px-5">{sceneErr}</p> : null}
        <header className="runic-header border-b-2 border-[var(--gold)] bg-[var(--surface2)] px-4 py-4 sm:px-5 sm:py-5">
          <div className="flex items-start gap-3">
            <span className="runic-btn-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-lg" aria-hidden="true">
              <BookOpen size={24} />
            </span>
            <div className="min-w-0">
              <h2 className="font-display runic-gold-text text-3xl font-bold leading-none tracking-wide sm:text-4xl">Chronicle</h2>
              <p className="mt-2 text-base font-semibold leading-snug text-[var(--text)]">The world, as it happens. This is what you hear, what is said, and what is done in it.</p>
              <p className="mt-1.5 text-sm text-[var(--dim)]">
                {data.campaign.currentLocation || "Somewhere in Aldermark"} · Session {data.campaign.sessionNumber} · {data.storyCount} {data.storyCount === 1 ? "entry" : "entries"} so far
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={`Ambience now: ${ambLabel}`}>
                <span className={chipCls}><Waves size={13} /> {ambLabel}</span>
                {weatherLabel ? <span className={chipCls}><CloudRain size={13} /> {weatherLabel}</span> : null}
                <span className={chipCls}>{data.campaign.season} · Day {data.campaign.dayCount}</span>
                {data.campaign.weatherMode === "locked" ? <span className={chipCls}><Lock size={12} /> Held{data.campaign.weatherLockQuest ? ` for ${data.campaign.weatherLockQuest}` : " for a quest"}</span> : null}
                {timeOfDay ? <span className={chipCls}>{timeOfDay}</span> : null}
                {data.campaign.pendingJourney ? <span className={chipCls}><Footprints size={13} /> On the road to {shortPlaceName(data.campaign.pendingJourney.destinationName)} · about {data.campaign.pendingJourney.remainingHours} hours left · stopped by {data.campaign.pendingJourney.encounterName.toLowerCase()}</span> : null}
                {talkableNpcs.length > 0 ? <span className={chipCls}><User size={13} /> Here: {talkableNpcs.map((n) => n.name).join(", ")}</span> : null}
              </p>
              <div className="mt-3">
                <button type="button" className={ghostCls} aria-expanded={ledgerOpen} aria-controls="ledger-log" aria-label={ledgerOpen ? "Hide the ledger log" : `Show the ledger log, ${ledgerEntries.length} background ${ledgerEntries.length === 1 ? "entry" : "entries"}, latest first`} onClick={() => setLedgerOpen((v) => !v)}>
                  <ScrollText size={16} /> Ledger log{ledgerEntries.length > 0 ? ` (${ledgerEntries.length})` : ""}
                  <ChevronDown size={15} className={ledgerOpen ? "rotate-180 transition-transform" : "transition-transform"} />
                </button>
              </div>
              <div className="runic-divider mt-3" aria-hidden="true"><span /></div>
            </div>
          </div>
        </header>
        {ledgerOpen ? (
          <div id="ledger-log" className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5" aria-label="Ledger log">
            <p className="text-sm font-semibold text-[var(--dim)]">Background bookkeeping: weather rolls, coin, pack and quest movements. Latest first, scroll back for the history.</p>
            {ledgerEntries.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">Nothing in the ledger yet. As the story moves coin, goods, quests and the sky, each movement lands here.</p>
            ) : (
              <ol className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                {[...ledgerEntries].reverse().map((e) => (
                  <li key={e.id} className="rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2">
                    <p className="text-sm leading-relaxed text-[var(--text)]">{e.content.replace(/^Ledger:\s*/, "")}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : null}
        {data.campaign.combat.active ? <CombatStrip data={data} /> : null}
        <div ref={feedRef} className="h-[68dvh] max-h-[780px] min-h-[380px] overflow-y-auto overscroll-contain p-4 pb-14 flex flex-col gap-4 sm:p-5 sm:pb-14">
          {narrationErr ? <p role="alert" className="text-sm font-semibold text-[var(--accent)]">{narrationErr}</p> : null}
          {data.story.length === 0 ? <p className="text-[var(--dim)]">Chronicle is blank. The opening hook is being written.</p> : null}
          {data.story.map((s) => {
            // Ledger lines live in the Ledger log behind the header
            // button now, not as yellow text in the story feed.
            if (isLedgerEntry(s)) return null;
            // A dice entry whose result the next narration narrates is not
            // its own block: it lives in that narration's margin as a trace.
            if (s.kind === "dice" && tracedDiceIds.has(s.id)) return null;
            const trace = traceForEntry.get(s.id);
            const traceOpen = trace ? expandedRolls.has(trace.id) : false;
            return (
            <article key={s.id} className={`${isNewEntry(s.id) ? "chronicle-entry-new " : ""}${s.kind === "player_action" ? "ml-6 rounded-lg runic-panel bg-[var(--surface2)] p-3" : s.kind === "dice" ? "rounded-lg border border-dashed border-[var(--gold)] p-3" : s.kind === "system" ? "text-center" : ""}`}>
              {s.kind === "system" ? (
                <p className="font-display text-xs font-bold tracking-widest text-[var(--gold)]">{s.content}</p>
              ) : (
                <div className={trace ? "flex gap-2.5" : ""}>
                  {trace ? (
                    <div className="flex w-11 shrink-0 flex-col items-center border-r-2 border-dashed border-[var(--gold)] pr-2">
                      <button type="button"
                        className="flex min-h-[44px] w-full flex-col items-center justify-center rounded-lg border border-[var(--gold)] bg-[var(--surface2)] px-0.5 py-1 text-[var(--text)]"
                        aria-expanded={traceOpen}
                        aria-label={`Dice trace: ${trace.notation}${trace.purpose ? ` for ${trace.purpose}` : ""} rolled ${trace.total}. ${traceOpen ? "Hide" : "Show"} the full breakdown`}
                        onClick={() => toggleIn(expandedRolls, trace.id, setExpandedRolls)}>
                        <Dices size={15} className="text-[var(--gold)]" />
                        <span className="font-display text-base font-bold leading-tight">{trace.total}</span>
                        <span className="text-[9px] font-bold tracking-wide text-[var(--dim)]">{trace.notation.toUpperCase()}</span>
                      </button>
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-wide text-[var(--dim)]">{s.kind === "dice" ? "🎲 " : ""}{s.speaker || (s.kind === "narration" ? "Dungeon Master" : "")}</p>
                  <p className="font-body mt-1 whitespace-pre-wrap text-base leading-relaxed text-[var(--text)]">
                    {s.kind === "narration" ? renderWithNpcNames(s.content, talkableNpcs, talkToPresentNpc) : s.content}
                  </p>
                  {s.kind === "narration" ? (
                    <NarrationControls entry={s} player={narrationPlayer} narratePending={narrateMut.isPending} onNarrate={(id) => narrateMut.mutate(id)} />
                  ) : null}
                  {trace && diceSoundOn ? (
                    <button type="button" className={`${ghostCls} mt-2`} aria-label={`Hear the roll: ${trace.notation} rolled ${trace.total}`} onClick={() => playDiceSound()}>
                      <Dices size={15} /> Hear the roll
                    </button>
                  ) : null}
                  {trace && traceOpen ? (
                    <div className="mt-2 rounded-lg border border-dashed border-[var(--gold)] bg-[var(--surface2)] p-3 text-base text-[var(--text)]">
                      <p>
                        <strong>{trace.notation}</strong>
                        {trace.purpose ? <> for {trace.purpose}</> : null}
                        {trace.characterName ? <>, rolled by {trace.characterName}</> : null}
                        : [{trace.diceResults.join(", ")}]
                        {trace.modifier !== 0 ? <> {fmtMod(trace.modifier)}</> : null}
                        {" "}= <strong>{trace.total}</strong>
                        {trace.outcomeBand ? <> · {trace.outcomeBand}</> : null}
                      </p>
                      <p className="mt-1 text-sm text-[var(--dim)]">This roll decided the narration beside it. The dice were logged before the DM narrated what they meant.</p>
                      {diceSoundOn ? (
                        <button type="button" className={`${ghostCls} mt-2`} aria-label="Replay the dice roll sound for this roll" onClick={() => playDiceSound()}>
                          <Dices size={15} /> Hear the roll
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {s.kind === "dice" && diceSoundOn ? (
                    <button type="button" className={`${ghostCls} mt-2`} aria-label="Replay the dice roll sound for this roll" onClick={() => playDiceSound()}>
                      <Dices size={15} /> Hear the roll
                    </button>
                  ) : null}
                  {/* Scene details (sounds, smells, weather, mood) are no
                      longer shown under a Chronicle entry: the user asked
                      for the button to go. The detail itself is untouched:
                      each entry's scene snapshot stays stored with the
                      entry in the background data, and the scene image's
                      sensory fields stay stored too, so the detail is
                      still there if it is ever needed. */}
                  {data.pendingCheck && s.id === pendingEntryId ? inlineRollButton : null}
                  </div>
                </div>
              )}
            </article>
            );
          })}
        </div>

        {pendingRoll ? (
          <div className="runic-header border-t-2 border-[var(--gold)] bg-[var(--surface2)] px-4 pb-14 pt-4">
            <p className="text-base leading-relaxed text-[var(--text)]">
              <strong>The story is waiting on your roll.</strong>{" "}
              {pendingRoll.characterName ? `${pendingRoll.characterName} rolled ` : "You rolled "}
              <strong>{pendingRoll.notation}</strong>
              {pendingRoll.purpose ? <> for {pendingRoll.purpose}</> : null}
              {" "}= <strong>{pendingRoll.total}</strong>
              {pendingRoll.outcomeBand ? <> · {pendingRoll.outcomeBand}</> : null}
              . Rolling only casts the dice, the DM still has to say what the result means.
            </p>
            {resolveErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{resolveErr}</p> : null}
            <button type="button" className={`${btnCls} mt-3 w-full sm:w-auto`} disabled={resolve.isPending} aria-label="Continue the story, the DM narrates the result of your roll"
              onClick={() => resolve.mutate(pendingRoll.id)}>
              <Play size={17} /> {resolve.isPending ? "The DM is narrating…" : "Continue the story, DM narrates the result"}
            </button>
          </div>
        ) : null}

        {data.pendingCheck && !pendingRoll ? (
          <div className="runic-header border-t-2 border-[var(--gold)] bg-[var(--surface2)] px-4 pb-14 pt-4">
            <p className="text-base leading-relaxed text-[var(--text)]">
              <strong>The DM is waiting for a roll:</strong> {data.pendingCheck.label}
              {data.pendingCheck.dc !== null ? <>, DC {data.pendingCheck.dc}</> : null}
              {pendingModifier !== null ? <>, {fmtMod(pendingModifier)}</> : null}
              {data.pendingCheck.characterName ? <> from {data.pendingCheck.characterName}</> : pendingChar ? <> from {pendingChar.name}</> : null}
              . Tap the Roll button on the DM's entry in Chronicle above and the DM narrates the result straight away, or open your character sheet and tap it there, highlighted in gold.
            </p>
            {pendingEntryId === 0 ? inlineRollButton : null}
            <button type="button" className={`${ghostCls} mt-3`} aria-label="Open my character sheet" onClick={onOpenSheet}>
              <User size={16} /> Open my character sheet
            </button>
          </div>
        ) : null}

      <DmStatusBar busy={dmBusy} text={dmStatusText} />
      <form onSubmit={submit} aria-label="Take an action" className="border-t border-[var(--border)] px-4 pb-4 pt-12">
        {!quickChoicesBlocked && (quickList.length > 0 || quickChoices.isPending) ? (
          <div className="mb-4">
            <p className={labelCls} id="quick-choices-label">Quick choices for this moment</p>
            {quickList.length > 0 ? (
              <div className="flex flex-col gap-2" role="group" aria-labelledby="quick-choices-label">
                {quickList.map((c) => (
                  <button key={c.label} type="button"
                    className="runic-tile flex min-h-[56px] w-full flex-col items-start justify-center gap-0.5 rounded-lg border border-[var(--border)] px-3.5 py-2.5 text-left disabled:opacity-60"
                    disabled={quickPlay.isPending || play.isPending}
                    aria-label={`Quick choice: ${c.label}. ${c.actionText} Tap and the DM narrates it`}
                    onClick={() => { setQuickPick(c.label); quickPlay.mutate(c.actionText); }}>
                    <span className="font-display text-base font-bold leading-tight text-[var(--gold)]">{c.label}</span>
                    <span className="text-sm leading-snug text-[var(--dim)]">{quickPlay.isPending && quickPick === c.label ? "The DM is narrating…" : c.actionText}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--dim)]">The DM is thinking up your options…</p>
            )}
          </div>
        ) : null}
        {data.characters.length > 1 ? (
          <>
            <label className={labelCls} htmlFor="acting-as">Acting as</label>
            <select id="acting-as" className={inputCls} value={activeChar?.id ?? ""} onChange={(e) => setCharId(Number(e.target.value) || undefined)}>
              {data.characters.map((c) => <option key={c.id} value={c.id}>{c.name}{c.playerName ? ` (${c.playerName})` : ""}</option>)}
            </select>
          </>
        ) : null}
        <label className={`${labelCls} mt-3`} htmlFor="action-text">What do you do?</label>
        <textarea id="action-text" className={`${inputCls} min-h-24`} {...FIELDS.playTurn.actionText} value={text} onChange={(e) => setText(e.target.value)} placeholder="I check the tracks by the old well before I touch anything…" />
        {err ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button type="submit" className={`${btnCls} flex-1`} disabled={play.isPending}><Play size={17} /> {play.isPending ? "Narrating…" : "Do it, DM narrates"}</button>
        </div>
        {data.characters.length > 1 ? <p className="mt-2 text-sm text-[var(--dim)]">Same room? Pass the phone, pick the next person's character above, and take their turn.</p> : null}
      </form>
      </section>
      {/* Turn menu pop-out (Restructure Iteration 1): the menu no longer
          sits permanently in Chronicle. The floating circular portrait
          button below opens this bottom-sheet panel and stays visible
          above it, so the same tap closes it again. Status strip with
          circular portrait, HP, slot pips, concentration and the turn
          budget chips, then category tiles: Attack, Spells, Move and
          More, with Features, Items and Talk inside More, and End Turn
          as a compact button in the status strip. Iteration 3: while a
          fight runs the budget is the server's, the menu belongs to
          the active combatant, options the budget cannot pay for are
          hidden, and an enemy's turn replaces the tiles with the
          stepped enemy turn panel. Talk lives in More: the old
          standalone talk card is gone. */}
      {menuOpen ? (
      <div className="fixed inset-x-0 bottom-0 z-50">
        <div className="relative mx-auto w-full max-w-3xl">
          <button type="button"
            aria-label={`Close the turn menu for ${displayChar?.name ?? "your character"}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(false)}
            className="runic-portrait absolute -top-7 right-4 z-[60] flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-[var(--surface)] shadow-[var(--shadow-pop)]">
            {portraitSrc ? (
              <img src={portraitSrc} alt="" className="h-full w-full object-cover" />
            ) : displayChar ? (
              <span className="flex h-full w-full items-center justify-center bg-[var(--accent)] font-display text-lg font-bold text-[var(--on-accent)]" aria-hidden="true">{displayChar.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>
            ) : (
              <User size={26} className="text-[var(--gold)]" />
            )}
          </button>
        <div ref={turnMenuRef} aria-label="Turn menu" className="max-h-[86dvh] w-full overflow-y-auto overscroll-contain rounded-t-xl runic-pop border-t-2 border-[var(--gold)] bg-[var(--surface)] pb-safe shadow-2xl">
          <div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-5">
            <p className="font-display runic-gold-text text-base font-bold tracking-wide">Turn menu</p>
          </div>
          <div className="runic-divider px-4 pt-2 sm:px-5" aria-hidden="true"><span /></div>
        {displayChar ? (
          <>
            <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
              {portraitSrc ? (
                <img src={portraitSrc} alt={`Portrait of ${displayChar.name}`} className="runic-portrait h-14 w-14 shrink-0 rounded-full border-2 object-cover" />
              ) : (
                <span className="runic-btn-primary runic-portrait flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 font-display text-lg font-bold" aria-hidden="true">{displayChar.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display runic-gold-text min-w-0 truncate text-lg font-bold leading-tight">{displayChar.name}</p>
                  {!enemyTurn ? (
                    <button type="button" className="runic-danger flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold" aria-label={inCombat ? `End Turn for ${displayChar.name}: play passes to the next combatant in initiative order` : `End Turn for ${displayChar.name}, posts to Chronicle that the turn ends`} disabled={endTurnMut.isPending} onClick={() => endTurnMut.mutate()}><Hourglass size={15} /> {endTurnMut.isPending ? "Ending…" : "End Turn"}</button>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--dim)]">{displayChar.species} {displayChar.charClass} · Level {displayChar.level}{inCombat && activeCombatant ? <> · {enemyTurn ? `Waiting: it is ${activeCombatant.name}'s turn` : `Acting now, round ${data.campaign.combat.round}`}</> : null}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-[var(--text)]">{displayChar.hpCurrent}/{displayChar.hpMax} HP</span>
                  <span className="runic-hp-track h-2.5 flex-1 overflow-hidden rounded-full" role="img" aria-label={`${displayChar.name} has ${displayChar.hpCurrent} of ${displayChar.hpMax} hit points`}>
                    <span className="runic-hp-fill block h-full" style={{ width: `${menuHpPct}%` }} />
                  </span>
                </div>
                {menuSlotRows.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2" aria-label="Spell slots">
                    {menuSlotRows.map((r) => {
                      const remaining = r.maxUses - r.used;
                      return (
                        <span key={r.id} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
                          {r.name.replace(" spell slots", "")} slots
                          <span className="inline-flex gap-1">
                            {Array.from({ length: r.maxUses }, (_, j) => (
                              <span key={j} className={`runic-pip ${j < remaining ? "runic-pip-on" : "runic-pip-off"}`} aria-hidden="true" />
                            ))}
                          </span>
                          <span className="text-[var(--dim)]">{remaining}/{r.maxUses}</span>
                        </span>
                      );
                    })}
                  </div>
                ) : null}
                {displayChar.play.concentratingOn ? <p className="mt-1.5"><span className={chipCls}><Sparkles size={12} /> Concentrating on {displayChar.play.concentratingOn}</span></p> : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 px-4 pt-3 sm:px-5" aria-label={inCombat ? "Turn budget for the active combatant, enforced while the fight runs" : "Turn budget, not enforced out of combat"}>
              {([["Action", chipBudget.action], ["Bonus", chipBudget.bonus], ["Move", chipBudget.move], ["Reaction", chipBudget.reaction]] as const).map(([label, used]) => (
                <span key={label} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${used ? "border-[var(--border)] bg-[var(--surface2)] text-[var(--dim)] line-through" : "border-[var(--gold)] bg-[var(--surface)] text-[var(--text)]"}`}>{label}{used ? " · used" : ""}</span>
              ))}
              <span className="text-xs text-[var(--dim)]">{inCombat ? "While the fight runs this budget is enforced: anything it cannot pay for is hidden below, and it resets when the turn passes." : "Free exploration: no budget is enforced, but spell slots and feature uses still spend and track."}</span>
            </div>
          </>
        ) : (
          <p className="px-4 pt-4 text-base text-[var(--text)] sm:px-5">Add a character in the Party tab to use the turn menu.</p>
        )}

        {enemyTurn && activeCombatant ? (
          <div className="mx-4 mt-4 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] p-4 sm:mx-5" aria-label={`Enemy turn: ${activeCombatant.name}`}>
            <p className="font-display runic-gold-text text-lg font-bold">It is {activeCombatant.name}'s turn</p>
            <p className="mt-1 text-sm text-[var(--dim)]">Round {data.campaign.combat.round} · {activeCombatant.hpCurrent}/{activeCombatant.hpMax} HP. Enemy turns are stepped through one at a time: the DM resolves this one enemy's whole turn, with its rolls in the dice log and any damage applied, then play pauses here for you to continue.</p>
            {enemyResult ? <p className="mt-2 rounded-lg border border-dashed border-[var(--gold)] bg-[var(--surface)] p-3 text-base text-[var(--text)]" aria-live="polite">{enemyResult}</p> : null}
            {reactionResult ? <p className="mt-2 rounded-lg border border-dashed border-[var(--gold)] bg-[var(--surface)] p-3 text-base text-[var(--text)]" aria-live="polite">{reactionResult}</p> : null}
            {menuErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{menuErr}</p> : null}
            {pendingReaction ? (
              <div className="mt-3 rounded-lg border-2 border-[var(--accent)] bg-[var(--surface)] p-3" aria-label={`Reaction opportunity for ${pendingReaction.characterName}`}>
                <p className="font-display flex items-center gap-2 text-base font-bold text-[var(--text)]"><Zap size={18} className="text-[var(--gold)]" /> Reaction: {pendingReaction.characterName} may act now</p>
                <p className="mt-1 text-base leading-relaxed text-[var(--text)]">{pendingReaction.triggerDescription}</p>
                <p className="mt-1 text-sm text-[var(--dim)]">Play is paused before {pendingReaction.enemyName}'s turn resolves, and no enemy dice have been rolled yet. Taking a reaction spends {pendingReaction.characterName}'s reaction until the start of their next turn, rolls honestly into the dice log and writes a ledger line to Chronicle, then the enemy turn continues. Letting it pass spends nothing.</p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {pendingReaction.options.map((o) => {
                    const pickingSpell = o.type === "spell" && o.spellLevel > 0 && reactionSpellPick === o.id;
                    return (
                      <div key={o.id}>
                        <button type="button" className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] px-3 py-2 text-left font-semibold text-[var(--text)]" disabled={menuBusy}
                          aria-expanded={o.type === "spell" && o.spellLevel > 0 ? pickingSpell : undefined}
                          aria-label={`${o.label}. ${o.detail}`}
                          onClick={() => {
                            if (o.type === "spell" && o.spellLevel > 0) { setReactionSpellPick(pickingSpell ? null : o.id); return; }
                            takeReactionMut.mutate({ optionId: o.id, slotLevel: null });
                          }}>
                          <span>{o.label}<span className="block text-xs font-normal text-[var(--dim)]">{o.detail}</span></span>
                          <Zap size={17} className="shrink-0 text-[var(--gold)]" />
                        </button>
                        {pickingSpell && reactingChar ? (
                          <SlotPicker c={reactingChar} spellName={o.spellName} level={o.spellLevel} upcast={false} ritual={false} combatActive={inCombat} busy={menuBusy}
                            onCast={(slotLevel) => takeReactionMut.mutate({ optionId: o.id, slotLevel })}
                            onCancel={() => setReactionSpellPick(null)} />
                        ) : null}
                      </div>
                    );
                  })}
                  <button type="button" className={ghostCls} disabled={menuBusy}
                    aria-label={`Let the reaction pass: ${pendingReaction.characterName} does not react, their reaction stays unspent, and ${pendingReaction.enemyName}'s turn resolves`}
                    onClick={() => declineReactionMut.mutate()}>
                    <X size={16} /> {declineReactionMut.isPending ? "Letting it pass…" : "Let it pass, no reaction"}
                  </button>
                </div>
                {takeReactionMut.isPending ? <p className="mt-2 text-sm text-[var(--dim)]">The reaction is taken, the DM is continuing {pendingReaction.enemyName}'s turn…</p> : null}
                {declineReactionMut.isPending ? <p className="mt-2 text-sm text-[var(--dim)]">Letting it pass, the DM is resolving {pendingReaction.enemyName}'s turn…</p> : null}
              </div>
            ) : (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              {!combatBudget.enemyResolved ? (
                <button type="button" className={`${btnCls} flex-1`} disabled={stepEnemyMut.isPending}
                  aria-label={`Resolve ${activeCombatant.name}'s turn: the DM acts for this one enemy, rolls its dice in the log, applies any damage, and narrates, then play pauses. If a reaction trigger happens and a legal reaction is available, play pauses first and offers the reaction`}
                  onClick={() => stepEnemyMut.mutate()}>
                  <Swords size={17} /> {stepEnemyMut.isPending ? `Resolving ${activeCombatant.name}'s turn…` : `Resolve ${activeCombatant.name}'s turn`}
                </button>
              ) : (
                <button type="button" className={`${btnCls} flex-1`} disabled={endTurnMut.isPending}
                  aria-label={`Continue to the next combatant after ${activeCombatant.name}`}
                  onClick={() => endTurnMut.mutate()}>
                  <Hourglass size={17} /> {endTurnMut.isPending ? "Passing the turn…" : "Continue to the next turn"}
                </button>
              )}
            </div>
            )}
            {stepEnemyMut.isPending ? <p className="mt-2 text-sm text-[var(--dim)]">The Dungeon Master is resolving this one enemy's turn…</p> : null}
          </div>
        ) : (
        /* Navigation sweep: the four category tiles live in fixed
           slots, Attack, Spells, Move, More, in that order on every
           turn. A category that cannot be used right now keeps its
           slot as a disabled tile instead of vanishing, so the menu
           never reshuffles under the player's thumb. Each tile wears
           the Thin Gold Frame in its mini variant, the same border as
           the Chronicle card, drawn by the wrapper span so the frame
           dims with the tile when the category is unavailable. */
        <div className="grid grid-cols-4 gap-2 p-4 sm:px-5" role="group" aria-label="Turn menu categories">
          <span className={`relative block ${!attacksVisible ? "opacity-45" : ""}`}>
            <button type="button" disabled={!attacksVisible} className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 font-semibold disabled:cursor-not-allowed ${menuCat === "attack" ? "runic-tile runic-tile-active bg-[var(--surface2)] text-[var(--text)]" : "runic-tile bg-[var(--surface)] text-[var(--text)]"}`} aria-expanded={menuCat === "attack"} aria-label={attacksVisible ? "Attack, show my attacks" : "Attack, not available right now"} onClick={() => setMenuCat(menuCat === "attack" ? null : "attack")}><Swords size={20} /> Attack</button>
            <ThinGoldFrame variant="mini" />
          </span>
          <span className={`relative block ${!(displayChar && castableSpells.length > 0) ? "opacity-45" : ""}`}>
            <button type="button" disabled={!(displayChar && castableSpells.length > 0)} className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 font-semibold disabled:cursor-not-allowed ${menuCat === "spells" ? "runic-tile runic-tile-active bg-[var(--surface2)] text-[var(--text)]" : "runic-tile bg-[var(--surface)] text-[var(--text)]"}`} aria-expanded={menuCat === "spells"} aria-label={displayChar && castableSpells.length > 0 ? "Spells, show my castable spells" : "Spells, none castable right now"} onClick={() => setMenuCat(menuCat === "spells" ? null : "spells")}><Sparkles size={20} /> Spells</button>
            <ThinGoldFrame variant="mini" />
          </span>
          <span className={`relative block ${!(displayChar && !budgetBlocks("move")) ? "opacity-45" : ""}`}>
            <button type="button" disabled={!(displayChar && !budgetBlocks("move"))} className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 font-semibold disabled:cursor-not-allowed ${menuCat === "move" ? "runic-tile runic-tile-active bg-[var(--surface2)] text-[var(--text)]" : "runic-tile bg-[var(--surface)] text-[var(--text)]"}`} aria-expanded={menuCat === "move"} aria-label={displayChar && !budgetBlocks("move") ? "Move, show movement options" : "Move, movement already spent this turn"} onClick={() => setMenuCat(menuCat === "move" ? null : "move")}><Footprints size={20} /> Move</button>
            <ThinGoldFrame variant="mini" />
          </span>
          <span className={`relative block ${!moreAvailable ? "opacity-45" : ""}`}>
            <button type="button" disabled={!moreAvailable} className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 font-semibold disabled:cursor-not-allowed ${menuCat === "more" ? "runic-tile runic-tile-active bg-[var(--surface2)] text-[var(--text)]" : "runic-tile bg-[var(--surface)] text-[var(--text)]"}`} aria-expanded={menuCat === "more"} aria-label="More: Dash, Disengage, Dodge, Help, Hide, Ready, Features, Items, Talk, the Dice tray and Weather controls" onClick={() => setMenuCat(menuCat === "more" ? null : "more")}><Plus size={20} /> More</button>
            <ThinGoldFrame variant="mini" />
          </span>
        </div>
        )}

        {menuResult ? <p className="mx-4 mb-3 rounded-lg border border-dashed border-[var(--gold)] p-3 text-base text-[var(--text)] sm:mx-5" aria-live="polite"><strong>Last roll:</strong> {menuResult}</p> : null}
        {menuErr && !enemyTurn ? <p className="mx-4 mb-3 text-sm font-semibold text-[var(--accent)] sm:mx-5">{menuErr}</p> : null}
        {menuActionMut.isPending ? <p className="mx-4 mb-3 text-sm text-[var(--dim)] sm:mx-5">The Dungeon Master is narrating…</p> : null}

        {menuCat === "attack" && displayChar && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="My attacks">
            <p className="text-sm font-semibold text-[var(--dim)]">Tap an attack to roll it, exactly as on your character sheet. If the DM is waiting on that roll, the DM narrates the result.{inCombat ? " In a fight an attack spends your action, so attacks are hidden once the action is spent, apart from a War Priest bonus attack your attack has unlocked." : ""}</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {!budgetBlocks("action") ? (<>
              {displayChar.attacks.map((a) => (
                <div key={a.name} className="flex gap-1.5">
                  <button type="button" className="flex min-h-[48px] flex-1 items-center justify-between rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-[var(--text)]" disabled={menuBusy} aria-label={`Roll ${a.name} attack for ${displayChar.name}, ${fmtMod(a.toHit)} to hit`} onClick={() => menuAttackRoll.mutate({ kind: "attack", key: a.name, label: `${a.name} attack` })}>
                    <span className="font-semibold">{a.name}</span><span className="font-display text-lg font-bold">{fmtMod(a.toHit)} to hit</span>
                  </button>
                  {/d\d+/.test(a.damage) ? (
                    <button type="button" className="min-h-[48px] rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 font-semibold text-[var(--text)]" disabled={menuBusy} aria-label={`Roll ${a.name} damage, ${a.damage}`} onClick={() => menuDamageRoll.mutate({ notation: a.damage, purpose: `${a.name} damage` })}>{a.damage} damage</button>
                  ) : null}
                </div>
              ))}
              {displayChar.spellAttack !== null ? (
                <button type="button" className="flex min-h-[48px] items-center justify-between rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-[var(--text)]" disabled={menuBusy} aria-label={`Roll a spell attack for ${displayChar.name}, modifier ${fmtMod(displayChar.spellAttack)}`} onClick={() => menuAttackRoll.mutate({ kind: "attack", key: "Spell attack", label: "Spell attack" })}>
                  <span className="font-semibold">Spell attack</span><span className="font-display text-lg font-bold">{fmtMod(displayChar.spellAttack)} to hit</span>
                </button>
              ) : null}
              </>) : null}
              {warPriestReady && warPriestRow ? displayChar.attacks.map((a) => (
                <button key={`wp-${a.name}`} type="button" className="flex min-h-[48px] items-center justify-between rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] px-3 py-2 text-[var(--text)]" disabled={menuBusy}
                  aria-label={`War Priest bonus action attack with ${a.name}, ${fmtMod(a.toHit)} to hit, ${warPriestRow.maxUses - warPriestRow.used} of ${warPriestRow.maxUses} War Priest uses left. Spending the use is written to the Chronicle ledger`}
                  onClick={() => warPriestMut.mutate({ resourceId: warPriestRow.id, attackName: a.name })}>
                  <span className="font-semibold">War Priest bonus attack: {a.name}<span className="block text-xs font-normal text-[var(--dim)]">Bonus action · {warPriestRow.maxUses - warPriestRow.used} of {warPriestRow.maxUses} uses left · unlocked by your Attack action this turn</span></span>
                  <span className="font-display text-lg font-bold">{fmtMod(a.toHit)} to hit</span>
                </button>
              )) : null}
            </div>
          </div>
        ) : null}

        {menuCat === "spells" && displayChar && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="My spells">
            <p className="text-sm font-semibold text-[var(--dim)]">Tap a cantrip to cast it, it is free. A levelled spell carries its slot choices in its own row: tap the slot in the row to cast with that slot, spent until a long rest, with the spend written into Chronicle's ledger. Spells with no slot left and no ritual route are not shown{inCombat ? ", and in a fight a spell whose cost your remaining budget cannot pay for is not shown either" : ""}.</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {castableSpells.map(({ entry: s, def, ritualOption, slotRows }) => {
                const card = SPELL_CARDS[s.name];
                if (def.level === 0) {
                  return (
                    <button key={s.name} type="button" className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left text-[var(--text)]" disabled={menuBusy}
                      aria-label={`Cast ${s.name}, cantrip, ${costLabel(def.cost)}, no slot spent`}
                      onClick={() => castMut.mutate({ spellName: s.name, slotLevel: null, ritual: false, cost: def.cost })}>
                      <span className="font-semibold">{s.name}<span className="block text-xs font-normal text-[var(--dim)]">{s.group} · {costLabel(def.cost)} · no slot{def.concentration ? " · concentration" : ""}{s.alwaysPrepared ? " · always prepared" : ""}{card ? ` · ${card.range}` : ""}</span></span>
                      <Zap size={16} className="shrink-0 text-[var(--gold)]" />
                    </button>
                  );
                }
                return (
                  <div key={s.name} className="rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-[var(--text)]">
                    <p className="font-semibold">{s.name}<span className="block text-xs font-normal text-[var(--dim)]">{s.group} · {costLabel(def.cost)}{def.concentration ? " · concentration" : ""}{s.alwaysPrepared ? " · always prepared" : ""}{card ? ` · ${card.range}` : ""}</span></p>
                    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Cast ${s.name}: choose the spell slot in this row`}>
                      {slotRows.map((r) => {
                        const remaining = r.maxUses - r.used;
                        return (
                          <button key={r.id} type="button" disabled={menuBusy}
                            className="min-h-[44px] rounded-full border-2 border-[var(--gold)] bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
                            aria-label={`Cast ${s.name} spending a ${ordinalLevel(r.spellLevel)} level slot, ${remaining} of ${r.maxUses} left${r.spellLevel > def.level ? ", upcasting the spell" : ""}`}
                            onClick={() => castMut.mutate({ spellName: s.name, slotLevel: r.spellLevel, ritual: false, cost: def.cost })}>
                            Cast · {ordinalLevel(r.spellLevel)} slot ({remaining} left)
                          </button>
                        );
                      })}
                      {ritualOption ? (
                        <button type="button" disabled={menuBusy}
                          className="min-h-[44px] rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
                          aria-label={`Cast ${s.name} as a ritual, spending no spell slot`}
                          onClick={() => castMut.mutate({ spellName: s.name, slotLevel: null, ritual: true, cost: def.cost })}>
                          Cast as ritual · no slot
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {castMut.isPending ? <p className="mt-2 text-sm text-[var(--dim)]">Casting, the DM is narrating…</p> : null}
          </div>
        ) : null}

{menuCat === "more" && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="Weather controls in More">
            <WeatherControl data={data} variant="compact" />
          </div>
        ) : null}

        {menuCat === "more" && displayChar && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="More actions">
            {!budgetBlocks("action") ? (<>
            <p className="text-sm font-semibold text-[var(--dim)]">The standard actions. Each one spends your action. Tap one and the DM narrates it. Features, Items and Talk live here in More too, below.</p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {([
                ["Dash", "I take the Dash action, doubling my movement this turn."],
                ["Disengage", "I take the Disengage action, moving away without provoking opportunity attacks."],
                ["Dodge", "I take the Dodge action, focusing on avoiding attacks until my next turn."],
                ["Help", "I take the Help action, aiding an ally with what they are attempting."],
                ["Hide", "I take the Hide action, trying to conceal myself from enemies."],
                ["Ready", "I Ready an action, preparing to act on a trigger I name to the DM."],
              ] as const).map(([label, actionText]) => (
                <button key={label} type="button" className="flex min-h-[48px] items-center gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left font-semibold text-[var(--text)]" disabled={menuBusy}
                  aria-label={`${label} action`}
                  onClick={() => menuActionMut.mutate({ actionText, cost: "action" })}>
                  <Hand size={16} className="shrink-0 text-[var(--gold)]" /> {label}
                </button>
              ))}
            </div>
            </>) : null}
          </div>
        ) : null}

        {menuCat === "more" && displayChar && !enemyTurn && visibleFeatures.length > 0 ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="My features">
            <p className="font-display text-sm font-bold tracking-wide text-[var(--gold)]">FEATURES</p>
            <p className="mt-1 text-sm font-semibold text-[var(--dim)]">Tap a feature to use it. The use is spent straight away and written into Chronicle's ledger, and the DM narrates what happens. Features with no uses left are not shown, and War Priest only appears once you have taken the Attack action this turn.</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {visibleFeatures.map((r) => {
                const remaining = r.maxUses - r.used;
                const def = featureActionDef(r.name);
                return (
                  <button key={r.id} type="button" className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left text-[var(--text)]" disabled={menuBusy}
                    aria-label={`Use ${r.name}, ${costLabel(def.cost)}, ${remaining} of ${r.maxUses} left, returns on a ${r.resetOn} rest`}
                    onClick={() => featureMut.mutate({ resourceId: r.id, cost: def.cost, narrateText: def.requiresAttackAction ? `I use ${r.name} to make a bonus action attack.` : `I use ${r.name}.` })}>
                    <span className="font-semibold">{r.name}<span className="block text-xs font-normal text-[var(--dim)]">{costLabel(def.cost)} · {remaining} of {r.maxUses} left · returns on a {r.resetOn} rest</span></span>
                    <Star size={16} className="shrink-0 text-[var(--gold)]" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {menuCat === "more" && displayChar && !enemyTurn && menuItems.length > 0 && !budgetBlocks("action") ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="Usable items">
            <p className="font-display text-sm font-bold tracking-wide text-[var(--gold)]">ITEMS</p>
            <p className="mt-1 text-sm font-semibold text-[var(--dim)]">Tap an item to use it, the DM narrates what happens.{inCombat ? " Using an item spends your action in a fight." : ""}</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {menuItems.map((it) => (
                <button key={it.id} type="button" className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left text-[var(--text)]" disabled={menuBusy}
                  aria-label={`Use ${it.name}, ${it.quantity} carried`}
                  onClick={() => menuActionMut.mutate({ actionText: `I use ${it.name}.`, cost: "action" })}>
                  <span className="font-semibold">{it.name} <span className="text-sm font-normal text-[var(--dim)]">× {it.quantity}</span><span className="block text-xs font-normal text-[var(--dim)]">{it.itemType}{it.description ? ` · ${it.description}` : ""}</span></span>
                  <Backpack size={16} className="shrink-0 text-[var(--gold)]" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {menuCat === "move" && displayChar && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="Movement options">
            <p className="text-sm font-semibold text-[var(--dim)]">Movement is loose and narrative, tracked as moved or not moved, never counted in feet. Picking a move spends your movement for this turn.</p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {([
                ["Close with an enemy", "I close with the nearest enemy, moving into reach."],
                ["Fall back", "I fall back, putting distance between me and danger."],
                ["Take cover", "I move to take cover behind the nearest solid cover."],
                ["Get to an exit", "I move toward the nearest exit, ready to leave if I must."],
              ] as const).map(([label, actionText]) => (
                <button key={label} type="button" className="flex min-h-[48px] items-center gap-2 rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-left font-semibold text-[var(--text)]" disabled={menuBusy}
                  aria-label={`Move: ${label}`}
                  onClick={() => menuActionMut.mutate({ actionText, cost: "move" })}>
                  <Footprints size={16} className="shrink-0 text-[var(--gold)]" /> {label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {menuCat === "more" && !enemyTurn ? (
          <div className="border-t border-[var(--border)] bg-[var(--surface2)] px-4 py-3 sm:px-5" aria-label="Talk with someone here">
            <p className="font-display text-sm font-bold tracking-wide text-[var(--gold)]">TALK</p>
            <p className="mt-1 text-base text-[var(--text)]">Pick a person and talk to them directly. They answer in character, and both sides are written into Chronicle above. Speak your line with the microphone, or type it.</p>
            {talkableNpcs.length === 0 ? (
              <p className="mt-2 text-[var(--dim)]">Nobody is here to talk to right now. As the story moves to where people actually are, the people present appear here.</p>
            ) : (
              <>
                <div className="mt-3 flex flex-col gap-1.5" role="group" aria-label="People present to talk to">
                  {talkableNpcs.map((n) => (
                    <button key={n.id} type="button" className={`flex min-h-[48px] items-center justify-between rounded-lg border-2 px-3 py-2 text-left ${talkNpc?.id === n.id ? "border-[var(--gold)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"}`} aria-pressed={talkNpc?.id === n.id} aria-label={`Talk to ${n.name}${n.role ? `, ${n.role}` : ""}`} onClick={() => setTalkNpcId(n.id)}>
                      <span className="font-semibold text-[var(--text)]">{n.name}{n.role ? <span className="block text-xs font-normal text-[var(--dim)]">{n.role}</span> : null}</span>
                      <MessageCircle size={16} className="shrink-0 text-[var(--gold)]" />
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">Speaking as {activeChar?.name ?? "Traveller"}.</p>
                <label className={`${labelCls} mt-3`} htmlFor="talk-text">Your line</label>
                <textarea id="talk-text" className={`${inputCls} min-h-20`} {...FIELDS.talkToNpc.message} value={talkText} onChange={(e) => setTalkText(e.target.value)} placeholder={talkNpc ? `Say something to ${talkNpc.name}…` : "Say something…"} aria-label="What you say to the character" />
                {voiceNote ? <p className="mt-2 text-sm text-[var(--text)]">{voiceNote}</p> : null}
                {talkErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{talkErr}</p> : null}
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button type="button" className={`${btnCls} flex-1`} disabled={talk.isPending} aria-label={`Send your line to ${talkNpc?.name ?? "the character"}`} onClick={() => sendTalk(talkText)}>
                    <MessageCircle size={17} /> {talk.isPending ? `${talkNpc?.name ?? "They"} are replying…` : `Say it to ${talkNpc?.name ?? "them"}`}
                  </button>
                  <button type="button" className={listening ? btnCls : ghostCls} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your line with the microphone"} onClick={toggleMic} disabled={talk.isPending}>
                    <Mic size={17} /> {listening ? "Listening, tap to stop" : recognitionAvailable() ? "Speak your line" : "Voice input"}
                  </button>
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">With the microphone, your line is sent as soon as you finish speaking. Prefer typing? The text box works at any point in the conversation.</p>
              </>
            )}
          </div>
        ) : null}

        {menuCat === "more" && !enemyTurn ? (
          <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5" aria-label="Dice tray">
            <p className="font-display text-sm font-bold tracking-wide text-[var(--gold)]">DICE TRAY</p>
            <p className="mt-1 text-sm font-semibold text-[var(--dim)]">Build a roll from any dice and roll it as a free roll, logged in Chronicle and the dice log.</p>
            <div className="mt-2">
              <DiceTray characters={data.characters} audio={audio} playOwnSound embedded />
            </div>
          </div>
        ) : null}

      </div>
        </div>
      </div>
      ) : null}

      {!menuOpen ? (
      <button type="button"
        aria-label={`Open the turn menu for ${displayChar?.name ?? "your character"}`}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
        className="runic-portrait fixed bottom-[17rem] right-4 z-40 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-[var(--surface)] shadow-[var(--shadow-pop)]">
        {portraitSrc ? (
          <img src={portraitSrc} alt="" className="h-full w-full object-cover" />
        ) : displayChar ? (
          <span className="flex h-full w-full items-center justify-center bg-[var(--accent)] font-display text-lg font-bold text-[var(--on-accent)]" aria-hidden="true">{displayChar.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>
        ) : (
          <User size={26} className="text-[var(--gold)]" />
        )}
      </button>
      ) : null}
    </div>
  );
}

/* ---------------- Tappable character sheet ---------------- */

type PendingCheck = State["pendingCheck"];

// Mirrors the server's matching: does this sheet tap answer the check the DM
// is waiting on? A prompted skill check is answered by that skill or its
// ability; a prompted ability check by that ability or a skill using it;
// saving throws only ever match saving throws.
function tapMatchesPending(pending: PendingCheck, kind: string, key: string, ability: string, characterName: string): boolean {
  if (!pending) return false;
  if (pending.characterName && pending.characterName.trim().toLowerCase() !== characterName.trim().toLowerCase()) return false;
  const k = key.trim().toLowerCase();
  const rk = pending.rollKey.trim().toLowerCase();
  const ab = pending.ability.toLowerCase();
  switch (pending.kind) {
    case "ability":
      if (kind === "ability") return k === ab;
      if (kind === "skill") return ability.toLowerCase() === ab;
      return false;
    case "skill":
      if (kind === "skill") return k === rk;
      if (kind === "ability") return k === ab;
      return false;
    case "save":
      return kind === "save" && k === ab;
    case "initiative":
      return kind === "initiative";
    case "attack":
      if (kind !== "attack") return false;
      if (!rk || rk === "attack" || rk === "attack roll") return true;
      return k.includes(rk) || rk.includes(k);
    default:
      return false;
  }
}

// The character's portrait for the compact sheet header and the hub
// button: the uploaded sheet screenshot for that character, and no
// portrait at all when none exists (initials are shown instead).
// This export ships no character portrait: add your own through the
// character screenshot upload in the Space.
function portraitFor(c: Character, uploads: UploadRow[]): string | undefined {
  return uploads.find((u) => u.characterId === c.id)?.imageUrl;
}

/* ----- Collapsible sheet sections -----
   Everything on the sheet below the header and the core abilities
   lives in one of these sections. Each is one tap to open or close,
   and the open/closed choice is remembered per character in this
   browser, so the sheet reopens the way it was left. All sections
   start closed: the point is a clean sheet in play. */
type SheetSectionId = "skills" | "attacks" | "features" | "equipment" | "notes" | "experience";
const SHEET_SECTION_IDS: SheetSectionId[] = ["skills", "attacks", "features", "equipment", "notes", "experience"];

function loadSheetSections(charId: number): Record<SheetSectionId, boolean> {
  const closed: Record<SheetSectionId, boolean> = { skills: false, attacks: false, features: false, equipment: false, notes: false, experience: false };
  try {
    const raw = window.localStorage.getItem(`sheet-sections-${charId}`);
    if (!raw) return closed;
    const parsed = JSON.parse(raw) as Partial<Record<SheetSectionId, boolean>>;
    const out = { ...closed };
    for (const id of SHEET_SECTION_IDS) {
      if (typeof parsed[id] === "boolean") out[id] = parsed[id] as boolean;
    }
    return out;
  } catch {
    return closed;
  }
}
function saveSheetSections(charId: number, open: Record<SheetSectionId, boolean>) {
  try {
    window.localStorage.setItem(`sheet-sections-${charId}`, JSON.stringify(open));
  } catch { /* private mode */ }
}

function SheetSection({ domId, title, summary, open, onToggle, children }: {
  domId: string;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <button type="button" className="runic-panel flex min-h-[52px] w-full items-center gap-2 px-3 py-2 text-left"
        aria-expanded={open} aria-controls={domId}
        aria-label={`${open ? "Close" : "Open"} the ${title} section`}
        onClick={onToggle}>
        <span className="font-display runic-gold-text min-w-0 flex-1 text-sm font-bold uppercase tracking-widest">{title}</span>
        {summary ? <span className="shrink-0 text-xs font-semibold text-[var(--dim)]">{summary}</span> : null}
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-[var(--gold)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? <div id={domId} className="px-2.5 pb-3 pt-1">{children}</div> : null}
    </div>
  );
}

function CharacterSheet({ c, audio, pendingCheck, combatActive = false, portraitSrc, items = [], onOpenSettings }: { c: Character; audio: AudioPrefs; pendingCheck: PendingCheck; combatActive?: boolean; portraitSrc?: string; items?: Item[]; onOpenSettings?: () => void }) {
  const queryClient = useQueryClient();
  const [lastResult, setLastResult] = useState("");
  const [sheetErr, setSheetErr] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  // Sheet taps go through sheetRoll on the server, which knows the real
  // modifier and whether the DM is waiting on a prompted check this tap
  // answers. A matching tap is rolled with the prompt's purpose and DC and
  // the DM narrates the result; every other tap comes back as a free roll.
  const sheetRoll = useMutation({
    mutationFn: async (v: { kind: "ability" | "save" | "skill" | "initiative" | "attack"; key: string; ability?: string; label: string }) =>
      await api.sheetRoll({ characterId: c.id, kind: v.kind, key: v.key, ability: v.ability ?? "" }),
    onSuccess: (r, v) => {
      const line = `${r.roll.purpose || v.label}: ${r.roll.notation} [${r.roll.diceResults.join(", ")}]${r.roll.modifier !== 0 ? ` ${fmtMod(r.roll.modifier)}` : ""} = ${r.roll.total}${r.roll.outcomeBand ? ` · ${r.roll.outcomeBand}` : ""}`;
      setLastResult(r.matchedPrompt
        ? `${line}. That was the DM's prompted ${r.promptedLabel}, and the DM has narrated what the result means in Chronicle on the Play tab.`
        : line);
      setSheetErr("");
      if (audio.diceSoundOn) playDiceSound();
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That roll did not work."),
  });
  // Damage dice are never a check, so they stay plain free rolls.
  const damageRoll = useMutation({
    mutationFn: async (v: { notation: string; purpose: string }) => await api.rollDice({ notation: v.notation, purpose: v.purpose, characterName: c.name, free: true, mode: "normal" }),
    onSuccess: (r, v) => {
      setLastResult(`${v.purpose}: ${r.notation} [${r.diceResults.join(", ")}]${r.modifier !== 0 ? ` ${fmtMod(r.modifier)}` : ""} = ${r.total}${r.outcomeBand ? ` · ${r.outcomeBand}` : ""}`);
      setSheetErr("");
      if (audio.diceSoundOn) playDiceSound();
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That roll did not work."),
  });
  const rolling = sheetRoll.isPending || damageRoll.isPending;
  // Concentration: when a concentrating character takes damage, the sheet
  // nudges for the Constitution save that decides whether the spell holds.
  const [concNudge, setConcNudge] = useState<{ damage: number; dc: number; spell: string } | null>(null);
  const [concResult, setConcResult] = useState("");
  const hpMut = useMutation({
    mutationFn: async (delta: number) => await api.adjustHp({ id: c.id, delta }),
    onSuccess: (_r, delta) => {
      if (delta < 0 && c.play.concentratingOn) {
        const dmg = -delta;
        setConcNudge({ damage: dmg, dc: Math.max(10, Math.floor(dmg / 2)), spell: c.play.concentratingOn });
        setConcResult("");
      }
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "HP change failed."),
  });
  const setConcentrationMut = useMutation({
    mutationFn: async (spellName: string) => await api.setConcentration({ characterId: c.id, spellName }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "Concentration did not update."),
  });
  const concRoll = useMutation({
    mutationFn: async (n: { damage: number; dc: number; spell: string }) => {
      const conSave = c.saves.find((s) => s.ability === "CON");
      const mod = conSave ? conSave.modifier : modNum(c.conScore);
      const r = await api.rollDice({ notation: `1d20${mod >= 0 ? "+" : ""}${mod}`, purpose: `Concentration save for ${n.spell}`, characterName: c.name, free: true, mode: "normal" });
      return { r, n };
    },
    onSuccess: ({ r, n }) => {
      if (audio.diceSoundOn) playDiceSound();
      if (r.total >= n.dc) {
        setConcResult(`Concentration save: ${r.notation} [${r.diceResults.join(", ")}] = ${r.total} against DC ${n.dc}. ${n.spell} holds.`);
      } else {
        setConcResult(`Concentration save: ${r.notation} [${r.diceResults.join(", ")}] = ${r.total} against DC ${n.dc}. ${n.spell} is lost.`);
        setConcentrationMut.mutate("");
      }
      setConcNudge(null);
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That concentration save did not roll."),
  });

  /* ----- play aids: resources, rests, purse, conditions, prepared spells ----- */
  const [restNote, setRestNote] = useState("");
  const resourceMut = useMutation({
    mutationFn: async (v: { resourceId: number; used: number }) => await api.setResourceUsed({ characterId: c.id, resourceId: v.resourceId, used: v.used }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That resource did not update."),
  });
  const restMut = useMutation({
    mutationFn: async (kind: "short" | "long") => await api.rest({ characterId: c.id, kind }),
    onSuccess: (_r, kind) => {
      setRestNote(kind === "long"
        ? "Long rest taken: hit points back to full, spell slots and every feature restored, conditions and concentration cleared."
        : "Short rest taken: the features that return on a short rest are restored.");
      setConcNudge(null); setConcResult("");
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That rest did not save."),
  });
  const goldMut = useMutation({
    mutationFn: async (delta: number) => await api.adjustGold({ characterId: c.id, delta }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "The purse did not update."),
  });
  const coinsMut = useMutation({
    mutationFn: async (v: { gold?: number; silver?: number; copper?: number }) => await api.adjustCoins({ characterId: c.id, gold: v.gold ?? 0, silver: v.silver ?? 0, copper: v.copper ?? 0 }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "The purse did not update."),
  });
  const conditionMut = useMutation({
    mutationFn: async (v: { condition: string; active: boolean }) => await api.toggleCondition({ characterId: c.id, condition: v.condition, active: v.active }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That condition did not update."),
  });
  const preparedMut = useMutation({
    mutationFn: async (v: { spell: string; prepared: boolean }) => await api.togglePreparedSpell({ characterId: c.id, spell: v.spell, prepared: v.prepared }),
    onSuccess: invalidate,
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "Prepared spells did not update."),
  });
  const [openSpell, setOpenSpell] = useState("");
  // Iteration 2: casting from the spell cards runs through the same
  // engine as the turn menu. castPick is the spell waiting on a slot
  // choice; castNote shows the ledger line the last spend wrote.
  const [castPick, setCastPick] = useState("");
  const [castNote, setCastNote] = useState("");
  const castMut = useMutation({
    mutationFn: async (v: { spellName: string; slotLevel: number | null; ritual: boolean }) =>
      await api.castSpell({ characterId: c.id, spellName: v.spellName, slotLevel: v.slotLevel, ritual: v.ritual }),
    onSuccess: (r) => { setCastNote(r.ledger); setCastPick(""); setSheetErr(""); invalidate(); },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That spell did not cast."),
  });
  const featureUseMut = useMutation({
    mutationFn: async (v: { resourceId: number }) => await api.useFeature({ characterId: c.id, resourceId: v.resourceId, narrateText: "" }),
    onSuccess: (r) => { setCastNote(r.ledger); setSheetErr(""); invalidate(); },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That feature did not work."),
  });
  /* ----- XP and levelling -----
     The header shows the total and the climb to the next threshold
     at all times. When the total crosses a threshold, a level up is
     flagged as waiting: nothing changes until the player opens the
     level up panel, reads the whole plan the server previewed, and
     confirms it. The Experience section below holds the XP ledger
     lines and the award form the DM's smaller awards are written
     through. */
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [asiChoice, setAsiChoice] = useState("");
  const [spellConfirm, setSpellConfirm] = useState("");
  const [levelUpDone, setLevelUpDone] = useState("");
  const levelUpPreview = useMutation({
    mutationFn: async () => await api.previewLevelUp({ characterId: c.id }),
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "The level up plan did not load."),
  });
  const levelUpApply = useMutation({
    mutationFn: async () => await api.applyLevelUp({ characterId: c.id, asiChoice: asiChoice.trim(), spellConfirmation: spellConfirm.trim() }),
    onSuccess: (r) => {
      setLevelUpDone(`Level ${r.newLevel} taken: the Hit Die came up ${r.hitDieRoll}, +${r.hpGain} HP, now ${r.hpCurrent}/${r.hpMax}. ${r.proficiencyChanged ? `Proficiency bonus is now +${r.proficiencyBonus}.` : `Proficiency bonus stays at +${r.proficiencyBonus}.`} The full change is written in Chronicle's ledger.`);
      setLevelUpOpen(false);
      setAsiChoice(""); setSpellConfirm("");
      setSheetErr("");
      invalidate();
    },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "The level up did not apply. Nothing was changed."),
  });
  const openLevelUp = () => {
    setLevelUpDone("");
    setLevelUpOpen(true);
    levelUpPreview.mutate();
  };
  const [xpType, setXpType] = useState<"challenge" | "innovation" | "discovery" | "creative_first_use" | "story" | "correction">("story");
  const [xpAmount, setXpAmount] = useState("");
  const [xpDifficulty, setXpDifficulty] = useState<"easy" | "medium" | "hard" | "deadly">("medium");
  const [xpSource, setXpSource] = useState("");
  const [xpNote, setXpNote] = useState("");
  const xpAward = useMutation({
    mutationFn: async () => await api.awardXp({
      characterId: c.id,
      type: xpType,
      amount: xpAmount.trim() === "" ? undefined : Number(xpAmount),
      difficulty: xpType === "challenge" ? xpDifficulty : undefined,
      source: xpSource.trim(),
    }),
    onSuccess: (r) => { setXpNote(r.line.replace(/^Ledger: /, "")); setXpSource(""); setXpAmount(""); setSheetErr(""); invalidate(); },
    onError: (e) => setSheetErr(e instanceof Error ? e.message : "That XP award did not go through."),
  });
  const xpSpan = c.xpNext !== null ? Math.max(1, c.xpNext - c.xpFloor) : 0;
  const xpIntoLevel = Math.max(0, c.xpTotal - c.xpFloor);
  const xpPct = c.xpNext !== null ? Math.max(0, Math.min(100, Math.round((xpIntoLevel / xpSpan) * 100))) : 100;
  const [conditionPick, setConditionPick] = useState(CONDITIONS[0]?.name ?? "Blinded");
  // D&D Beyond style header (8 Dec 2026): the rest buttons and the
  // condition picker live behind the utility row under the stat band,
  // the way the Beyond sheet keeps them behind its rest and Conditions
  // buttons, and the abilities switch between the ornate plaque grid
  // and a compact view from the section bar, like its grid/list toggle.
  const [restOpen, setRestOpen] = useState(false);
  const [condOpen, setCondOpen] = useState(false);
  const [abilityView, setAbilityView] = useState<"plaques" | "compact">("plaques");
  const spellEntries = parseSpellList(c.spells);
  const prepLimit = /cleric/i.test(c.charClass) ? Math.max(1, modNum(c.wisScore) + c.level) : null;
  const preparedCount = spellEntries.filter((s) => s.group !== "Cantrip" && !s.alwaysPrepared && c.play.preparedSpells.includes(s.name)).length;

  /* ----- collapsible sections: state, memory and the prompted-check
     auto-open. Only a manual tap writes the remembered choice. ----- */
  const [openSections, setOpenSections] = useState<Record<SheetSectionId, boolean>>(() => loadSheetSections(c.id));
  useEffect(() => { setOpenSections(loadSheetSections(c.id)); }, [c.id]);
  const toggleSection = (id: SheetSectionId) => {
    setOpenSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveSheetSections(c.id, next);
      return next;
    });
  };
  // When the DM is waiting on a roll, open the section holding the
  // matching badge so its gold highlight is never hidden behind a
  // closed section. This only ever opens, never closes, and does not
  // overwrite the remembered choices.
  const promptSig = pendingCheck ? `${pendingCheck.label}|${pendingCheck.kind}|${pendingCheck.rollKey}|${pendingCheck.characterName}` : "";
  const promptSigRef = useRef("");
  useEffect(() => {
    if (!pendingCheck || !promptSig || promptSig === promptSigRef.current) return;
    promptSigRef.current = promptSig;
    const skillHit = c.skillRolls.some((s) => tapMatchesPending(pendingCheck, "skill", s.name, s.ability, c.name));
    const attackHit = c.attacks.some((a) => tapMatchesPending(pendingCheck, "attack", a.name, "", c.name))
      || tapMatchesPending(pendingCheck, "attack", "Spell attack", "", c.name);
    if (skillHit) setOpenSections((prev) => (prev.skills ? prev : { ...prev, skills: true }));
    if (attackHit) setOpenSections((prev) => (prev.attacks ? prev : { ...prev, attacks: true }));
  }, [pendingCheck, promptSig, c]);
  const packItems = items.filter((it) => it.quantity > 0 && (it.ownerCharacterId === null || it.ownerCharacterId === undefined || it.ownerCharacterId === c.id));

  const rollBtn = "rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)] text-[var(--text)] hover:border-[var(--gold)] disabled:opacity-60";
  const promptedBtn = "border-[var(--gold)] ring-2 ring-[var(--gold)]";
  const btnFor = (kind: string, key: string, ability = "") => tapMatchesPending(pendingCheck, kind, key, ability, c.name) ? `${rollBtn} ${promptedBtn}` : rollBtn;
  const promptedSuffix = (kind: string, key: string, ability = "") => tapMatchesPending(pendingCheck, kind, key, ability, c.name) ? ". This is the roll the DM is waiting for: tapping it rolls the prompted check and the DM narrates the result" : "";
  const scores: [string, number][] = [["STR", c.strScore], ["DEX", c.dexScore], ["CON", c.conScore], ["INT", c.intScore], ["WIS", c.wisScore], ["CHA", c.chaScore]];
  const hpPct = c.hpMax > 0 ? Math.max(0, Math.min(100, Math.round((c.hpCurrent / c.hpMax) * 100))) : 0;
  // Proficiency bonus by level from the SRD table (levels 1-4 +2,
  // rising every four levels); shown under the portrait where the
  // Beyond sheet puts its inspiration marker.
  const profBonus = Math.floor((c.level - 1) / 4) + 2;
  const passive = (name: string) => {
    const s = c.skillRolls.find((k) => k.name === name);
    return s ? 10 + s.modifier : null;
  };
  const dot = (proficient: boolean) => (
    <>
      <span aria-hidden="true" className={`runic-pip ${proficient ? "runic-pip-on" : "runic-pip-off"}`} style={{ width: 9, height: 9 }} />
      <span className="sr-only">{proficient ? "proficient" : "not proficient"}</span>
    </>
  );

  const slotRows = c.resources.filter((r) => r.kind === "slots");
  const initials = c.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  const headCls = "font-display runic-gold-text mt-3 text-xs font-bold uppercase tracking-widest";

  return (
    <div className="mt-2">
      {pendingCheck ? (
        <div className="mb-2 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] px-3 py-2">
          <p className="text-sm leading-relaxed text-[var(--text)]">
            <strong>The DM is waiting for a roll:</strong> {pendingCheck.label}
            {pendingCheck.dc !== null ? <>, DC {pendingCheck.dc}</> : null}
            {pendingCheck.characterName ? <> from {pendingCheck.characterName}</> : null}
            . Tap the matching badge below, highlighted in gold.
          </p>
        </div>
      ) : null}
      {/* D&D Beyond style header (user request, 8 Dec 2026, matching
          the Beyond app sheet he photographed): the name centred over
          the sheet, then one stat band: armour class in a shield,
          initiative in a pentagon, the portrait in a square frame in
          the middle with the proficiency bonus under it, and hit
          points in their own dark box on the right. The heal and
          damage steppers sit in a right-aligned row under the band,
          and below them the Beyond utility row: a rest button, a
          settings gear and a wide Conditions button, each opening its
          controls in place. Slots, XP, conditions and the purse stay
          in the header under that row, as before. */}
      <div className="rounded-lg runic-panel bg-[var(--surface2)] px-3 py-3">
        <p className="font-display runic-gold-text text-center text-xl font-bold leading-tight">{c.name}</p>
        <p className="mt-0.5 text-center text-sm font-semibold text-[var(--dim)]">{c.species} {c.charClass} · Level {c.level}</p>
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="flex w-14 shrink-0 flex-col items-center" aria-label={`Armour class ${c.armorClass}`}>
            <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--dim)]">Armour</span>
            <span className="relative mt-0.5 flex h-12 w-11 items-center justify-center" aria-hidden="true">
              <Shield size={44} strokeWidth={1.25} className="absolute inset-0 m-auto text-[var(--gold)]" />
              <span className="font-display relative text-xl font-bold text-[var(--text)]">{c.armorClass}</span>
            </span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--dim)]">Class</span>
          </div>
          <button type="button" disabled={rolling}
            className={`flex w-14 shrink-0 flex-col items-center rounded-lg disabled:opacity-60 ${tapMatchesPending(pendingCheck, "initiative", "Initiative", "", c.name) ? promptedBtn : ""}`}
            aria-label={`Roll initiative for ${c.name}, modifier ${fmtMod(modNum(c.dexScore))}${promptedSuffix("initiative", "Initiative")}`}
            onClick={() => sheetRoll.mutate({ kind: "initiative", key: "Initiative", label: "Initiative" })}>
            <span className="relative flex h-12 w-12 items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full">
                <polygon points="24,2 46,16 46,46 2,46 2,16" fill="#10141b" stroke="var(--gold-dark)" strokeWidth="1.5" />
              </svg>
              <span className="font-display relative text-lg font-bold text-[var(--text)]">{fmtMod(modNum(c.dexScore))}</span>
            </span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-[var(--dim)]">Initiative</span>
          </button>
          <div className="flex shrink-0 flex-col items-center">
            {portraitSrc ? (
              <img src={portraitSrc} alt={`Portrait of ${c.name}`} className="runic-portrait h-16 w-16 rounded-xl border-2 object-cover" />
            ) : (
              <span className="runic-btn-primary runic-portrait flex h-16 w-16 items-center justify-center rounded-xl border-2 font-display text-lg font-bold" aria-hidden="true">{initials}</span>
            )}
            <span className="mt-1 text-[9px] font-bold uppercase tracking-widest text-[var(--dim)]">Proficiency</span>
            <span className="font-display text-sm font-bold leading-tight text-[var(--text)]">{fmtMod(profBonus)}</span>
          </div>
          <div className="min-w-[100px] flex-1 rounded-lg border border-[var(--border)] bg-[#0b0e13] px-2.5 py-2 shadow-[inset_0_2px_6px_rgb(0_0_0/0.6)]">
            <span className="block text-center text-[9px] font-bold uppercase tracking-widest text-[var(--dim)]">Hit Points</span>
            <span className="font-display block text-center text-xl font-bold leading-tight text-[var(--text)]">{c.hpCurrent}/{c.hpMax}</span>
            <span className="runic-hp-track mt-1 block h-1.5 overflow-hidden rounded-full" role="img" aria-label={`Hit points ${c.hpCurrent} of ${c.hpMax}`}>
              <span className="runic-hp-fill block h-full" style={{ width: `${hpPct}%` }} />
            </span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-end gap-1.5">
          {([-5, -1, 1, 5] as const).map((d) => (
            <button key={d} type="button" className="min-h-[44px] min-w-[48px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm font-semibold text-[var(--text)]"
              aria-label={`${d > 0 ? "Heal" : "Damage"} ${c.name} by ${Math.abs(d)} hit points`} onClick={() => hpMut.mutate(d)}>
              {d > 0 ? `+${d}` : d}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">
          <button type="button" className="runic-tile flex min-h-[48px] w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--gold)]"
            aria-expanded={restOpen} aria-label={restOpen ? "Close the rest buttons" : "Open the rest buttons: short rest and long rest"}
            onClick={() => setRestOpen((o) => !o)}>
            <Flame size={20} />
          </button>
          {onOpenSettings ? (
            <button type="button" className="runic-tile flex min-h-[48px] w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--gold)]"
              aria-label="Open Settings: ambience, dice sounds and volume"
              onClick={onOpenSettings}>
              <Settings size={20} />
            </button>
          ) : null}
          <button type="button" className="runic-tile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-bold uppercase tracking-widest text-[var(--text)]"
            aria-expanded={condOpen}
            aria-label={condOpen ? "Close the condition picker" : `Open the condition picker${c.play.conditions.length > 0 ? `, ${c.play.conditions.length} condition${c.play.conditions.length === 1 ? "" : "s"} active` : ""}`}
            onClick={() => setCondOpen((o) => !o)}>
            Conditions
            {c.play.conditions.length > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--danger-bright)] px-1 text-[11px] font-bold text-white" aria-hidden="true">{c.play.conditions.length}</span>
            ) : null}
          </button>
        </div>
        {restOpen ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={ghostCls} disabled={restMut.isPending} aria-label={`Take a short rest for ${c.name}`}
              onClick={() => restMut.mutate("short")}>
              <Hourglass size={15} /> Short rest
            </button>
            <button type="button" className={ghostCls} disabled={restMut.isPending} aria-label={`Take a long rest for ${c.name}`}
              onClick={() => restMut.mutate("long")}>
              <Moon size={15} /> Long rest
            </button>
          </div>
        ) : null}
        {restNote ? <p className="mt-2 text-sm text-[var(--dim)]">{restNote}</p> : null}
        {slotRows.length > 0 || c.play.concentratingOn ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Spell slots summary">
            {slotRows.map((r) => {
              const remaining = r.maxUses - r.used;
              return (
                <span key={r.id} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
                  {r.name.replace(" spell slots", "")}
                  <span className="inline-flex gap-1">
                    {Array.from({ length: r.maxUses }, (_, j) => (
                      <span key={j} className={`runic-pip ${j < remaining ? "runic-pip-on" : "runic-pip-off"}`} aria-hidden="true" />
                    ))}
                  </span>
                  <span className="text-[var(--dim)]">{remaining}/{r.maxUses}</span>
                </span>
              );
            })}
            {c.play.concentratingOn ? <span className={chipCls}><Sparkles size={12} /> {c.play.concentratingOn}</span> : null}
          </div>
        ) : null}
        {/* XP lives in the header too: the total, the climb to the
            next threshold, and the level up flag are always visible.
            Crossing a threshold changes nothing by itself: the level
            up waits here until the player takes it at a pause. */}
        <div className="mt-2" aria-label={`Experience points for ${c.name}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold text-[var(--text)]">{c.xpTotal.toLocaleString()} XP</span>
            <span className="runic-hp-track h-2.5 flex-1 overflow-hidden rounded-full" role="img" aria-label={c.xpNext !== null ? `Progress to level ${c.level + 1}: ${xpIntoLevel} of ${xpSpan} XP` : "Level 20, the top of the table"}>
              <span className="block h-full rounded-full" style={{ width: `${xpPct}%`, background: "linear-gradient(180deg, #f6d78b 0%, #d9a94f 55%, #8a6224 100%)" }} />
            </span>
            {c.xpNext !== null ? (
              <span className="text-xs font-semibold text-[var(--dim)]">{(c.xpNext - c.xpTotal).toLocaleString()} XP to level {c.level + 1}</span>
            ) : (
              <span className="text-xs font-semibold text-[var(--dim)]">Level 20, the top of the table</span>
            )}
          </div>
          {c.xpLevelUpReady ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface)] px-3 py-2">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--text)]">
                <strong>Level {c.level + 1} is waiting.</strong> Nothing has changed yet. Take the level up at a pause, when you are ready: the plan shows every change before anything is written.
              </p>
              <button type="button" className={btnCls} aria-label={`Review the level up to level ${c.level + 1} for ${c.name}`} onClick={openLevelUp}>
                <Sparkles size={16} /> Level up
              </button>
            </div>
          ) : null}
          {levelUpDone ? <p className="mt-2 rounded-lg border border-dashed border-[var(--gold)] p-3 text-base text-[var(--text)]" aria-live="polite">{levelUpDone}</p> : null}
          {levelUpOpen ? (
            <div className="mt-2 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface)] p-3" aria-label={`Level up plan for ${c.name}`}>
              {levelUpPreview.isPending ? <p className="text-base text-[var(--text)]">Reading the plan from the SRD Cleric table…</p> : null}
              {levelUpPreview.data ? (() => {
                const p = levelUpPreview.data;
                return (
                  <div className="flex flex-col gap-2">
                    <p className="font-display runic-gold-text text-base font-bold">Level {p.currentLevel} to level {p.newLevel} · {p.xpTotal.toLocaleString()} XP</p>
                    <ol className="list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed text-[var(--text)] flex">
                      <li><strong>Hit Points:</strong> roll 1d{p.hitDie} through the dice log, {p.conModifier >= 0 ? "+" : ""}{p.conModifier} Constitution{p.toughnessBonus ? `, +${p.toughnessBonus} Dwarven Toughness` : ""}: +{p.hpGainMin} to +{p.hpGainMax} HP, added to both maximum and current HP.</li>
                      {p.isCleric ? <li><strong>Spell slots:</strong> {p.slotChanges.length > 0 ? p.slotChanges.map((s) => `${s.from} to ${s.to} ${s.spellLevel === 1 ? "1st" : s.spellLevel === 2 ? "2nd" : s.spellLevel === 3 ? "3rd" : `${s.spellLevel}th`} level`).join(", ") : "no change"}. Slots after: {p.slotSummaryAfter}. Spent counts are kept.</li> : null}
                      {p.channelDivinity ? <li><strong>Channel Divinity:</strong> {p.channelDivinity.from} to {p.channelDivinity.to} per short rest.</li> : null}
                      <li><strong>New features:</strong> {p.newFeatures.length > 0 ? p.newFeatures.join(", ") : "none at this level"}.</li>
                      <li><strong>Proficiency bonus:</strong> {p.proficiencyChanged ? `rises from +${p.proficiencyFrom} to +${p.proficiencyTo}` : `stays at +${p.proficiencyTo}. It changes only at levels 5, 9, 13 and 17, and this is not one of them`}.</li>
                      {p.preparationCount !== null ? <li><strong>Spells:</strong> at level {p.newLevel} you prepare {p.preparationCount} spells (Wisdom modifier + level), plus always-prepared domain spells. Confirm your preparation below, then set the stars in Attacks and spells.</li> : null}
                    </ol>
                    {p.asiRequired ? (
                      <div>
                        <label className={labelCls} htmlFor={`asi-${c.id}`}>Ability Score Improvement or feat choice for level {p.newLevel}</label>
                        <input id={`asi-${c.id}`} className={inputCls} {...FIELDS.applyLevelUp.asiChoice} value={asiChoice} onChange={(e) => setAsiChoice(e.target.value)} placeholder="For example: Wisdom +2, or the War Caster feat" />
                      </div>
                    ) : null}
                    <div>
                      <label className={labelCls} htmlFor={`spell-confirm-${c.id}`}>Spells and preparations (optional note, written into the ledger line)</label>
                      <input id={`spell-confirm-${c.id}`} className={inputCls} {...FIELDS.applyLevelUp.spellConfirmation} value={spellConfirm} onChange={(e) => setSpellConfirm(e.target.value)} placeholder="For example: Preparing Bless, Cure Wounds and Spiritual Weapon" />
                    </div>
                    <p className="text-sm text-[var(--dim)]">Confirming applies every step at once: the Hit Die roll, the HP, the level, the slots and the notes. If any step fails, none of it applies.</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={btnCls} disabled={levelUpApply.isPending || (p.asiRequired && !asiChoice.trim())}
                        aria-label={`Confirm the level up to level ${p.newLevel} for ${c.name}: roll the Hit Die and apply every change`}
                        onClick={() => levelUpApply.mutate()}>
                        {levelUpApply.isPending ? "Levelling…" : `Confirm level ${p.newLevel}`}
                      </button>
                      <button type="button" className={ghostCls} aria-label="Not now: close the level up plan without changing anything" onClick={() => setLevelUpOpen(false)}>
                        Not now
                      </button>
                    </div>
                    {p.asiRequired && !asiChoice.trim() ? <p className="text-sm font-semibold text-[var(--accent)]">This level needs the Ability Score Improvement or feat choice written in before it can be confirmed.</p> : null}
                  </div>
                );
              })() : null}
              {levelUpPreview.isError ? <p className="text-sm font-semibold text-[var(--accent)]">The plan did not load. Close this and tap Level up again.</p> : null}
            </div>
          ) : null}
        </div>
        {/* Active conditions and the coin purse are part of the
            header and stay visible at all times: what is wrong with
            you and what coin you are carrying should never sit behind
            a section. Only the picker for adding one sits behind the
            Conditions button in the utility row above. */}
        {c.play.conditions.length > 0 ? (
          <div className="mt-2 flex flex-col gap-1.5">
            {c.play.conditions.map((name) => {
              const info = CONDITION_INFO(name);
              return (
                <div key={name} className="rounded-lg border border-[var(--accent)] bg-[var(--surface)] px-3 py-2">
                  <p className="flex items-center gap-2">
                    <span className="flex-1 font-semibold text-[var(--text)]">{name}</span>
                    <button type="button" className="flex min-h-[44px] w-11 items-center justify-center rounded-md text-[var(--accent)]"
                      aria-label={`Remove the ${name} condition from ${c.name}`}
                      onClick={() => conditionMut.mutate({ condition: name, active: false })}>
                      <X size={16} />
                    </button>
                  </p>
                  {info ? <p className="text-sm leading-relaxed text-[var(--dim)]">{info}</p> : null}
                </div>
              );
            })}
          </div>
        ) : null}
        {condOpen ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className={labelCls} htmlFor={`condition-pick-${c.id}`} style={{ marginBottom: 0 }}>Add a condition</label>
          <select id={`condition-pick-${c.id}`} className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-base text-[var(--text)]"
            value={conditionPick} onChange={(e) => setConditionPick(e.target.value)} aria-label="Condition to add">
            {CONDITIONS.filter((x) => !c.play.conditions.includes(x.name)).map((x) => (
              <option key={x.name} value={x.name}>{x.name}</option>
            ))}
          </select>
          <button type="button" className={ghostCls} disabled={conditionMut.isPending || c.play.conditions.includes(conditionPick)}
            aria-label={`Add the ${conditionPick} condition to ${c.name}`}
            onClick={() => conditionMut.mutate({ condition: conditionPick, active: true })}>
            <Plus size={15} /> Add
          </button>
        </div>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2" aria-label={`Coin purse for ${c.name}`}>
          <span className="mr-1 inline-flex items-center gap-1.5 font-semibold text-[var(--text)]"><Coins size={16} className="text-[var(--gold)]" /> Coin purse</span>
          {([-10, -1] as const).map((d) => (
            <button key={d} type="button" className={`${rollBtn} min-h-[44px] px-2.5 py-1.5 font-semibold`} disabled={goldMut.isPending || c.play.gold * 100 + c.play.silver * 10 + c.play.copper + d * 100 < 0}
              aria-label={`Spend ${Math.abs(d)} gold pieces from ${c.name}'s purse`}
              onClick={() => goldMut.mutate(d)}>{d}</button>
          ))}
          <span className="font-display px-1 text-lg font-bold text-[var(--text)]">{c.play.gold} GP</span>
          {([1, 10] as const).map((d) => (
            <button key={d} type="button" className={`${rollBtn} min-h-[44px] px-2.5 py-1.5 font-semibold`} disabled={goldMut.isPending}
              aria-label={`Add ${d} gold pieces to ${c.name}'s purse`}
              onClick={() => goldMut.mutate(d)}>+{d}</button>
          ))}
          {([
            { key: "silver", label: "SP", value: c.play.silver, unit: 10, word: "silver" },
            { key: "copper", label: "CP", value: c.play.copper, unit: 1, word: "copper" },
          ] as const).map((den) => (
            <span key={den.key} className="inline-flex items-center gap-1.5">
              <button type="button" className={`${rollBtn} min-h-[44px] px-2.5 py-1.5 font-semibold`} disabled={coinsMut.isPending || c.play.gold * 100 + c.play.silver * 10 + c.play.copper < den.unit}
                aria-label={`Spend 1 ${den.word} piece from ${c.name}'s purse`}
                onClick={() => coinsMut.mutate({ [den.key]: -1 })}>-1</button>
              <span className="font-display px-0.5 text-lg font-bold text-[var(--text)]">{den.value} {den.label}</span>
              <button type="button" className={`${rollBtn} min-h-[44px] px-2.5 py-1.5 font-semibold`} disabled={coinsMut.isPending}
                aria-label={`Add 1 ${den.word} piece to ${c.name}'s purse`}
                onClick={() => coinsMut.mutate({ [den.key]: 1 })}>+1</button>
            </span>
          ))}
        </div>
      </div>

      {concNudge ? (
        <div className="mt-3 rounded-lg border-2 border-[var(--gold)] bg-[var(--surface2)] p-3" role="alert">
          <p className="text-base leading-relaxed text-[var(--text)]">
            <strong>Concentration check:</strong> {c.name} took {concNudge.damage} damage while concentrating on {concNudge.spell}. Roll a Constitution save, DC {concNudge.dc} (10, or half the damage if that is higher), or the spell ends.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnCls} disabled={concRoll.isPending}
              aria-label={`Roll the concentration save for ${concNudge.spell}, DC ${concNudge.dc}`}
              onClick={() => concRoll.mutate(concNudge)}>
              <Dices size={16} /> {concRoll.isPending ? "Rolling…" : `Roll CON save, DC ${concNudge.dc}`}
            </button>
            <button type="button" className={ghostCls} aria-label="Dismiss the concentration reminder"
              onClick={() => setConcNudge(null)}>
              Not now
            </button>
          </div>
        </div>
      ) : null}
      {concResult ? (
        <p className="mt-3 rounded-lg border border-dashed border-[var(--gold)] p-3 text-base text-[var(--text)]">{concResult}</p>
      ) : null}

      {/* The Beyond section bar: one titled bar over abilities, saves
          and senses together, with its grid and list toggle on the
          right switching the abilities between the ornate plaques and
          the compact tiles. */}
      <div className="runic-header mt-4 flex min-h-[48px] items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-1">
        <Eye size={18} className="shrink-0 text-[var(--gold)]" aria-hidden="true" />
        <h4 className="min-w-0 flex-1 text-sm font-bold text-[var(--text)] sm:text-base">Abilities, Saves, Senses</h4>
        <div className="flex shrink-0 overflow-hidden rounded-md border border-[var(--border)]" role="group" aria-label="Ability display style">
          <button type="button" className={`flex min-h-[44px] w-11 items-center justify-center ${abilityView === "plaques" ? "bg-[var(--danger-bright)] text-white" : "bg-[var(--surface)] text-[var(--dim)]"}`}
            aria-pressed={abilityView === "plaques"} aria-label="Show the abilities as plaques"
            onClick={() => setAbilityView("plaques")}>
            <LayoutGrid size={17} />
          </button>
          <button type="button" className={`flex min-h-[44px] w-11 items-center justify-center ${abilityView === "compact" ? "bg-[var(--danger-bright)] text-white" : "bg-[var(--surface)] text-[var(--dim)]"}`}
            aria-pressed={abilityView === "compact"} aria-label="Show the abilities in the compact view"
            onClick={() => setAbilityView("compact")}>
            <List size={17} />
          </button>
        </div>
      </div>

      {abilityView === "plaques" ? (
        <div className="mt-1 flex flex-wrap justify-center gap-x-2 gap-y-5 px-0.5 pb-2.5 pt-2">
          {scores.map(([ab, score]) => (
            <button key={ab} type="button" disabled={rolling}
              className={`ddb-plaque ${tapMatchesPending(pendingCheck, "ability", ab, "", c.name) ? "ddb-plaque-prompted" : ""}`}
              aria-label={`Roll ${ABILITY_FULL[ab] ?? ab} check for ${c.name}, modifier ${fmtMod(modNum(score))}${promptedSuffix("ability", ab)}`}
              onClick={() => sheetRoll.mutate({ kind: "ability", key: ab, label: `${ABILITY_FULL[ab] ?? ab} check` })}>
              <span className="ddb-plaque-name">{ABILITY_FULL[ab] ?? ab}</span>
              <span className="ddb-plaque-mod">{fmtMod(modNum(score))}</span>
              <span className="ddb-plaque-score">{score}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {scores.map(([ab, score]) => (
            <button key={ab} type="button" className={`${btnFor("ability", ab)} px-1 py-1.5 text-center`} disabled={rolling}
              aria-label={`Roll ${ABILITY_FULL[ab] ?? ab} check for ${c.name}, modifier ${fmtMod(modNum(score))}${promptedSuffix("ability", ab)}`}
              onClick={() => sheetRoll.mutate({ kind: "ability", key: ab, label: `${ABILITY_FULL[ab] ?? ab} check` })}>
              <span className="block text-[10px] font-bold tracking-wide text-[var(--dim)]">{ab}</span>
              <span className="font-display block text-xl font-bold leading-tight">{fmtMod(modNum(score))}</span>
              <span className="block text-[11px] leading-tight text-[var(--dim)]">{score}</span>
            </button>
          ))}
        </div>
      )}

      {/* Saving throws and senses as Beyond pill rows, side by side
          where the sheet is wide enough: a proficiency gem and the
          name on the save pills with the modifier in an oval cap at
          the right end, the value in the cap at the left end of the
          sense pills. The passives and the spell numbers moved here
          from the Skills section: senses are always on show, like
          Beyond, never behind a section tap. */}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="font-display text-base font-bold text-[var(--text)]">Saving Throws</h4>
          <div className="mt-2 flex flex-col gap-2">
            {c.saves.map((s) => (
              <button key={s.ability} type="button" disabled={rolling}
                className={`ddb-pill ${tapMatchesPending(pendingCheck, "save", s.ability, "", c.name) ? "ddb-pill-prompted" : ""}`}
                aria-label={`Roll ${ABILITY_FULL[s.ability] ?? s.ability} saving throw for ${c.name}, modifier ${fmtMod(s.modifier)}${s.proficient ? ", proficient" : ""}${promptedSuffix("save", s.ability)}`}
                onClick={() => sheetRoll.mutate({ kind: "save", key: s.ability, label: `${ABILITY_FULL[s.ability] ?? s.ability} saving throw` })}>
                {dot(s.proficient)}
                <span className="min-w-0 flex-1 truncate text-left text-sm font-bold uppercase tracking-wide">{ABILITY_FULL[s.ability] ?? s.ability}</span>
                <span className="ddb-pill-cap">{fmtMod(s.modifier)}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <h4 className="font-display text-base font-bold text-[var(--text)]">Senses</h4>
          <div className="mt-2 flex flex-col gap-2">
            {(["Perception", "Investigation", "Insight"] as const).map((n) => {
              const p = passive(n);
              return p !== null ? (
                <div key={n} className="ddb-pill ddb-pill-static">
                  <span className="ddb-pill-cap">{p}</span>
                  <span className="min-w-0 flex-1 truncate text-left text-sm font-bold uppercase tracking-wide">Passive {n}</span>
                </div>
              ) : null;
            })}
            {c.spellSaveDc !== null ? (
              <div className="ddb-pill ddb-pill-static">
                <span className="ddb-pill-cap">{c.spellSaveDc}</span>
                <span className="min-w-0 flex-1 truncate text-left text-sm font-bold uppercase tracking-wide">Spell Save DC</span>
              </div>
            ) : null}
            {c.spellAttack !== null ? (
              <div className="ddb-pill ddb-pill-static">
                <span className="ddb-pill-cap">{fmtMod(c.spellAttack)}</span>
                <span className="min-w-0 flex-1 truncate text-left text-sm font-bold uppercase tracking-wide">Spell Attack Bonus</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <SheetSection domId={`sheet-sec-${c.id}-skills`} title="Skills" summary={`${c.skillRolls.length} skills`}
        open={openSections.skills} onToggle={() => toggleSection("skills")}>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {c.skillRolls.map((s) => (
          <button key={s.name} type="button" className={`${btnFor("skill", s.name, s.ability)} flex min-h-[44px] items-center gap-1.5 px-2 py-1.5`} disabled={rolling}
            aria-label={`Roll ${s.name} check for ${c.name}, modifier ${fmtMod(s.modifier)}${s.proficient ? ", proficient" : ""}${promptedSuffix("skill", s.name, s.ability)}`}
            onClick={() => sheetRoll.mutate({ kind: "skill", key: s.name, ability: s.ability, label: `${s.name} check` })}>
            {dot(s.proficient)}
            <span className="min-w-0 flex-1 text-left text-[13px] font-semibold leading-tight">{s.name}</span>
            <span className="font-display text-base font-bold">{fmtMod(s.modifier)}</span>
          </button>
        ))}
      </div>

      {c.skills ? <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]"><strong className="text-[var(--text)]">As written on the sheet:</strong> {c.skills}</p> : null}
      </SheetSection>

      {c.attacks.length > 0 || c.spellAttack !== null || spellEntries.length > 0 ? (
      <SheetSection domId={`sheet-sec-${c.id}-attacks`} title="Attacks and spells" summary={`${c.attacks.length + (c.spellAttack !== null ? 1 : 0)} attacks · ${spellEntries.length} spells`}
        open={openSections.attacks} onToggle={() => toggleSection("attacks")}>
      {c.attacks.length > 0 || c.spellAttack !== null ? (
        <>
          <h4 className={headCls}>Attacks</h4>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {c.attacks.map((a) => (
              <div key={a.name} className="flex gap-1.5">
                <button type="button" className={`${btnFor("attack", a.name)} flex min-h-[44px] flex-1 items-center justify-between px-3 py-2`} disabled={rolling}
                  aria-label={`Roll ${a.name} attack for ${c.name}, ${fmtMod(a.toHit)} to hit${promptedSuffix("attack", a.name)}`}
                  onClick={() => sheetRoll.mutate({ kind: "attack", key: a.name, label: `${a.name} attack` })}>
                  <span className="font-semibold">{a.name}</span>
                  <span className="font-display text-lg font-bold">{fmtMod(a.toHit)} to hit</span>
                </button>
                {/d\d+/.test(a.damage) ? (
                  <button type="button" className={`${rollBtn} min-h-[44px] px-3 py-2 font-semibold`} disabled={rolling}
                    aria-label={`Roll ${a.name} damage, ${a.damage}`}
                    onClick={() => damageRoll.mutate({ notation: a.damage, purpose: `${a.name} damage` })}>
                    {a.damage} damage
                  </button>
                ) : (
                  <span className="flex min-h-[44px] items-center rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2 font-semibold text-[var(--text)]">{a.damage} damage</span>
                )}
              </div>
            ))}
            {c.spellAttack !== null ? (
              <button type="button" className={`${btnFor("attack", "Spell attack")} flex min-h-[44px] items-center justify-between px-3 py-2`} disabled={rolling}
                aria-label={`Roll a spell attack for ${c.name}, modifier ${fmtMod(c.spellAttack)}${promptedSuffix("attack", "Spell attack")}`}
                onClick={() => sheetRoll.mutate({ kind: "attack", key: "Spell attack", label: "Spell attack" })}>
                <span className="font-semibold">Spell attack</span>
                <span className="font-display text-lg font-bold">{fmtMod(c.spellAttack)} to hit</span>
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {spellEntries.length > 0 ? (
        <>
          <h4 className={headCls}>Spells · tap a name for its card</h4>
          {prepLimit !== null ? (
            <p className="mt-1 text-xs text-[var(--dim)]">Prepared: {preparedCount} of {prepLimit}. Domain spells are always prepared. Tap the star to change.</p>
          ) : null}
          <div className="mt-1.5 flex flex-col gap-1">
            {spellEntries.map((s) => {
              const card = SPELL_CARDS[s.name];
              const open = openSpell === s.name;
              const prepared = c.play.preparedSpells.includes(s.name);
              const concentrating = c.play.concentratingOn === s.name;
              return (
                <div key={s.name} className="overflow-hidden rounded-lg runic-tile border border-[var(--border)] bg-[var(--surface2)]">
                  <div className="flex items-center gap-1 px-1.5">
                    {s.group === "Cantrip" ? (
                      <span className="w-11 shrink-0 text-center text-[10px] font-bold tracking-wide text-[var(--dim)]">CANTRIP</span>
                    ) : s.alwaysPrepared ? (
                      <span className="w-11 shrink-0 text-center text-[10px] font-bold tracking-wide text-[var(--dim)]">ALWAYS</span>
                    ) : (
                      <button type="button" className="flex min-h-[44px] w-11 items-center justify-center rounded-md text-[var(--gold)]"
                        aria-pressed={prepared}
                        aria-label={prepared ? `${s.name} is prepared. Tap to unprepare it` : `Mark ${s.name} as prepared`}
                        onClick={() => preparedMut.mutate({ spell: s.name, prepared: !prepared })}>
                        <Star size={17} fill={prepared ? "currentColor" : "none"} />
                      </button>
                    )}
                    <button type="button" className="min-h-[44px] min-w-0 flex-1 px-1 text-left" aria-expanded={open}
                      aria-label={`${open ? "Hide" : "Show"} the spell card for ${s.name}`}
                      onClick={() => setOpenSpell(open ? "" : s.name)}>
                      <span className="font-semibold text-[var(--text)]">{s.name}</span>
                      <span className="text-sm text-[var(--dim)]"> · {s.group}{s.ritual ? " · ritual" : ""}</span>
                    </button>
                    {card?.concentration ? <span className={chipCls}>Concentration</span> : null}
                  </div>
                  {open ? (
                    <div className="border-t border-[var(--border)] px-3 py-2">
                      {card ? (
                        <>
                          <p className="text-sm text-[var(--dim)]">{card.level} · Casting time {card.castingTime} · Range {card.range} · Duration {card.duration}</p>
                          <p className="mt-1 text-base leading-relaxed text-[var(--text)]">{card.effect}</p>
                          {card.concentration && concentrating ? (
                            <p className="mt-2 flex flex-wrap items-center gap-2">
                              <span className={chipCls}>You are concentrating on this</span>
                              <button type="button" className={ghostCls} aria-label={`Stop concentrating on ${s.name}`}
                                onClick={() => setConcentrationMut.mutate("")}>End concentration</button>
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <p className="text-sm text-[var(--dim)]">No card has been written for this spell yet. It is on the sheet, and the DM knows it; ask at the table for its full text.</p>
                      )}
                      {(() => {
                        const opts = spellCastOptions(c, s, combatActive);
                        const picking = castPick === s.name;
                        if (!opts.canCast) {
                          return opts.def.cost === "reaction"
                            ? <p className="mt-2 text-sm text-[var(--dim)]">{s.name} is a reaction spell: it cannot be cast from here. When a trigger for it happens during an enemy turn in combat, the turn menu pauses and offers it as a reaction.</p>
                            : <p className="mt-2 text-sm text-[var(--dim)]">No cast for {s.name} right now: every slot it could spend is spent. Slots come back on a long rest.</p>;
                        }
                        return (
                          <div className="mt-2">
                            <button type="button" className={btnCls} disabled={castMut.isPending}
                              aria-expanded={opts.def.level > 0 ? picking : undefined}
                              aria-label={opts.def.level === 0
                                ? `Cast ${s.name}, cantrip, no slot spent. The DM narrates it in Chronicle`
                                : `Cast ${s.name}. Choosing it asks which spell slot to spend${opts.ritualOption ? ", or to cast it as a ritual with no slot" : ""}`}
                              onClick={() => {
                                if (opts.def.level === 0) castMut.mutate({ spellName: s.name, slotLevel: null, ritual: false });
                                else setCastPick(picking ? "" : s.name);
                              }}>
                              <Zap size={16} /> {castMut.isPending ? "Casting…" : `Cast ${s.name}`}
                            </button>
                            {opts.def.concentration && !concentrating ? <p className="mt-1 text-sm text-[var(--dim)]">Casting it starts your concentration on it, ending any spell you are concentrating on now.</p> : null}
                            {picking ? (
                              <SlotPicker c={c} spellName={s.name} level={opts.def.level} upcast={opts.def.upcast} ritual={opts.def.ritual} combatActive={combatActive} busy={castMut.isPending}
                                onCast={(slotLevel, ritual) => castMut.mutate({ spellName: s.name, slotLevel, ritual })}
                                onCancel={() => setCastPick("")} />
                            ) : null}
                          </div>
                        );
                      })()}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}
      {c.spells ? <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]"><strong className="text-[var(--text)]">As written on the sheet:</strong> {c.spells}</p> : null}
      </SheetSection>
      ) : null}

      {castNote ? (
        <p className="mt-3 rounded-lg border border-dashed border-[var(--gold)] p-3 text-base text-[var(--text)]" aria-live="polite">{castNote}<span className="block text-sm text-[var(--dim)]">Written to Chronicle as a ledger line. Spent slots and uses stay spent until the rest that restores them.</span></p>
      ) : null}

      {c.resources.length > 0 || c.play.concentratingOn ? (
      <SheetSection domId={`sheet-sec-${c.id}-features`} title="Features and resources" summary="Slots, counters and rests"
        open={openSections.features} onToggle={() => toggleSection("features")}>
      {c.resources.length > 0 ? (
        <>
          <h4 className={headCls}>Slots and features</h4>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {c.resources.map((r) => {
              const remaining = r.maxUses - r.used;
              return r.kind === "slots" ? (
                <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2">
                  <span className="min-w-0 flex-1 font-semibold text-[var(--text)]">{r.name} <span className="text-sm font-normal text-[var(--dim)]">({remaining} of {r.maxUses} left)</span></span>
                  <span className="flex gap-1.5" role="group" aria-label={`${r.name}: tap a pip to spend or restore a slot`}>
                    {Array.from({ length: r.maxUses }, (_, j) => {
                      const available = j < remaining;
                      return (
                        <button key={j} type="button" disabled={resourceMut.isPending}
                          className="flex h-11 w-11 items-center justify-center rounded-full"
                          aria-label={available ? `Spend one ${r.name} slot, ${remaining} left` : `Restore one ${r.name} slot, ${remaining} left`}
                          aria-pressed={!available}
                          onClick={() => resourceMut.mutate({ resourceId: r.id, used: available ? r.used + 1 : r.used - 1 })}>
                          <span className={`runic-pip runic-pip-lg ${available ? "runic-pip-on" : "runic-pip-off"}`} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </span>
                </div>
              ) : (
                <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg runic-panel bg-[var(--surface2)] px-3 py-1.5">
                  <span className="min-w-0 flex-1 font-semibold text-[var(--text)]">{r.name} <span className="text-sm font-normal text-[var(--dim)]">· {remaining} of {r.maxUses} left · {r.resetOn} rest</span></span>
                  <button type="button" className={`${rollBtn} min-h-[44px] px-3 py-1.5 font-semibold`} disabled={featureUseMut.isPending || remaining <= 0}
                    aria-label={`Use one ${r.name}, ${remaining} left. The use is spent and written to the Chronicle ledger`}
                    onClick={() => featureUseMut.mutate({ resourceId: r.id })}>Use one</button>
                  <button type="button" className={`${rollBtn} min-h-[44px] px-3 py-1.5 font-semibold`} disabled={resourceMut.isPending || r.used <= 0}
                    aria-label={`Restore one ${r.name}`}
                    onClick={() => resourceMut.mutate({ resourceId: r.id, used: r.used - 1 })}>Restore</button>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">Rests live at the top of the sheet now, behind the flame button under the stat band, the way the Beyond sheet keeps them.</p>
        </>
      ) : null}
      {c.play.concentratingOn ? (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-base text-[var(--text)]">
          <span className={chipCls}>Concentrating on {c.play.concentratingOn}</span>
          <span className="text-sm text-[var(--dim)]">Taking damage means a Constitution save, DC 10 or half the damage, to keep it. The sheet will nudge you when damage lands.</span>
          <button type="button" className={ghostCls} aria-label={`Stop concentrating on ${c.play.concentratingOn}`}
            onClick={() => setConcentrationMut.mutate("")}>End concentration</button>
        </p>
      ) : null}
      </SheetSection>
      ) : null}


      <SheetSection domId={`sheet-sec-${c.id}-equipment`} title="Equipment and pack" summary={packItems.length > 0 ? `${packItems.length} in the pack` : undefined}
        open={openSections.equipment} onToggle={() => toggleSection("equipment")}>
        {c.equipment ? (
          <>
            <h4 className={headCls}>On the sheet</h4>
            <p className="mt-1.5 whitespace-pre-wrap text-base leading-relaxed text-[var(--text)]">{c.equipment}</p>
          </>
        ) : null}
        {packItems.length > 0 ? (
          <>
            <h4 className={headCls}>In the pack</h4>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {packItems.map((it) => (
                <div key={it.id} className="rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2">
                  <p className="font-semibold text-[var(--text)]">{it.name}{it.quantity > 1 ? <span className="text-sm font-normal text-[var(--dim)]"> × {it.quantity}</span> : null}{it.ownerCharacterId === c.id ? <span className="text-sm font-normal text-[var(--dim)]"> · carried by {c.name}</span> : <span className="text-sm font-normal text-[var(--dim)]"> · party stores</span>}</p>
                  {it.description ? <p className="text-sm leading-relaxed text-[var(--dim)]">{it.description}</p> : null}
                </div>
              ))}
            </div>
          </>
        ) : null}
        {!c.equipment && packItems.length === 0 ? (
          <p className="mt-1.5 text-base text-[var(--dim)]">Nothing on the sheet and nothing in the pack yet.</p>
        ) : null}
      </SheetSection>

      <SheetSection domId={`sheet-sec-${c.id}-notes`} title="Notes"
        open={openSections.notes} onToggle={() => toggleSection("notes")}>
        {c.notes ? (
          <p className="mt-1.5 whitespace-pre-wrap text-base leading-relaxed text-[var(--text)]">{c.notes}</p>
        ) : (
          <p className="mt-1.5 text-base text-[var(--dim)]">No notes on this sheet yet. Notes are added from the character form in the Party section.</p>
        )}
      </SheetSection>

      <SheetSection domId={`sheet-sec-${c.id}-experience`} title="Experience" summary={`${c.xpTotal.toLocaleString()} XP`}
        open={openSections.experience} onToggle={() => toggleSection("experience")}>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
          Counting XP under SRD 5.2.1. The total above is the sum of the ledger lines below, and the ledger is the truth: if the two ever disagreed, the total would be rebuilt from these lines. Fights pay by challenge rating when they end, quests pay their priced value when they complete, and past lines are never edited: a mistake is fixed with a correcting line that names what it corrects.
        </p>
        {c.xpLedger.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1.5" aria-label={`XP ledger for ${c.name}`}>
            {c.xpLedger.map((x) => (
              <li key={x.id} className="rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2">
                <p className="text-sm leading-relaxed text-[var(--text)]">
                  <strong className="font-display">{x.amount >= 0 ? `+${x.amount}` : x.amount} XP</strong>
                  <span className="text-[var(--dim)]"> · {x.type.replace(/_/g, " ")} · {new Date(x.createdAt).toLocaleDateString("en-GB")}</span>
                </p>
                <p className="text-sm leading-relaxed text-[var(--dim)]">{x.source}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">No XP lines yet.</p>
        )}
        <h4 className={headCls}>Award XP</h4>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">For the awards the DM makes on the spot. Challenges are priced by difficulty for this level, innovation is 25 to 50, discovery and creative first use are capped at 25, and a correction must name what it corrects.</p>
        <div className="mt-2 grid gap-2">
          <div>
            <label className={labelCls} htmlFor={`xp-type-${c.id}`}>Award type</label>
            <select id={`xp-type-${c.id}`} className={inputCls} value={xpType} onChange={(e) => setXpType(e.target.value as typeof xpType)} aria-label="XP award type">
              <option value="story">Story and roleplay (about 25)</option>
              <option value="innovation">Innovation (25 to 50)</option>
              <option value="discovery">Discovery (up to 25)</option>
              <option value="creative_first_use">Creative first use (up to 25, once per spell or feature)</option>
              <option value="challenge">Non-combat challenge (priced by difficulty)</option>
              <option value="correction">Correction (signed, names what it corrects)</option>
            </select>
          </div>
          {xpType === "challenge" ? (
            <div>
              <label className={labelCls} htmlFor={`xp-difficulty-${c.id}`}>Challenge difficulty</label>
              <select id={`xp-difficulty-${c.id}`} className={inputCls} value={xpDifficulty} onChange={(e) => setXpDifficulty(e.target.value as typeof xpDifficulty)} aria-label="Challenge difficulty">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="deadly">Deadly</option>
              </select>
            </div>
          ) : (
            <div>
              <label className={labelCls} htmlFor={`xp-amount-${c.id}`}>Amount{xpType === "correction" ? " (signed: negative takes XP back)" : ""}</label>
              <input id={`xp-amount-${c.id}`} className={inputCls} {...FIELDS.awardXp.amount} value={xpAmount} onChange={(e) => setXpAmount(e.target.value)} inputMode="numeric" placeholder={xpType === "discovery" || xpType === "creative_first_use" ? "25" : xpType === "story" ? "25" : xpType === "innovation" ? "25 to 50" : "For example -50"} />
            </div>
          )}
          <div>
            <label className={labelCls} htmlFor={`xp-source-${c.id}`}>{xpType === "creative_first_use" ? "Spell or feature, and how it was used" : xpType === "correction" ? "What this corrects" : "Source: what earned it"}</label>
            <input id={`xp-source-${c.id}`} className={inputCls} {...FIELDS.awardXp.source} value={xpSource} onChange={(e) => setXpSource(e.target.value)} placeholder={xpType === "creative_first_use" ? "For example: Bless, used to hold the ferry rope party together" : "Name what earned it, in a few words"} />
          </div>
          <button type="button" className={btnCls} disabled={xpAward.isPending || !xpSource.trim()}
            aria-label={`Award XP to ${c.name} and write it to the XP ledger`}
            onClick={() => { if (!xpSource.trim()) { setSheetErr("Name the source first: every XP line names what earned it."); return; } xpAward.mutate(); }}>
            {xpAward.isPending ? "Writing…" : "Award XP"}
          </button>
          {xpNote ? <p className="rounded-lg border border-dashed border-[var(--gold)] p-3 text-sm text-[var(--text)]" aria-live="polite">{xpNote}</p> : null}
        </div>
      </SheetSection>

      {sheetRoll.isPending ? (
        <p className="mt-3 text-base text-[var(--dim)]">Rolling… if this tap answers the DM's prompted check, the DM is narrating the result now, which takes a few seconds.</p>
      ) : null}
      {lastResult ? (
        <p className="mt-3 rounded-lg border border-dashed border-[var(--gold)] p-3 text-base text-[var(--text)]">
          <strong>Last roll:</strong> {lastResult}
          <span className="block text-sm text-[var(--dim)]">Logged honestly in Chronicle and in the dice log on the Campaign tab.</span>
        </p>
      ) : null}
      {sheetErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{sheetErr}</p> : null}
      <p className="mt-2 text-xs text-[var(--dim)]">Tap a plaque or a pill to roll it. A gold highlight marks the roll the DM is waiting for. The filled gem marks a proficiency. Each section below opens and closes with one tap, and remembers how you left it.</p>
    </div>
  );
}

/* ---------------- Party ---------------- */

type CharForm = {
  id?: number; name: string; playerName: string; species: string; charClass: string;
  level: number; hpCurrent: number; hpMax: number; armorClass: number;
  strScore: number; dexScore: number; conScore: number; intScore: number; wisScore: number; chaScore: number;
  notes: string; skills: string; spells: string; equipment: string; buildStatus: "awaiting_review" | "built"; buildSource: string;
};

function emptyChar(): CharForm {
  return { name: "", playerName: "", species: "", charClass: "", level: 1, hpCurrent: 10, hpMax: 10, armorClass: 10, strScore: 10, dexScore: 10, conScore: 10, intScore: 10, wisScore: 10, chaScore: 10, notes: "", skills: "", spells: "", equipment: "", buildStatus: "built", buildSource: "entered by hand" };
}
function fromChar(c: Character): CharForm {
  return { id: c.id, name: c.name, playerName: c.playerName, species: c.species, charClass: c.charClass, level: c.level, hpCurrent: c.hpCurrent, hpMax: c.hpMax, armorClass: c.armorClass, strScore: c.strScore, dexScore: c.dexScore, conScore: c.conScore, intScore: c.intScore, wisScore: c.wisScore, chaScore: c.chaScore, notes: c.notes, skills: c.skills, spells: c.spells, equipment: c.equipment, buildStatus: c.buildStatus === "awaiting_review" ? "awaiting_review" : "built", buildSource: c.buildSource };
}

function PartyView({ data, audio }: { data: State; audio: AudioPrefs }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CharForm | null>(null);
  const [err, setErr] = useState("");
  const [paste, setPaste] = useState("");
  const [pastePlayer, setPastePlayer] = useState("");
  const [pasteErr, setPasteErr] = useState("");
  const [upName, setUpName] = useState("");
  const [upPlayer, setUpPlayer] = useState("");
  const [upFile, setUpFile] = useState<File | null>(null);
  const [upErr, setUpErr] = useState("");
  const [upDone, setUpDone] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const save = useMutation({
    mutationFn: async (f: CharForm) => await api.saveCharacter({ ...f }),
    onSuccess: () => { setForm(null); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That character did not save."),
  });
  const del = useMutation({ mutationFn: async (id: number) => await api.deleteCharacter({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "Delete failed.") });
  const built = useMutation({ mutationFn: async (id: number) => await api.markCharacterBuilt({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "That did not update.") });
  const delUpload = useMutation({ mutationFn: async (id: number) => await api.deleteUpload({ id }), onSuccess: invalidate, onError: (e) => setUpErr(e instanceof Error ? e.message : "That screenshot did not delete.") });
  const importBuild = useMutation({
    mutationFn: async () => await api.importCharacterBuild({ buildText: paste.trim(), playerName: pastePlayer.trim() }),
    onSuccess: () => { setPaste(""); setPasteErr(""); invalidate(); },
    onError: (e) => setPasteErr(e instanceof Error ? e.message : "That build did not import."),
  });
  const upload = useMutation({
    mutationFn: async () => {
      if (!upFile) throw new Error("Choose a screenshot first.");
      const { dataBase64, mimeType } = await fileToBase64(upFile);
      return await api.uploadCharacterScreenshot({ dataBase64, mimeType, fileName: upFile.name, characterName: upName.trim(), playerName: upPlayer.trim() });
    },
    onSuccess: () => { setUpFile(null); setUpErr(""); setUpDone("Screenshot stored and marked Awaiting Muse review. Now ask Muse in chat to build this character from the screenshot, then check the filled character below before play."); invalidate(); },
    onError: (e) => setUpErr(e instanceof Error ? e.message : "That screenshot did not upload."),
  });

  const num = (k: keyof CharForm) => (e: React.ChangeEvent<HTMLInputElement>) => form && setForm({ ...form, [k]: Number(e.target.value) });
  const txt = (k: keyof CharForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => form && setForm({ ...form, [k]: e.target.value });

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Bring a character screenshot" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Camera size={19} /> Bring your own character</span></SectionTitle>
        <ol className="mt-2 list-decimal pl-5 text-base leading-relaxed text-[var(--text)]">
          <li><strong>Upload a screenshot</strong> of your character build or sheet below. It is stored with your character here.</li>
          <li><strong>Ask Muse in chat</strong> to build it: say which character it is, and Muse will read the screenshot, extract the stats, and fill in the character in this Space. This page does not read the screenshot by itself, the Muse review step is how the build gets made.</li>
          <li><strong>Check the filled character</strong> below before play: correct anything in the form, then mark it Built, ready to play.</li>
        </ol>
        <p className="mt-2 text-base text-[var(--text)]">Already have your build as text? Paste it in the box under the upload and it will be extracted straight away, then check it the same way.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="up-name">Character name (if known)</label><input id="up-name" className={inputCls} {...FIELDS.uploadCharacterScreenshot.characterName} value={upName} onChange={(e) => setUpName(e.target.value)} placeholder="Optional" /></div>
          <div><label className={labelCls} htmlFor="up-player">Player name</label><input id="up-player" className={inputCls} {...FIELDS.uploadCharacterScreenshot.playerName} value={upPlayer} onChange={(e) => setUpPlayer(e.target.value)} placeholder="Who is playing them?" /></div>
        </div>
        <div className="mt-3">
          <label className={labelCls} htmlFor="up-file">Character sheet screenshot</label>
          <input id="up-file" type="file" accept="image/png,image/jpeg,image/webp" className={inputCls} onChange={(e) => setUpFile(e.target.files?.[0] ?? null)} />
        </div>
        {upErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{upErr}</p> : null}
        {upDone ? <p className="mt-2 text-sm font-semibold text-[var(--text)]">{upDone}</p> : null}
        <button type="button" className={`${btnCls} mt-3`} disabled={upload.isPending} onClick={() => { if (!upFile) { setUpErr("Choose a screenshot first."); return; } upload.mutate(); }}><Upload size={17} /> {upload.isPending ? "Storing…" : "Upload screenshot"}</button>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <label className={labelCls} htmlFor="paste-build">Or paste your character build</label>
          <textarea id="paste-build" className={`${inputCls} min-h-28`} {...FIELDS.importCharacterBuild.buildText} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste the whole build: name, ancestry, class, level, ability scores, HP, AC, skills, spells, equipment, feats…" />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="paste-player">Player name</label><input id="paste-player" className={inputCls} {...FIELDS.importCharacterBuild.playerName} value={pastePlayer} onChange={(e) => setPastePlayer(e.target.value)} /></div>
            <div className="flex items-end"><button type="button" className={`${ghostCls} w-full`} disabled={importBuild.isPending} onClick={() => { if (paste.trim().length < 10) { setPasteErr("Paste the build text first, a few lines at least."); return; } importBuild.mutate(); }}>{importBuild.isPending ? "Extracting…" : "Import pasted build"}</button></div>
          </div>
          {pasteErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{pasteErr}</p> : null}
        </div>
      </section>

      {err ? <p className="text-sm font-semibold text-[var(--accent)]">{err}</p> : null}

      {data.characters.map((c) => {
        const shots = data.uploads.filter((u) => u.characterId === c.id);
        return (
          <section key={c.id} aria-label={`Character ${c.name}`} className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display runic-gold-text text-xl font-bold">{c.name}</h3>
                <p className="text-sm text-[var(--dim)]">{c.species} {c.charClass} · Level {c.level}{c.playerName ? ` · Played by ${c.playerName}` : ""}{c.buildSource ? ` · Source: ${c.buildSource}` : ""}</p>
              </div>
              <StatusChip status={c.buildStatus} />
            </div>
            <CharacterSheet c={c} audio={audio} pendingCheck={data.pendingCheck} combatActive={data.campaign.combat.active} portraitSrc={portraitFor(c, data.uploads)} items={data.items} />
            {shots.length ? (
              <div className="mt-3 flex flex-wrap gap-3">
                {shots.map((u) => (
                  <figure key={u.id} className="w-36">
                    <img src={u.imageUrl} alt={`Character sheet screenshot for ${c.name}`} className="h-28 w-36 rounded-lg border border-[var(--border)] object-cover" />
                    <figcaption className="mt-1 flex items-center justify-between gap-1 text-xs text-[var(--dim)]">
                      <span>{u.status === "awaiting_review" ? "Awaiting review" : "Built"}</span>
                      <button type="button" className="font-semibold text-[var(--accent)]" aria-label={`Delete screenshot ${u.fileName}`} onClick={() => delUpload.mutate(u.id)}>Delete</button>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={ghostCls} onClick={() => setForm(fromChar(c))}>Edit and check</button>
              {c.buildStatus === "awaiting_review" ? <button type="button" className={btnCls} onClick={() => built.mutate(c.id)}>Mark built, ready to play</button> : null}
              {confirmDelete === c.id ? (
                <>
                  <button type="button" className={btnCls} onClick={() => { del.mutate(c.id); setConfirmDelete(null); }}>Confirm delete</button>
                  <button type="button" className={ghostCls} onClick={() => setConfirmDelete(null)}>Cancel</button>
                </>
              ) : (
                <button type="button" className={ghostCls} aria-label={`Delete character ${c.name}`} onClick={() => setConfirmDelete(c.id)}><Trash2 size={16} /> Delete</button>
              )}
            </div>
          </section>
        );
      })}

      {form === null ? (
        <button type="button" className={btnCls} onClick={() => setForm(emptyChar())}><Plus size={17} /> Add a character by hand</button>
      ) : (
        <form aria-label="Character form" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4" onSubmit={(e) => { e.preventDefault(); if (!form.name.trim()) { setErr("Give the character a name first."); return; } save.mutate(form); }}>
          <SectionTitle>{form.id ? `Check and correct: ${form.name}` : "New character"}</SectionTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="cf-name">Name</label><input id="cf-name" className={inputCls} {...FIELDS.saveCharacter.name} value={form.name} onChange={txt("name")} /></div>
            <div><label className={labelCls} htmlFor="cf-player">Player name</label><input id="cf-player" className={inputCls} {...FIELDS.saveCharacter.playerName} value={form.playerName} onChange={txt("playerName")} /></div>
            <div><label className={labelCls} htmlFor="cf-species">Ancestry / species</label><input id="cf-species" className={inputCls} {...FIELDS.saveCharacter.species} value={form.species} onChange={txt("species")} placeholder="Human, Elf, Dwarf, Tiefling…" /></div>
            <div><label className={labelCls} htmlFor="cf-class">Class</label><input id="cf-class" className={inputCls} {...FIELDS.saveCharacter.charClass} value={form.charClass} onChange={txt("charClass")} placeholder="Fighter, Ranger, Warlock…" /></div>
            <div><label className={labelCls} htmlFor="cf-level">Level</label><input id="cf-level" className={inputCls} type="number" {...FIELDS.saveCharacter.level} value={form.level} onChange={num("level")} /></div>
            <div><label className={labelCls} htmlFor="cf-ac">Armour Class</label><input id="cf-ac" className={inputCls} type="number" {...FIELDS.saveCharacter.armorClass} value={form.armorClass} onChange={num("armorClass")} /></div>
            <div><label className={labelCls} htmlFor="cf-hpc">HP now</label><input id="cf-hpc" className={inputCls} type="number" {...FIELDS.saveCharacter.hpCurrent} value={form.hpCurrent} onChange={num("hpCurrent")} /></div>
            <div><label className={labelCls} htmlFor="cf-hpm">HP max</label><input id="cf-hpm" className={inputCls} type="number" {...FIELDS.saveCharacter.hpMax} value={form.hpMax} onChange={num("hpMax")} /></div>
            {([["strScore", "Strength"], ["dexScore", "Dexterity"], ["conScore", "Constitution"], ["intScore", "Intelligence"], ["wisScore", "Wisdom"], ["chaScore", "Charisma"]] as const).map(([k, lab]) => (
              <div key={k}><label className={labelCls} htmlFor={`cf-${k}`}>{lab}</label><input id={`cf-${k}`} className={inputCls} type="number" min={1} max={30} value={form[k]} onChange={num(k)} /></div>
            ))}
            <div><label className={labelCls} htmlFor="cf-status">Build status</label>
              <select id="cf-status" className={inputCls} value={form.buildStatus} onChange={txt("buildStatus")}>
                <option value="awaiting_review">Awaiting Muse review</option>
                <option value="built">Built, ready to play</option>
              </select>
            </div>
            <div><label className={labelCls} htmlFor="cf-source">Build source</label><input id="cf-source" className={inputCls} {...FIELDS.saveCharacter.buildSource} value={form.buildSource} onChange={txt("buildSource")} placeholder="screenshot upload, pasted build, by hand" /></div>
          </div>
          <div className="mt-3 grid gap-3">
            <div><label className={labelCls} htmlFor="cf-skills">Skills</label><textarea id="cf-skills" className={inputCls} {...FIELDS.saveCharacter.skills} value={form.skills} onChange={txt("skills")} placeholder="Perception +5, Survival +5, Stealth +7…" /></div>
            <div><label className={labelCls} htmlFor="cf-spells">Spells and abilities</label><textarea id="cf-spells" className={inputCls} {...FIELDS.saveCharacter.spells} value={form.spells} onChange={txt("spells")} placeholder="Cantrips, spells, class features, feats…" /></div>
            <div><label className={labelCls} htmlFor="cf-equip">Equipment</label><textarea id="cf-equip" className={inputCls} {...FIELDS.saveCharacter.equipment} value={form.equipment} onChange={txt("equipment")} placeholder="Weapons, armour, gear, coin…" /></div>
            <div><label className={labelCls} htmlFor="cf-notes">Notes and backstory</label><textarea id="cf-notes" className={inputCls} {...FIELDS.saveCharacter.notes} value={form.notes} onChange={txt("notes")} /></div>
          </div>
          {err ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save character"}</button>
            <button type="button" className={ghostCls} onClick={() => setForm(null)}><X size={16} /> Cancel</button>
          </div>
        </form>
      )}

      {data.uploads.filter((u) => !u.characterId).length ? (
        <section aria-label="Unlinked screenshots" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <SectionTitle>Unlinked screenshots</SectionTitle>
          <div className="mt-2 flex flex-wrap gap-3">
            {data.uploads.filter((u) => !u.characterId).map((u: UploadRow) => (
              <img key={u.id} src={u.imageUrl} alt="Uploaded character sheet screenshot" className="h-28 w-36 rounded-lg border border-[var(--border)] object-cover" />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ---------------- Quests ---------------- */

function QuestsView({ data }: { data: State }) {
  const queryClient = useQueryClient();
  const [showSealed, setShowSealed] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");
  const [title, setTitle] = useState(""); const [desc, setDesc] = useState(""); const [giver, setGiver] = useState("");
  const [status, setStatus] = useState("active"); const [notes, setNotes] = useState("");
  const [xpBand, setXpBand] = useState<"" | "minor" | "standard" | "major">("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const save = useMutation({
    mutationFn: async () => await api.saveQuest({ id: editing?.id, title: title.trim(), description: desc, giver, status: status as "active" | "sealed" | "completed" | "failed", notes, xpBand }),
    onSuccess: () => { setEditing(null); setCreating(false); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That contract did not save."),
  });
  const del = useMutation({ mutationFn: async (id: number) => await api.deleteQuest({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "Delete failed.") });
  const [cFormOpen, setCFormOpen] = useState(false);
  const [cPromiser, setCPromiser] = useState(""); const [cPromisee, setCPromisee] = useState(""); const [cText, setCText] = useState(""); const [cDeadline, setCDeadline] = useState("");
  const saveCommitment = useMutation({
    mutationFn: async () => await api.saveCommitment({ promiser: cPromiser.trim(), promisee: cPromisee.trim(), text: cText.trim(), deadline: cDeadline.trim() }),
    onSuccess: () => { setCFormOpen(false); setCPromiser(""); setCPromisee(""); setCText(""); setCDeadline(""); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That commitment did not save."),
  });
  const setCommitmentStatus = useMutation({
    mutationFn: async (args: { id: number; status: "fulfilled" | "broken" | "void" | "open" }) => await api.setCommitmentStatus(args),
    onSuccess: invalidate,
    onError: (e) => setErr(e instanceof Error ? e.message : "That status did not save."),
  });

  function open(q?: Quest) {
    setEditing(q ?? null); setCreating(!q);
    setTitle(q?.title ?? ""); setDesc(q?.description ?? ""); setGiver(q?.giver ?? ""); setStatus(q?.status ?? "active"); setNotes(q?.notes ?? "");
    setXpBand(q?.xpBand === "minor" || q?.xpBand === "standard" || q?.xpBand === "major" ? q.xpBand : "");
  }
  // The band prices, at the party's current level, shown in the form
  // so the reward is visible before the quest is saved: the same
  // fractions of the gap to the next level the server prices with.
  const refChar = data.characters[0];
  const bandPreview = (() => {
    if (!refChar || refChar.xpNext === null) return null;
    const gap = refChar.xpNext - refChar.xpFloor;
    return { minor: Math.round(gap / 12), standard: Math.round(gap / 4), major: Math.round(gap / 2) };
  })();
  const visible = data.quests.filter((q) => showSealed || q.status !== "sealed");
  const formOpen = creating || editing;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>Contracts and quests</SectionTitle>
        <button type="button" className={ghostCls} aria-label={showSealed ? "Hide sealed quests" : "Show sealed quests"} onClick={() => setShowSealed(!showSealed)}>
          {showSealed ? <EyeOff size={16} /> : <Eye size={16} />} {showSealed ? "Sealed shown" : "Sealed hidden"}
        </button>
      </div>
      <p className="text-base text-[var(--text)]">Sealed contracts sit behind the spoiler firewall. In a room with other players, keep them hidden until the fiction earns the reveal.</p>
      {err ? <p className="text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
      {visible.map((q) => (
        <section key={q.id} aria-label={`Quest ${q.title}`} className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{q.title}</h3>
            <span className={chipCls}>{q.status === "sealed" ? "Sealed" : q.status === "active" ? "Active" : q.status === "completed" ? "Completed" : "Failed"}</span>
          </div>
          {q.giver ? <p className="text-sm text-[var(--dim)]">Given by {q.giver}</p> : null}
          {q.xpValue > 0 ? (
            <p className="mt-1"><span className={chipCls}><Sparkles size={13} /> {q.xpValue.toLocaleString()} XP{q.xpBand ? ` · ${q.xpBand}` : ""}{q.status === "completed" ? " · paid" : " · paid on completion"}</span></p>
          ) : q.status === "active" ? (
            <p className="mt-1 text-sm text-[var(--dim)]">No XP priced on this contract. Edit it to set a band and the reward shows here before the work is done.</p>
          ) : null}
          {q.description ? <p className="font-body mt-1 whitespace-pre-wrap text-base text-[var(--text)]">{q.description}</p> : null}
          {q.notes ? <p className="mt-1 text-base text-[var(--text)]"><strong>Notes:</strong> {q.notes}</p> : null}
          <div className="mt-2 flex gap-2">
            <button type="button" className={ghostCls} onClick={() => open(q)}>Edit</button>
            <button type="button" className={ghostCls} aria-label={`Delete quest ${q.title}`} onClick={() => del.mutate(q.id)}><Trash2 size={16} /> Delete</button>
          </div>
        </section>
      ))}
      <SectionTitle>Commitments</SectionTitle>
      <p className="text-base text-[var(--text)]">Promises the story has made, held where the DM cannot lose them: open commitments are fed into every narration, so a pledge is not forgotten, completed early, or contradicted.</p>
      {data.commitments.length === 0 ? <p className="text-base text-[var(--dim)]">No commitments recorded yet.</p> : null}
      {data.commitments.map((c) => (
        <section key={c.id} aria-label={`Commitment ${c.promiser} to ${c.promisee}`} className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{c.promiser} to {c.promisee}</h3>
            <span className={chipCls}>{c.status === "open" ? "Open" : c.status === "fulfilled" ? "Fulfilled" : c.status === "broken" ? "Broken" : "Void"}</span>
          </div>
          <p className="font-body mt-1 text-base text-[var(--text)]">{c.text}</p>
          {c.deadline ? <p className="mt-1 text-sm text-[var(--dim)]">Deadline: {c.deadline}</p> : null}
          {c.status === "open" ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={ghostCls} aria-label={`Mark the commitment to ${c.promisee} fulfilled`} onClick={() => setCommitmentStatus.mutate({ id: c.id, status: "fulfilled" })}>Mark fulfilled</button>
              <button type="button" className={ghostCls} aria-label={`Mark the commitment to ${c.promisee} broken`} onClick={() => setCommitmentStatus.mutate({ id: c.id, status: "broken" })}>Mark broken</button>
            </div>
          ) : null}
        </section>
      ))}
      {!cFormOpen ? <button type="button" className={ghostCls} onClick={() => setCFormOpen(true)}><Plus size={17} /> Add a commitment</button> : (
        <form aria-label="Commitment form" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4" onSubmit={(e) => { e.preventDefault(); if (!cPromiser.trim() || !cPromisee.trim() || !cText.trim()) { setErr("A commitment needs who promised, to whom, and what was promised."); return; } saveCommitment.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="c-promiser">Who promised</label><input id="c-promiser" className={inputCls} {...FIELDS.saveCommitment.promiser} value={cPromiser} onChange={(e) => setCPromiser(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="c-promisee">Promised to</label><input id="c-promisee" className={inputCls} {...FIELDS.saveCommitment.promisee} value={cPromisee} onChange={(e) => setCPromisee(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="c-deadline">Deadline, if any</label><input id="c-deadline" className={inputCls} {...FIELDS.saveCommitment.deadline} value={cDeadline} onChange={(e) => setCDeadline(e.target.value)} placeholder="by the next market day…" /></div>
          </div>
          <div className="mt-3"><label className={labelCls} htmlFor="c-text">What was promised</label><textarea id="c-text" className={inputCls} {...FIELDS.saveCommitment.text} value={cText} onChange={(e) => setCText(e.target.value)} /></div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={saveCommitment.isPending}>Save commitment</button>
            <button type="button" className={ghostCls} onClick={() => setCFormOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
      {!formOpen ? <button type="button" className={btnCls} onClick={() => open()}><Plus size={17} /> Add a contract or quest</button> : (
        <form aria-label="Quest form" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) { setErr("Give the contract a title first."); return; } save.mutate(); }}>
          <div className="grid gap-3">
            <div><label className={labelCls} htmlFor="q-title">Title</label><input id="q-title" className={inputCls} {...FIELDS.saveQuest.title} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="q-giver">Given by</label><input id="q-giver" className={inputCls} {...FIELDS.saveQuest.giver} value={giver} onChange={(e) => setGiver(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="q-status">Status</label>
              <select id="q-status" className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="active">Active</option><option value="sealed">Sealed (spoiler firewall)</option>
                <option value="completed">Completed</option><option value="failed">Failed</option>
              </select></div>
            <div><label className={labelCls} htmlFor="q-xp-band">XP reward band</label>
              <select id="q-xp-band" className={inputCls} value={xpBand} onChange={(e) => setXpBand(e.target.value as typeof xpBand)} aria-label="XP reward band for this quest">
                <option value="">No XP priced</option>
                <option value="minor">Minor{bandPreview ? `, about ${bandPreview.minor} XP at the party's level` : ""}</option>
                <option value="standard">Standard{bandPreview ? `, about ${bandPreview.standard} XP at the party's level` : ""}</option>
                <option value="major">Major{bandPreview ? `, about ${bandPreview.major} XP at the party's level` : ""}</option>
              </select>
              <p className="mt-1 text-sm text-[var(--dim)]">Priced when the quest is given, as a fraction of the gap to the next level, and paid to every character through the XP ledger when the quest is marked completed. Marking an active quest completed here pays it at once.</p>
            </div>
            <div><label className={labelCls} htmlFor="q-desc">Description</label><textarea id="q-desc" className={inputCls} {...FIELDS.saveQuest.description} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="q-notes">Notes</label><textarea id="q-notes" className={inputCls} {...FIELDS.saveQuest.notes} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={save.isPending}>Save</button>
            <button type="button" className={ghostCls} onClick={() => { setEditing(null); setCreating(false); }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------------- Pack ---------------- */

function PackView({ data }: { data: State }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Item | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");
  const [name, setName] = useState(""); const [qty, setQty] = useState(1); const [type, setType] = useState("gear");
  const [desc, setDesc] = useState(""); const [owner, setOwner] = useState<string>("");
  const [custody, setCustody] = useState(""); const [custodian, setCustodian] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const save = useMutation({
    mutationFn: async () => await api.saveItem({ id: editing?.id, name: name.trim(), quantity: qty, itemType: type, description: desc, ownerCharacterId: owner ? Number(owner) : null, custody, custodian }),
    onSuccess: () => { setEditing(null); setCreating(false); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That item did not save."),
  });
  const del = useMutation({ mutationFn: async (id: number) => await api.deleteItem({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "Delete failed.") });
  function open(it?: Item) {
    setEditing(it ?? null); setCreating(!it);
    setName(it?.name ?? ""); setQty(it?.quantity ?? 1); setType(it?.itemType ?? "gear"); setDesc(it?.description ?? ""); setOwner(it?.ownerCharacterId ? String(it.ownerCharacterId) : "");
    setCustody(it?.custody ?? ""); setCustodian(it?.custodian ?? "");
  }
  const formOpen = creating || editing;
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle><span className="inline-flex items-center gap-2"><Backpack size={19} /> The party pack</span></SectionTitle>
      <p className="text-base text-[var(--text)]">Preparation is a kind of armour in this world. What the party carries is what the party can do.</p>
      {err ? <p className="text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
      {data.items.map((it) => (
        <section key={it.id} aria-label={`Item ${it.name}`} className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{it.name} <span className="text-base text-[var(--dim)]">× {it.quantity}</span></h3>
            <span className={chipCls}>{it.itemType}</span>
          </div>
          {it.description ? <p className="font-body mt-1 text-base text-[var(--text)]">{it.description}</p> : null}
          {it.custody ? <p className="text-sm text-[var(--dim)]">Custody: {it.custody}{it.custodian ? `, held by ${it.custodian}` : ""}</p> : it.ownerCharacterId ? <p className="text-sm text-[var(--dim)]">Carried by {data.characters.find((c) => c.id === it.ownerCharacterId)?.name ?? "a companion"}</p> : <p className="text-sm text-[var(--dim)]">Party stores</p>}
          <div className="mt-2 flex gap-2">
            <button type="button" className={ghostCls} onClick={() => open(it)}>Edit</button>
            <button type="button" className={ghostCls} aria-label={`Delete item ${it.name}`} onClick={() => del.mutate(it.id)}><Trash2 size={16} /> Delete</button>
          </div>
        </section>
      ))}
      {!formOpen ? <button type="button" className={btnCls} onClick={() => open()}><Plus size={17} /> Add an item</button> : (
        <form aria-label="Item form" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) { setErr("Give the item a name first."); return; } save.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="i-name">Name</label><input id="i-name" className={inputCls} {...FIELDS.saveItem.name} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="i-qty">Quantity</label><input id="i-qty" className={inputCls} type="number" {...FIELDS.saveItem.quantity} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
            <div><label className={labelCls} htmlFor="i-type">Type</label><input id="i-type" className={inputCls} {...FIELDS.saveItem.itemType} value={type} onChange={(e) => setType(e.target.value)} placeholder="gear, potion, weapon, preparation…" /></div>
            <div><label className={labelCls} htmlFor="i-owner">Carried by</label>
              <select id="i-owner" className={inputCls} value={owner} onChange={(e) => setOwner(e.target.value)}>
                <option value="">Party stores</option>
                {data.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></div>
            <div><label className={labelCls} htmlFor="i-custody">Custody</label><input id="i-custody" className={inputCls} {...FIELDS.saveItem.custody} value={custody} onChange={(e) => setCustody(e.target.value)} placeholder="carried, party stores, impounded…" /></div>
            <div><label className={labelCls} htmlFor="i-custodian">Held by</label><input id="i-custodian" className={inputCls} {...FIELDS.saveItem.custodian} value={custodian} onChange={(e) => setCustodian(e.target.value)} placeholder="who physically holds it" /></div>
          </div>
          <div className="mt-3"><label className={labelCls} htmlFor="i-desc">Description</label><textarea id="i-desc" className={inputCls} {...FIELDS.saveItem.description} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={save.isPending}>Save</button>
            <button type="button" className={ghostCls} onClick={() => { setEditing(null); setCreating(false); }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------------- World ---------------- */

function LocImage({ data, name }: { data: State; name: string }) {
  const img = data.sceneImages.find((s) => s.locationName.trim().toLowerCase() === name.trim().toLowerCase());
  if (!img) return null;
  return <img src={img.imageUrl} alt={`Painted view of ${name}`} className="runic-frame-img mb-3 h-36 w-full rounded-lg object-cover" loading="lazy" />;
}

/* ---------------- World: the regional atlas ----------------
   The World tab is an atlas of four painted plates, not one map and
   not a model table: the Central Belt, the Highlands, the Isles and
   Westisle, each painted strict top down at one uniform scale, each
   free of baked in text. The paintings are the art layer and the app
   never edits them. Everything live is a data layer above the art:
   every place carries its plate and its position on that plate as
   percentages (from the atlas record), and the layer draws the
   cartographer's serif labels, a small marker per place kind, quest
   and people markers, the party token and the journey trail from
   that data alone, so any of it can change without the art ever
   being repainted. Knowledge gating is unchanged: every place is
   visible, but an unlearned place shows no name, a heard of place
   gives rumour from the source that named it, a known place gives
   its real detail, and a visited place gives everything, including
   the people met there and the contracts tied to them. Knowledge
   rises only through the story: asking people, reading boards,
   travelling. There is deliberately no travel button: the atlas
   shows the road and its cost, and the journey itself is played in
   Chronicle, where the travel engine spends the hours and casts the
   encounter dice. */

const KNOWLEDGE_LABEL: Record<string, string> = {
  unknown: "Not yet learned",
  heard: "Heard of",
  known: "Known",
  visited: "Visited",
};
function knowledgeRankClient(level: string): number {
  return level === "visited" ? 3 : level === "known" ? 2 : level === "heard" ? 1 : 0;
}

const KIND_LABEL: Record<string, string> = {
  inn: "an inn", hall: "a hall", shop: "a store", shrine: "a shrine", well: "pastures and an old well",
  fort: "an old fort", isle: "an isle", city: "a river city", "castle-city": "a castle city",
  "bridge-town": "a bridge town", port: "a port", highlands: "high country", "loch-town": "a loch town",
  loch: "a great black loch", isles: "islands", "isle-realm": "a whole isle realm", town: "a town",
  poi: "a place in the wild country", tower: "a ruined tower", cove: "a hidden cove", cave: "a lonely cell",
  stones: "standing stones", ruin: "a ruin", eyrie: "a high eyrie", monastery: "a monastery",
};

function shortPlaceName(name: string): string {
  return name.split(",")[0]!.replace(/^The /i, "");
}
function vaguePlaceName(loc: Loc): string {
  const kind = KIND_LABEL[loc.kind] ?? "a place";
  return loc.region ? `${kind[0]!.toUpperCase()}${kind.slice(1)}: ${loc.region}` : `${kind[0]!.toUpperCase()}${kind.slice(1)} somewhere in the wild country`;
}
function firstSentence(text: string): string {
  const m = text.match(/^[^.!?]+[.!?]/);
  return m ? m[0] : text;
}
function placeMatches(aName: string, bName: string): boolean {
  const a = aName.trim().toLowerCase();
  const b = bName.trim().toLowerCase();
  return a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
}
function peopleAtPlace(data: State, loc: Loc): Npc[] {
  return data.npcs.filter((n) => !n.isSealed && n.locationName && placeMatches(n.locationName, loc.name));
}
function questsForPlace(data: State, loc: Loc): Quest[] {
  const frags = [shortPlaceName(loc.name).toLowerCase(), loc.name.toLowerCase()];
  if (/millbrook/i.test(loc.name)) frags.push("millbrook");
  if (/pastures/i.test(loc.name)) frags.push("pastures");
  if (/stonebridge/i.test(loc.name)) frags.push("stonebridge");
  const giversHere = new Set(peopleAtPlace(data, loc).map((n) => n.name.toLowerCase()));
  return data.quests.filter((q) => {
    if (q.status === "sealed") return false;
    const hay = `${q.title} ${q.description} ${q.giver}`.toLowerCase();
    return frags.some((f) => f.length >= 4 && hay.includes(f)) || giversHere.has(q.giver.trim().toLowerCase());
  });
}

/* The four plates: the art layer. aspect is width over height of the
   painting itself, used to size the data layer exactly over it. */
type PlateDef = { id: string; name: string; img: string; aspect: number; blurb: string };
const PLATES: PlateDef[] = [
  { id: "central", name: "The Central Belt", img: plateCentral, aspect: 1.5, blurb: "Millbrook on its bay, Kerris across the Greyfirth, the pastures and Ravenhead, Stonebridge on the Esk, Highkeep on its black rock and soot-dark Bridgeford. The settled heart of Aldermark, where the campaign lives." },
  { id: "highlands", name: "The Highlands", img: plateHighlands, aspect: 1.5, blurb: "The Northern Highlands under snow, black Loch Morloch cutting down from Granite Harbour's coast, and Lochford at the loch's foot. Glens, pinewoods, clan halls and high wild country." },
  { id: "isles", name: "The Isles", img: plateIsles, aspect: 1.5, blurb: "The green Western Isles in the western sea, and north of them the bare Northern Isles with their great stone circle and the Far Isles scatter beyond. Sea lochs, turf roofs and wreckers' shores." },
  { id: "westisle", name: "Westisle", img: plateWestisle, aspect: 2 / 3, blurb: "The whole second isle across the Narrow Sea, painted tall the way the isle runs: Northport divided in the north, Eastport on the east coast, Westport on the wild west, Southcove in the south." },
];
function plateById(id: string): PlateDef {
  return PLATES.find((p) => p.id === id) ?? PLATES[0]!;
}

/* Plate neighbours for the compass: where one plate's country runs
   into another's, the plate compass places that neighbour at its true
   bearing from the plate being looked at (degrees, 0 is north), with
   the route phrase the old edge pills carried. The compass turns the
   page for looking only; it never moves the party. */
type PlateEdge = { to: string; bearing: number; route: string };
const PLATE_EDGES: Record<string, PlateEdge[]> = {
  central: [
    { to: "highlands", bearing: 0, route: "North to the Highlands, by Stonebridge" },
    { to: "isles", bearing: 292.5, route: "West by ferry to the Isles" },
    { to: "westisle", bearing: 225, route: "South west across the Narrow Sea to Westisle" },
  ],
  highlands: [
    { to: "central", bearing: 180, route: "South to the Central Belt" },
    { to: "isles", bearing: 315, route: "North by sea to the Isles" },
  ],
  isles: [
    { to: "central", bearing: 90, route: "East by ferry to Millbrook and the Central Belt" },
    { to: "westisle", bearing: 157.5, route: "South east across the Narrow Sea to Westisle" },
  ],
  westisle: [
    { to: "central", bearing: 45, route: "East across the Narrow Sea to Millbrook" },
    { to: "isles", bearing: 315, route: "North west by sea to the Isles" },
  ],
};

/* The atlas compass: the ornate painted rose (approved redesign,
   built into the Space 7 Dec 2026) that opens in the middle of the
   screen, summoned by the permanent compass toggle in the floating
   button stack, which is present on every section of the Space. The
   painted asset is cropped to a circle; its cardinals and star
   points are part of the painting and stay fully visible.
   Neighbouring plates sit on the plain outer ring at their true
   bearings from the plate in the middle, each one tappable with its
   name; that plate is the one being looked at on the World tab, or,
   when no plate is open, the plate the party stands on. The centre
   is only a thin gold ring button, so the painting's red gem and
   blue needle arms show through it; the plate's name rides in a
   pill below the rose instead. The ring's centre is set
   explicitly in the button's style, not left to the utility
   classes alone: edge-fitting the artwork and the rendered rose
   puts the painted gem at about 50.0% across and 49.9% down the
   image (the bezel and hub measure within a pixel or two of the
   same point), so the button is placed exactly there, on the
   gem, rather than assumed from the frame's midpoint. Choosing the centre or a bearing
   closes the rose and opens the World tab on that plate, for
   looking only: the story still moves the party, and the token
   never follows the compass. */
function CompassRose({ from, onChoose, isCurrent = false }: { from: PlateDef; onChoose: (id: string) => void; isCurrent?: boolean }) {
  const edges = PLATE_EDGES[from.id] ?? [];
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative rounded-full border border-[var(--gold-dark)]" style={{ width: "min(84vw, 330px)", height: "min(84vw, 330px)", boxShadow: "var(--shadow-pop)" }} role="dialog" aria-label={`Compass from ${from.name}. Neighbouring plates stand at their bearings; tap one to look at that plate.`}>
        <img src={compassRoseArt} alt="" className="absolute inset-0 h-full w-full rounded-full object-cover" draggable={false} />
        <button type="button"
          className="absolute left-1/2 top-1/2 z-10 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--gold)] bg-transparent"
          style={{ left: "50%", top: "49.9%", boxShadow: "0 0 0 1px rgb(28 19 5 / 0.45), inset 0 0 0 1px rgb(28 19 5 / 0.35)" }}
          aria-label={isCurrent ? `You are here: ${from.name}. Open the World atlas on this plate.` : `Open the World atlas on ${from.name}, the plate in the middle of this compass.`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onChoose(from.id)}
        />
        {edges.map((edge) => {
          const target = plateById(edge.to);
          const a = (edge.bearing * Math.PI) / 180;
          return (
            <button key={edge.to} type="button"
              className="runic-tile absolute z-10 flex min-h-11 max-w-[104px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--gold-dark)] px-2.5 py-1.5 text-center font-display text-[11px] font-bold leading-tight text-[var(--gold-light)]"
              style={{ left: `${50 + 41 * Math.sin(a)}%`, top: `${50 - 41 * Math.cos(a)}%` }}
              aria-label={`${edge.route}. Open the ${target.name} plate.`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChoose(edge.to)}
            >
              {target.name}
            </button>
          );
        })}
      </div>
      <p className="runic-tile rounded-full border border-[var(--gold-dark)] px-4 py-2 text-center font-display text-sm font-bold text-[var(--gold-light)]">
        {from.name.replace(/^The /, "")}{isCurrent ? " • You are here" : ""}
      </p>
    </div>
  );
}

/* One small painted style marker per kind of place: a gold ringed
   stone disc with the kind's glyph, dimmed while the place is
   unlearned. */
function MarkerGlyph({ kind, size = 15 }: { kind: string; size?: number }) {
  const props = { size, "aria-hidden": true } as const;
  switch (kind) {
    case "inn": return <BedDouble {...props} />;
    case "hall": return <Landmark {...props} />;
    case "shop": return <Store {...props} />;
    case "shrine": return <Church {...props} />;
    case "monastery": return <Church {...props} />;
    case "well": return <CircleDot {...props} />;
    case "stones": return <CircleDot {...props} />;
    case "fort": return <Shield {...props} />;
    case "castle-city": return <Castle {...props} />;
    case "city": return <Building2 {...props} />;
    case "bridge-town": return <Landmark {...props} />;
    case "port": return <Anchor {...props} />;
    case "cove": return <Ship {...props} />;
    case "highlands": return <Mountain {...props} />;
    case "eyrie": return <Feather {...props} />;
    case "tower": return <Flag {...props} />;
    case "cave": return <Moon {...props} />;
    case "ruin": return <Landmark {...props} />;
    case "town": return <Home {...props} />;
    case "isle": case "isles": case "isle-realm": case "loch": case "loch-town": return <Waves {...props} />;
    default: return <MapPin {...props} />;
  }
}

function WorldView({ data, plateId, setPlateId }: { data: State; plateId: string | null; setPlateId: (id: string | null) => void }) {
  const queryClient = useQueryClient();
  const [showSealed, setShowSealed] = useState(false);
  const [err, setErr] = useState("");
  const [locForm, setLocForm] = useState<Loc | "new" | null>(null);
  const [npcForm, setNpcForm] = useState<Npc | "new" | null>(null);
  const [lName, setLName] = useState(""); const [lDesc, setLDesc] = useState(""); const [lNotes, setLNotes] = useState(""); const [lVisited, setLVisited] = useState(false); const [lKnowledge, setLKnowledge] = useState("unknown");
  const [nName, setNName] = useState(""); const [nRole, setNRole] = useState(""); const [nLoc, setNLoc] = useState(""); const [nDisp, setNDisp] = useState("unknown"); const [nDesc, setNDesc] = useState(""); const [nSealed, setNSealed] = useState(false); const [nStatus, setNStatus] = useState("");
  // Atlas navigation and the plate camera. plateId null is the
  // index page; the plate state itself lives in the App shell, so
  // the permanent compass in the floating stack can turn the page
  // from anywhere in the Space. The camera is a plain photo pan and
  // zoom: the plate wrapper's width in pixels and its offset inside
  // the frame, with the data layer riding on the wrapper so art and
  // data never drift apart. No tilt, no rotation, one uniform scale
  // per plate.
  const [showTrail, setShowTrail] = useState(() => loadPref("dnd-map-trail", true));
  const [view, setView] = useState<{ w: number; x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedNpcId, setSelectedNpcId] = useState<number | null>(null);
  const [showAtlasList, setShowAtlasList] = useState(false);
  const [showPlateNotes, setShowPlateNotes] = useState(false);
  // The atlas header card: it is built exactly like the Where you
  // left off card at the top of the main screen (banner photograph,
  // eyebrow, gradient gold title, subtitle line, Minimise / Expand
  // toggle, summary chips), so the two tops read as the same card.
  // It follows that card's freeze fix too: the banner and the body
  // stay mounted and are only hidden while minimised, the toggle
  // saves its preference outside any state updater, and after the
  // height change lands it nudges the shell scroller so the page
  // does not lock until a pull-to-refresh.
  const [atlasOpen, setAtlasOpen] = useState<boolean>(() => loadPref("dnd-atlas-open", true));
  const atlasRef = useRef<HTMLElement | null>(null);
  const toggleAtlas = () => {
    const next = !atlasOpen;
    setAtlasOpen(next);
    savePref("dnd-atlas-open", next);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        let el: HTMLElement | null = atlasRef.current?.parentElement ?? null;
        while (el) {
          const cs = window.getComputedStyle(el);
          if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
            const y = el.scrollTop;
            el.scrollTop = y + 1;
            el.scrollTop = y;
            break;
          }
          el = el.parentElement;
        }
      });
    });
  };
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{ dist: number } | null>(null);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const saveLoc = useMutation({
    mutationFn: async () => await api.saveLocation({ id: locForm && locForm !== "new" ? locForm.id : undefined, name: lName.trim(), description: lDesc, visited: lVisited, notes: lNotes, knowledgeLevel: lKnowledge as "unknown" | "heard" | "known" | "visited" }),
    onSuccess: () => { setLocForm(null); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That place did not save."),
  });
  const delLoc = useMutation({ mutationFn: async (id: number) => await api.deleteLocation({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "Delete failed.") });
  const saveNpc = useMutation({
    mutationFn: async () => await api.saveNpc({ id: npcForm && npcForm !== "new" ? npcForm.id : undefined, name: nName.trim(), role: nRole, locationName: nLoc, disposition: nDisp, description: nDesc, status: nStatus, isSealed: nSealed }),
    onSuccess: () => { setNpcForm(null); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That person did not save."),
  });
  const delNpc = useMutation({ mutationFn: async (id: number) => await api.deleteNpc({ id }), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "Delete failed.") });

  const npcs = data.npcs.filter((n) => showSealed || !n.isSealed);
  const byId = new Map(data.locations.map((l) => [l.id, l]));
  const currentLoc = data.locations.find((l) => placeMatches(l.name, data.campaign.currentLocation)) ?? null;
  const selected = selectedId !== null ? byId.get(selectedId) ?? null : null;
  const selectedNpc = selectedNpcId !== null ? data.npcs.find((n) => n.id === selectedNpcId) ?? null : null;
  const trailLocs = data.campaign.journeyTrail.map((id) => byId.get(id)).filter((l): l is Loc => Boolean(l));
  // The highlighted route is built from the route's location ids,
  // never from display names: those are knowledge gated, so an
  // unlearned place's name cannot be matched against.
  const selectedRouteIds: number[] = selected && currentLoc && selected.id !== currentLoc.id ? selected.journeyRouteIds : [];
  const plate = plateId ? plateById(plateId) : null;
  const partyPlate = currentLoc?.plate ?? "";

  function fitView(p: PlateDef): { w: number; x: number; y: number } {
    const w = Math.max(stageSize.w, stageSize.h * p.aspect);
    return { w, x: (stageSize.w - w) / 2, y: (stageSize.h - w / p.aspect) / 2 };
  }
  function clampView(v: { w: number; x: number; y: number }, p: PlateDef): { w: number; x: number; y: number } {
    const minW = Math.max(stageSize.w, stageSize.h * p.aspect);
    const w = Math.min(Math.max(v.w, minW), Math.max(stageSize.w * 3.4, minW));
    const h = w / p.aspect;
    const x = w <= stageSize.w ? (stageSize.w - w) / 2 : Math.min(0, Math.max(stageSize.w - w, v.x));
    const y = h <= stageSize.h ? (stageSize.h - h) / 2 : Math.min(0, Math.max(stageSize.h - h, v.y));
    return { w, x, y };
  }
  function zoomAt(factor: number, cx: number, cy: number) {
    if (!plate) return;
    setView((v) => (v ? clampView({ w: v.w * factor, x: cx - (cx - v.x) * factor, y: cy - (cy - v.y) * factor }, plate) : v));
  }
  function openPlate(id: string) {
    setPlateId(id);
    setView(null);
    setSelectedId(null);
    setSelectedNpcId(null);
  }

  useEffect(() => {
    if (!plateId) return;
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [plateId]);
  useEffect(() => {
    if (plate && !view && stageSize.w > 0) setView(fitView(plate));
    // fitView is derived from stageSize and the plate; refit only
    // when a plate opens or the frame is first measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plate, view, stageSize]);

  function onStagePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [p1, p2] = [...pointersRef.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      gestureRef.current = { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y) };
    }
    setDragging(true);
  }
  function onStagePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev || !plate) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      setView((v) => (v ? clampView({ w: v.w, x: v.x + dx, y: v.y + dy }, plate) : v));
    } else if (pointersRef.current.size === 2 && gestureRef.current) {
      const [p1, p2] = [...pointersRef.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const rect = stageRef.current?.getBoundingClientRect();
      if (gestureRef.current.dist > 0 && rect) {
        zoomAt(dist / gestureRef.current.dist, (p1.x + p2.x) / 2 - rect.left, (p1.y + p2.y) / 2 - rect.top);
      }
      gestureRef.current = { dist };
    }
  }
  function onStagePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current = null;
    if (pointersRef.current.size === 0) setDragging(false);
  }

  function openLocForm(l: Loc | "new") {
    if (l === "new") { setLocForm("new"); setLName(""); setLDesc(""); setLNotes(""); setLVisited(false); setLKnowledge("unknown"); }
    else { setLocForm(l); setLName(l.name); setLDesc(l.description); setLNotes(l.notes); setLVisited(l.visited); setLKnowledge(l.knowledgeLevel); }
  }

  const selRank = selected ? knowledgeRankClient(selected.knowledgeLevel) : 0;
  const selPeople = selected ? peopleAtPlace(data, selected) : [];
  const selQuests = selected ? questsForPlace(data, selected) : [];
  const activeChar = data.characters[0];
  const plateLocs = plate ? data.locations.filter((l) => l.plate === plate.id) : [];
  const learnedCount = (id: string) => data.locations.filter((l) => l.plate === id && knowledgeRankClient(l.knowledgeLevel) > 0).length;

  // Line segments of a place id sequence that stay on this plate:
  // routes, the selected journey and the trail all draw only the
  // legs this plate can honestly show.
  function plateSegments(ids: number[]): { a: Loc; b: Loc }[] {
    const out: { a: Loc; b: Loc }[] = [];
    for (let i = 1; i < ids.length; i++) {
      const a = byId.get(ids[i - 1]!);
      const b = byId.get(ids[i]!);
      if (a && b && plate && a.plate === plate.id && b.plate === plate.id) out.push({ a, b });
    }
    return out;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* The top of the atlas, dressed as the top card of the main
          screen: a banner photograph across the top of a carved
          stone card, then inside it an eyebrow, the gradient gold
          title, the season, day, time and weather as the subtitle
          line, a Minimise / Expand toggle, the atlas introduction
          in the body type, and a row of summary chips, exactly the
          Where you left off card's shape. The banner is the atlas's
          own picture: a painted map of the whole world on a wooden
          table, every continent in one view, the Highlands across
          the north, the Isles in the western sea, the Central Belt
          in the middle, and Westisle south west across the Narrow
          Sea. */}
      <section ref={atlasRef} aria-label="The atlas of Aldermark and Westisle" className="no-scroll-anchor overflow-hidden rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)]">
        <img src={atlasWorldMap} alt="A painted map of the whole world on a wooden table: the Highlands across the north, the Isles in the western sea, the Central Belt in the middle and Westisle across the Narrow Sea to the south west" decoding="async" aria-hidden={!atlasOpen} className={`runic-frame-img h-32 w-full object-cover sm:h-44 ${atlasOpen ? "" : "hidden"}`} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold tracking-widest text-[var(--gold)]"><span className="inline-flex items-center gap-1.5"><MapIcon size={13} /> THE WORLD ATLAS</span></p>
              <h2 className="font-display runic-gold-text mt-1 text-2xl font-bold">The atlas of Aldermark and Westisle</h2>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--dim)]"><Hourglass size={13} /> {data.campaign.season} · Day {data.campaign.dayCount} · {data.campaign.timeOfDay || "time not set"}{data.campaign.currentWeather ? ` · ${data.campaign.currentWeather}` : ""}{data.campaign.weatherMode === "locked" ? " · held for a quest" : ""}</p>
            </div>
            <button type="button" className={`${ghostCls} shrink-0`} aria-expanded={atlasOpen} aria-label={atlasOpen ? "Minimise the atlas card" : "Expand the atlas card"} onClick={(e) => { e.currentTarget.blur(); toggleAtlas(); }}>
              <ChevronDown size={16} className={atlasOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              {atlasOpen ? "Minimise" : "Expand"}
            </button>
          </div>
          <div className={atlasOpen ? "" : "hidden"} aria-hidden={!atlasOpen}>
            <p className="font-body mt-2 text-base leading-relaxed text-[var(--text)]">Four painted plates, each drawn flat from above at one scale: the Central Belt, the Highlands, the Isles, and Westisle across the Narrow Sea. The paintings never change. Everything on them is a living layer above the art: names, markers, the party token and the journey trail, all drawn from the atlas record. Every place is on its plate from the start, but what a tap tells you is only what the party has earned: ask people, read the boards, travel.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={chipCls}><MapIcon size={13} /> {PLATES.length} painted plates</span>
              <span className={chipCls}><MapPin size={13} /> {data.locations.length} places charted</span>
              <span className={chipCls}><BookOpen size={13} /> {data.locations.filter((l) => knowledgeRankClient(l.knowledgeLevel) > 0).length} learned so far</span>
              <span className={chipCls}><Users size={13} /> Party at {data.campaign.currentLocation || "somewhere in Aldermark"}</span>
            </div>
          </div>
        </div>
      </section>
      {err ? <p className="text-sm font-semibold text-[var(--accent)]">{err}</p> : null}

      {/* Navigation sweep: the plate strip. All four plates sit at
          the top of World at all times, the open one marked, the
          party's own plate badged You are here, so any plate is one
          tap from here and a place's detail is hub, World, marker. */}
      <nav aria-label="Atlas plates" className="grid grid-cols-4 gap-1.5">
        {PLATES.map((p) => {
          const isOpen = plate?.id === p.id;
          const isHere = partyPlate === p.id;
          return (
            <button key={p.id} type="button"
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-center ${isOpen ? "runic-tile runic-tile-active border-[var(--gold)] bg-[var(--surface2)]" : "runic-tile border-[var(--border)] bg-[var(--surface)]"}`}
              aria-current={isOpen ? "true" : undefined}
              aria-label={`Open the plate: ${p.name}${isOpen ? ", currently open" : ""}${isHere ? ". You are here, the party is on this plate" : ""}`}
              onClick={() => openPlate(p.id)}>
              <span className="font-display text-xs font-bold leading-tight text-[var(--text)] sm:text-sm">{p.name.replace(/^The /, "")}</span>
              {isHere ? <span className="rounded-full bg-[var(--gold)] px-1.5 py-px text-[9px] font-bold text-[#1c1305]">You are here</span> : isOpen ? <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--gold)]">Open now</span> : null}
            </button>
          );
        })}
      </nav>

      {plate === null ? (
        <section aria-label="Atlas index" className="flex flex-col gap-4">
          <div className="relative h-44 rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)]" role="img" aria-label="How the plates fit together: the Highlands north of the Central Belt, the Isles west and north across the sea, and Westisle south west across the Narrow Sea.">
            <ThinGoldFrame />
            <span className="absolute right-6 top-5 font-display text-sm font-bold text-[var(--gold)]" aria-hidden="true">N ↑</span>
            {[
              { id: "highlands", label: "The Highlands", style: { left: "54%", top: "10%" } },
              { id: "isles", label: "The Isles", style: { left: "6%", top: "18%" } },
              { id: "central", label: "The Central Belt", style: { left: "42%", top: "44%" } },
              { id: "westisle", label: "Westisle", style: { left: "10%", top: "66%" } },
            ].map((s) => (
              <button key={s.id} type="button" className="runic-chip absolute rounded-lg border border-[var(--border)] px-3 py-2 font-display text-sm font-bold text-[var(--gold-light)]" style={s.style} aria-label={`Open the plate: ${s.label}${partyPlate === s.id ? ". The party is on this plate" : ""}`} onClick={() => openPlate(s.id)}>
                {s.label}
                {partyPlate === s.id ? <span className="ml-2 rounded-full bg-[var(--gold)] px-2 py-0.5 text-[10px] font-bold text-[#1c1305]">You are here</span> : null}
              </button>
            ))}
            <span className="absolute bottom-5 right-6 text-xs text-[var(--dim)]" aria-hidden="true">The Narrow Sea lies between the Central Belt and Westisle</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {PLATES.map((p) => {
              const here = partyPlate === p.id;
              const total = data.locations.filter((l) => l.plate === p.id).length;
              return (
                <button key={p.id} type="button" className="runic-card relative overflow-hidden rounded-xl border border-[var(--border)] text-left" aria-label={`Open the plate: ${p.name}${here ? ". The party is on this plate" : ""}`} onClick={() => openPlate(p.id)}>
                  <span className="relative block">
                    <img src={p.img} alt={`Painted map plate: ${p.name}`} className="h-44 w-full object-cover" loading="lazy" />
                    {here ? <span className="absolute left-3 top-3 rounded-full border border-[#8a6224] bg-[var(--gold)] px-2.5 py-1 text-xs font-bold text-[#1c1305]">You are here</span> : null}
                  </span>
                  <span className="block px-[22px] pb-[22px] pt-4">
                    <span className="font-display runic-gold-text block text-lg font-bold">{p.name}</span>
                    <span className="font-body mt-1 block text-base text-[var(--text)]">{p.blurb}</span>
                    <span className="mt-2 block text-sm text-[var(--dim)]">{total} places on this plate · {learnedCount(p.id)} learned so far</span>
                  </span>
                  <ThinGoldFrame />
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section aria-label={`Atlas plate: ${plate.name}`} className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]">
          <ThinGoldFrame />
          <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label="Plate view controls">
            <button type="button" className={ghostCls} aria-label="Back to the atlas index" onClick={() => setPlateId(null)}><ArrowLeft size={16} /> Atlas index</button>
            <span className="font-display runic-gold-text text-base font-bold">{plate.name}</span>
            <span className="flex-1" />
            <button type="button" className={showTrail ? btnCls : ghostCls} aria-pressed={showTrail} aria-label="Toggle the journey trail, the gold line of everywhere the party has been" onClick={() => { const next = !showTrail; setShowTrail(next); savePref("dnd-map-trail", next); }}>
              <Footprints size={16} /> Journey trail {showTrail ? "on" : "off"}
            </button>
            <button type="button" className={ghostCls} aria-label="Zoom the plate out" onClick={() => zoomAt(0.8, stageSize.w / 2, stageSize.h / 2)}><ZoomOut size={16} /></button>
            <button type="button" className={ghostCls} aria-label="Zoom the plate in" onClick={() => zoomAt(1.25, stageSize.w / 2, stageSize.h / 2)}><ZoomIn size={16} /></button>
            <button type="button" className={ghostCls} aria-label="Fit the whole plate in the frame" onClick={() => setView(fitView(plate))}>Fit plate</button>
          </div>

          <div
            ref={stageRef}
            className="relative h-[520px] touch-none select-none overflow-hidden rounded-lg border border-[var(--gold-dark)] sm:h-[600px]"
            style={{ background: "radial-gradient(120% 90% at 50% 0%, #2b3547 0%, #171d28 55%, #0d1118 100%)" }}
            onPointerDown={onStagePointerDown} onPointerMove={onStagePointerMove} onPointerUp={onStagePointerUp} onPointerCancel={onStagePointerUp}
            onWheel={(e) => { const rect = stageRef.current?.getBoundingClientRect(); if (rect) zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - rect.left, e.clientY - rect.top); }}
            role="application" aria-label={`${plate.name} plate. Drag to pan, pinch or scroll to zoom. Every place on this plate stands here as a marker; tap one to read what the party knows of it.`}
          >
            {view ? (
              <div className="absolute" style={{ width: view.w, height: view.w / plate.aspect, left: view.x, top: view.y, transition: dragging ? "none" : "width 0.3s ease, left 0.3s ease, top 0.3s ease" }}>
                <img src={plate.img} alt={`Painted map plate: ${plate.name}`} className="block h-full w-full" draggable={false} />
                <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                  {data.routes.filter((r) => r.known).map((r) => {
                    const a = byId.get(r.fromId); const b = byId.get(r.toId);
                    if (!a || !b || a.plate !== plate.id || b.plate !== plate.id) return null;
                    return <line key={`${r.fromId}-${r.toId}`} x1={a.plateX * 10} y1={a.plateY * 10} x2={b.plateX * 10} y2={b.plateY * 10} stroke="#d8b25c" strokeWidth={3} strokeDasharray={r.mode === "ferry" ? "10 8" : "1 0"} opacity={0.35} />;
                  })}
                  {plateSegments(selectedRouteIds).map((s, i) => (
                    <line key={`sel-${i}`} x1={s.a.plateX * 10} y1={s.a.plateY * 10} x2={s.b.plateX * 10} y2={s.b.plateY * 10} stroke="#f6d78b" strokeWidth={6} opacity={0.9} strokeLinecap="round" />
                  ))}
                  {showTrail ? plateSegments(trailLocs.map((l) => l.id)).map((s, i) => (
                    <line key={`trail-${i}`} x1={s.a.plateX * 10} y1={s.a.plateY * 10} x2={s.b.plateX * 10} y2={s.b.plateY * 10} stroke="#f6d78b" strokeWidth={4} opacity={0.55} strokeLinecap="round" strokeDasharray="2 9" />
                  )) : null}
                </svg>

                {plateLocs.map((l) => {
                  const rank = knowledgeRankClient(l.knowledgeLevel);
                  const known = rank > 0;
                  const questCount = questsForPlace(data, l).filter((q) => q.status === "active").length;
                  const folk = peopleAtPlace(data, l);
                  const isHere = currentLoc?.id === l.id;
                  return (
                    <button key={l.id} type="button"
                      aria-label={known ? `${l.name}, ${KNOWLEDGE_LABEL[l.knowledgeLevel] ?? l.knowledgeLevel}${isHere ? ", the party is here" : ""}. Tap to read what the party knows.` : `An unlearned place: ${vaguePlaceName(l)}. Tap to see what little is known.`}
                      aria-pressed={selectedId === l.id}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => { setSelectedId(l.id); setSelectedNpcId(null); }}
                      className="absolute z-10 flex flex-col items-center"
                      style={{ left: `${l.plateX}%`, top: `${l.plateY}%`, transform: "translate(-50%, -50%)" }}
                    >
                      <span className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 ${selectedId === l.id ? "border-[var(--gold-light)]" : "border-[var(--gold-dark)]"} ${known ? "text-[var(--gold-light)]" : "text-[var(--dim)] opacity-80"}`} style={{ background: "radial-gradient(circle at 35% 30%, #2c3648 0%, #1a222e 70%)", boxShadow: "0 3px 8px rgb(0 0 0 / 0.55), inset 0 1px 0 rgb(246 215 139 / 0.25)" }}>
                        <MarkerGlyph kind={l.kind} />
                        {questCount > 0 ? (
                          <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-[#8a6224] bg-[var(--gold)] text-[#1c1305]" aria-hidden="true"><ScrollText size={11} /></span>
                        ) : null}
                        {!known ? (
                          <span className="absolute -bottom-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border)] bg-[#10141b] text-[var(--dim)]" aria-hidden="true"><EyeOff size={9} /></span>
                        ) : null}
                      </span>
                      {known ? (
                        <span className="mt-0.5 whitespace-nowrap font-display text-[11px] font-bold leading-tight text-[#f6d78b]" style={{ textShadow: "0 1px 4px #000, 0 0 8px rgb(0 0 0 / 0.85)" }}>{shortPlaceName(l.name)}</span>
                      ) : null}
                      {folk.length > 0 ? (
                        <span className="mt-0.5 flex gap-1" aria-hidden="true">
                          {folk.slice(0, 3).map((n) => <span key={n.id} className="flex h-4 w-4 items-center justify-center rounded-full border border-[var(--gold-dark)] bg-[#232a37] text-[8px] font-bold text-[var(--gold-light)]">{n.name.trim()[0] ?? "?"}</span>)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                {currentLoc && currentLoc.plate === plate.id ? (
                  <button type="button"
                    aria-label={`${activeChar ? activeChar.name : "The party"} is here, at ${currentLoc.name}. Tap to read about this place.`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => { setSelectedId(currentLoc.id); setSelectedNpcId(null); }}
                    className="absolute z-30 flex flex-col items-center"
                    style={{ left: `${currentLoc.plateX}%`, top: `${currentLoc.plateY}%`, transform: "translate(-50%, calc(-100% - 20px))", transition: "left 1.4s ease, top 1.4s ease" }}
                  >
                    {activeChar && portraitFor(activeChar, data.uploads) ? <img src={portraitFor(activeChar, data.uploads)} alt="" className="runic-portrait h-12 w-12 rounded-full border-2 object-cover" /> : <span className="runic-portrait flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-lg font-bold">{activeChar ? activeChar.name.slice(0, 1) : "?"}</span>}
                    <span className="mt-1 whitespace-nowrap rounded-full border border-[var(--gold-dark)] bg-[#10141b] px-2 py-0.5 font-display text-[10px] font-bold text-[var(--gold-light)]">{activeChar ? activeChar.name : "The party"} is here</span>
                    {/* The pin stem: the counter floats above the place
                        marker on this thin gold stem, its tip stopping
                        just short of the marker's rim, so the marker,
                        the place name and the people chips beneath the
                        counter stay in the open and tappable instead of
                        hidden under the portrait and its pill. */}
                    <span aria-hidden="true" className="mt-1 block h-5 w-[2px]" style={{ background: "linear-gradient(180deg, rgb(216 178 92 / 0.9) 0%, rgb(216 178 92 / 0.2) 100%)" }} />
                  </button>
                ) : null}
              </div>
            ) : null}

          </div>
          <div className="mt-2">
            <button type="button" className={ghostCls} aria-expanded={showPlateNotes} aria-label={showPlateNotes ? "Hide the notes on reading this plate" : "Show the notes on reading this plate"} onClick={() => setShowPlateNotes(!showPlateNotes)}>
              <ChevronDown size={16} className={showPlateNotes ? "rotate-180 transition-transform" : "transition-transform"} /> Reading this plate
            </button>
            {showPlateNotes ? (
              <p className="mt-2 text-sm text-[var(--dim)]">Gold lines are the routes the party knows; dashed lines are ferries. The dotted gold line, when it is on, is the journey trail: everywhere the party has been, in order, drawn on each plate the journey crossed. A scroll badge marks a place tied to an open contract. The compass button in the floating stack, the round gold ringed button that is always on screen, opens a compass of the neighbouring plates at their bearings, from any section, for turning the page to look. There is no travel button on purpose: the atlas shows the road and its cost, and the journey itself is played in Chronicle, where the clock and the encounter dice are honest.</p>
            ) : null}
          </div>
        </section>
      )}

      {selectedNpc ? (
        <section aria-label={`Person ${selectedNpc.name}`} className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]">
          <ThinGoldFrame />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{selectedNpc.name}</h3>
            <span className={chipCls}>{selectedNpc.disposition}</span>
          </div>
          <p className="text-sm text-[var(--dim)]">{selectedNpc.role}{selectedNpc.locationName ? ` · at ${selectedNpc.locationName}` : ""}</p>
          {selectedNpc.status ? <p className="mt-1 text-base text-[var(--text)]"><strong>Condition:</strong> {selectedNpc.status}</p> : null}
          {selectedNpc.description ? <p className="font-body mt-1 text-base text-[var(--text)]">{selectedNpc.description}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={ghostCls} onClick={() => setSelectedNpcId(null)}>Back to the place</button>
            <button type="button" className={ghostCls} onClick={() => { setNpcForm(selectedNpc); setNName(selectedNpc.name); setNRole(selectedNpc.role); setNLoc(selectedNpc.locationName); setNDisp(selectedNpc.disposition); setNDesc(selectedNpc.description); setNSealed(selectedNpc.isSealed); setNStatus(selectedNpc.status); }}>Edit</button>
          </div>
        </section>
      ) : selected ? (
        <section aria-label={`Place detail ${selected.name}`} className="relative rounded-xl runic-card border-2 border-[var(--gold-dark)] bg-[var(--surface)] p-[22px]">
          <ThinGoldFrame />
          <LocImage data={data} name={selected.name} />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{selRank === 0 ? vaguePlaceName(selected) : selected.name}</h3>
            <span className={chipCls}>{KNOWLEDGE_LABEL[selected.knowledgeLevel] ?? selected.knowledgeLevel}</span>
          </div>
          {selRank >= 1 && selected.region ? <p className="text-sm text-[var(--dim)]">{selected.region}</p> : null}
          <p className="mt-1 flex flex-wrap items-center gap-2 text-base text-[var(--text)]">
            <Hourglass size={15} className="text-[var(--gold)]" />
            {currentLoc?.id === selected.id
              ? <span>The party is here now. Day {data.campaign.dayCount}, {data.campaign.timeOfDay || "time not set"}{data.campaign.currentWeather ? `, ${data.campaign.currentWeather.toLowerCase()}` : ""}.</span>
              : <span><strong>From {currentLoc ? shortPlaceName(currentLoc.name) : "where the party stands"}:</strong> {selected.journeyLabel || "the road is not charted"}{selected.journeyRoute.length > 1 ? <span className="text-[var(--dim)]"> · by way of {selected.journeyRoute.map((n) => shortPlaceName(n)).join(" to ")}</span> : null}</span>}
          </p>
          {selRank === 0 ? (
            <p className="font-body mt-2 text-base text-[var(--text)]">The marker stands on the plate, but the party has not learned what this place is. Its name, its people and its business stay locked until someone who knows it tells them, a board names it, or their own road takes them there. Ask people in Chronicle, or read the contract boards.</p>
          ) : null}
          {selRank === 1 ? (
            <>
              <p className="font-body mt-2 text-base text-[var(--text)]"><strong>Rumour:</strong> {selected.description ? firstSentence(selected.description) : "Word of this place has reached the party, but no detail they could swear to."}</p>
              <p className="mt-1 text-sm text-[var(--dim)]">{selected.knowledgeSource ? `Heard from ${selected.knowledgeSource}. ` : ""}Rumour level only: it may be wrong or out of date, and the rest stays locked until the party learns the place properly or goes there.</p>
            </>
          ) : null}
          {selRank >= 2 ? (
            <>
              {selected.description ? <p className="font-body mt-2 text-base text-[var(--text)]">{selected.description}</p> : null}
              {selected.knowledgeSource ? <p className="mt-1 text-sm text-[var(--dim)]">Learned from {selected.knowledgeSource}.</p> : null}
            </>
          ) : null}
          {selRank === 3 ? (
            <>
              {selected.notes ? <p className="mt-1 text-base text-[var(--text)]"><strong>Notes:</strong> {selected.notes}</p> : null}
              {selPeople.length > 0 ? (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-[var(--text)]">People met here</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {selPeople.map((n) => (
                      <button key={n.id} type="button" className={chipCls} aria-label={`Open the card for ${n.name}`} onClick={() => setSelectedNpcId(n.id)}>
                        <User size={13} /> {n.name} · {n.role || n.disposition}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {selQuests.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {selQuests.map((q) => <span key={q.id} className={chipCls}><ScrollText size={13} /> {q.title} · {q.status}</span>)}
                </div>
              ) : null}
            </>
          ) : null}
          {selRank === 2 && selQuests.filter((q) => q.status === "active").length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {selQuests.filter((q) => q.status === "active").map((q) => <span key={q.id} className={chipCls}><ScrollText size={13} /> Open contract tied here: {q.title}</span>)}
            </div>
          ) : null}
          {currentLoc?.id !== selected.id ? <p className="mt-2 text-sm text-[var(--dim)]">To go there, tell the DM in Chronicle that you set out. The journey will take the time above, the day and the light will move by it, and the road will roll its dice openly.</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={ghostCls} onClick={() => openLocForm(selected)}>Edit</button>
            <button type="button" className={ghostCls} aria-label={`Delete place ${selected.name}`} onClick={() => delLoc.mutate(selected.id)}><Trash2 size={16} /> Delete</button>
          </div>
        </section>
      ) : (
        <section aria-label="Map guide" className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]">
          <ThinGoldFrame />
          <SectionTitle>Reading the atlas</SectionTitle>
          <p className="font-body mt-1 text-base text-[var(--text)]">Open a plate from the index, then tap any marker to read what the party knows of that place, and how long the road there would take from where the party stands. Places the party has only heard of give rumour, no more. The gold ringed portrait is {activeChar ? activeChar.name : "the party"}, standing at {data.campaign.currentLocation}, and it travels, plate to plate, when the story travels.</p>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>People</SectionTitle>
        <button type="button" className={ghostCls} aria-label={showSealed ? "Hide sealed people" : "Show sealed people"} onClick={() => setShowSealed(!showSealed)}>
          {showSealed ? <EyeOff size={16} /> : <Eye size={16} />} {showSealed ? "Sealed shown" : "Sealed hidden"}
        </button>
      </div>
      {npcs.map((n) => (
        <section key={n.id} aria-label={`Person ${n.name}`} className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]">
          <ThinGoldFrame />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-display runic-gold-text text-lg font-bold">{n.name}</h3>
            <span className={chipCls}>{n.isSealed ? "Sealed" : n.disposition}</span>
          </div>
          <p className="text-sm text-[var(--dim)]">{n.role}{n.locationName ? ` · ${n.locationName}` : ""}</p>
          {n.status ? <p className="mt-1 text-base text-[var(--text)]"><strong>Condition:</strong> {n.status}</p> : null}
          {n.description ? <p className="font-body mt-1 text-base text-[var(--text)]">{n.description}</p> : null}
          <div className="mt-2 flex gap-2">
            <button type="button" className={ghostCls} onClick={() => { setNpcForm(n); setNName(n.name); setNRole(n.role); setNLoc(n.locationName); setNDisp(n.disposition); setNDesc(n.description); setNSealed(n.isSealed); setNStatus(n.status); }}>Edit</button>
            <button type="button" className={ghostCls} aria-label={`Delete person ${n.name}`} onClick={() => delNpc.mutate(n.id)}><Trash2 size={16} /> Delete</button>
          </div>
        </section>
      ))}
      {npcForm === null ? <button type="button" className={btnCls} onClick={() => { setNpcForm("new"); setNName(""); setNRole(""); setNLoc(""); setNDisp("unknown"); setNDesc(""); setNSealed(false); setNStatus(""); }}><Plus size={17} /> Add a person</button> : (
        <form aria-label="Person form" className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]" onSubmit={(e) => { e.preventDefault(); if (!nName.trim()) { setErr("Give the person a name first."); return; } saveNpc.mutate(); }}>
          <ThinGoldFrame />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="n-name">Name</label><input id="n-name" className={inputCls} {...FIELDS.saveNpc.name} value={nName} onChange={(e) => setNName(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="n-role">Role</label><input id="n-role" className={inputCls} {...FIELDS.saveNpc.role} value={nRole} onChange={(e) => setNRole(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="n-loc">Where they are</label><input id="n-loc" className={inputCls} {...FIELDS.saveNpc.locationName} value={nLoc} onChange={(e) => setNLoc(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="n-disp">Disposition</label><input id="n-disp" className={inputCls} {...FIELDS.saveNpc.disposition} value={nDisp} onChange={(e) => setNDisp(e.target.value)} placeholder="friendly, wary, hostile…" /></div>
            <div><label className={labelCls} htmlFor="n-status">Condition</label><input id="n-status" className={inputCls} {...FIELDS.saveNpc.status} value={nStatus} onChange={(e) => setNStatus(e.target.value)} placeholder="injured, captive, recovering, at home…" /></div>
          </div>
          <div className="mt-3 grid gap-3">
            <div><label className={labelCls} htmlFor="n-desc">Description</label><textarea id="n-desc" className={inputCls} {...FIELDS.saveNpc.description} value={nDesc} onChange={(e) => setNDesc(e.target.value)} /></div>
            <label className="flex items-center gap-2 text-base text-[var(--text)]"><input type="checkbox" className="h-5 w-5" checked={nSealed} onChange={(e) => setNSealed(e.target.checked)} /> Sealed, behind the spoiler firewall</label>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={saveNpc.isPending}>Save person</button>
            <button type="button" className={ghostCls} onClick={() => setNpcForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <button type="button" className={ghostCls} aria-expanded={showAtlasList} aria-label={showAtlasList ? "Hide the atlas record list" : "Show the atlas record list for editing"} onClick={() => setShowAtlasList(!showAtlasList)}>
        {showAtlasList ? <ChevronDown size={16} /> : <ChevronDown size={16} className="-rotate-90" />} Atlas record and editing
      </button>
      {showAtlasList ? (
        <>
          {data.locations.map((l) => (
            <section key={l.id} aria-label={`Place ${l.name}`} className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]">
              <ThinGoldFrame />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-display runic-gold-text text-lg font-bold">{l.name}</h3>
                <span className={chipCls}>{KNOWLEDGE_LABEL[l.knowledgeLevel] ?? l.knowledgeLevel}{l.visited ? " · Visited" : ""}</span>
              </div>
              {l.description ? <p className="font-body mt-1 text-base text-[var(--text)]">{l.description}</p> : null}
              {l.notes ? <p className="mt-1 text-base text-[var(--text)]"><strong>Notes:</strong> {l.notes}</p> : null}
              <div className="mt-2 flex gap-2">
                <button type="button" className={ghostCls} onClick={() => openLocForm(l)}>Edit</button>
                <button type="button" className={ghostCls} aria-label={`Delete place ${l.name}`} onClick={() => delLoc.mutate(l.id)}><Trash2 size={16} /> Delete</button>
              </div>
            </section>
          ))}
        </>
      ) : null}
      {locForm === null ? <button type="button" className={btnCls} onClick={() => openLocForm("new")}><Plus size={17} /> Add a place</button> : (
        <form aria-label="Place form" className="relative rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-[22px]" onSubmit={(e) => { e.preventDefault(); if (!lName.trim()) { setErr("Give the place a name first."); return; } saveLoc.mutate(); }}>
          <ThinGoldFrame />
          <div className="grid gap-3">
            <div><label className={labelCls} htmlFor="l-name">Name</label><input id="l-name" className={inputCls} {...FIELDS.saveLocation.name} value={lName} onChange={(e) => setLName(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="l-desc">Description</label><textarea id="l-desc" className={inputCls} {...FIELDS.saveLocation.description} value={lDesc} onChange={(e) => setLDesc(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="l-notes">Notes</label><textarea id="l-notes" className={inputCls} {...FIELDS.saveLocation.notes} value={lNotes} onChange={(e) => setLNotes(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="l-knowledge">What the party knows of it</label>
              <select id="l-knowledge" className={inputCls} {...FIELDS.saveLocation.knowledgeLevel} value={lKnowledge} onChange={(e) => setLKnowledge(e.target.value)}>
                <option value="unknown">Not yet learned</option>
                <option value="heard">Heard of, rumour only</option>
                <option value="known">Known in real detail</option>
                <option value="visited">Visited</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-base text-[var(--text)]"><input type="checkbox" className="h-5 w-5" checked={lVisited} onChange={(e) => setLVisited(e.target.checked)} /> The party has been here</label>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={btnCls} disabled={saveLoc.isPending}>Save place</button>
            <button type="button" className={ghostCls} onClick={() => setLocForm(null)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------------- Campaign ---------------- */

// Memory Inspector: what the player character actually knows, and
// nothing else. PC-known facts only, there is no spoiler toggle and
// this never shows the DM's context. Below the facts, the memory
// system's own health in counts and verdicts only.
function MemoryInspector() {
  const inspector = useQuery({ queryKey: ["memory-inspector"], queryFn: async () => await api.getMemoryInspector({}) });
  const status = useQuery({ queryKey: ["memory-status"], queryFn: async () => await api.getMemoryStatus({}) });
  const facts = inspector.data?.facts ?? [];
  const st = status.data;
  return (
    <section aria-label="Memory Inspector" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
      <SectionTitle>Memory Inspector</SectionTitle>
      <p className="mt-1 text-base text-[var(--text)]">What {facts.length > 0 ? "your character" : "the party"} has actually learned, in the order it was learned. If it is not here, your character does not know it yet.</p>
      {inspector.isLoading ? <p className="mt-2 text-[var(--dim)]">Opening the memory…</p> : null}
      {inspector.isError ? <p className="mt-2 text-[var(--dim)]">The memory could not be opened just now.</p> : null}
      {facts.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {facts.map((f, i) => (
            <li key={i} className="rounded-lg runic-panel bg-[var(--surface2)] p-3 text-base text-[var(--text)]">
              {f.fact}
              {f.source ? <span className="block text-xs text-[var(--dim)]">Learned from: {f.source}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {!inspector.isLoading && facts.length === 0 ? <p className="mt-2 text-[var(--dim)]">Nothing recorded yet. Facts land here as the story is played and classified.</p> : null}
      {st ? (
        <p className="mt-3 text-sm text-[var(--dim)]">
          Memory v2 is {st.live ? "live in the turn path" : "built and standing by"}. Chronicle classified: {st.entriesIndexed} of {st.entriesTotal} entries, {st.beatsEligible} eligible beats from {st.beatsStored} stored{st.beatsQuarantined > 0 ? `, ${st.beatsQuarantined} quarantined` : ""}{st.beatsRedacted > 0 ? `, ${st.beatsRedacted} redacted` : ""}
          {st.gate ? <> · Probe gate: {st.gate.probesRun} probes, {st.gate.leaks} leaks, {st.gate.pass ? "passed" : "not passed"} · Retrieval eval: {st.gate.eval.passed} of {st.gate.eval.total}</> : null}
          {st.fullContextFallbackArmed ? " · Full-context fallback armed (corpus under 80,000 tokens)" : ""}
        </p>
      ) : null}
    </section>
  );
}

function CampaignView({ data }: { data: State }) {
  const queryClient = useQueryClient();
  const c = data.campaign;
  const [title, setTitle] = useState(c.title); const [setting, setSetting] = useState(c.setting); const [premise, setPremise] = useState(c.premise);
  const [loc, setLoc] = useState(c.currentLocation); const [session, setSession] = useState(c.sessionNumber);
  const [resume, setResume] = useState(c.resumeText); const [nextBeat, setNextBeat] = useState(c.nextBeat);
  const [dmNotes, setDmNotes] = useState(c.dmNotes); const [palette, setPalette] = useState(c.worldPalette);
  const [err, setErr] = useState(""); const [saved, setSaved] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const save = useMutation({
    mutationFn: async () => await api.updateCampaign({ title: title.trim(), setting, premise, currentLocation: loc, sessionNumber: session, resumeText: resume, nextBeat, dmNotes, worldPalette: palette }),
    onSuccess: () => { setSaved("Campaign card saved."); setErr(""); invalidate(); },
    onError: (e) => setErr(e instanceof Error ? e.message : "That did not save."),
  });
  const newSession = useMutation({ mutationFn: async () => await api.startNewSession({}), onSuccess: invalidate, onError: (e) => setErr(e instanceof Error ? e.message : "That did not work.") });
  const reset = useMutation({ mutationFn: async () => await api.resetCampaign({ confirm: true }), onSuccess: () => { setConfirmReset(false); invalidate(); }, onError: (e) => setErr(e instanceof Error ? e.message : "Restart failed.") });

  return (
    <div className="flex flex-col gap-4">
      <form aria-label="Campaign card" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) { setErr("Give the campaign a title first."); return; } save.mutate(); }}>
        <SectionTitle>The campaign card</SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">This is the resume card the next session opens with, the same job the framework's status card does: exactly where play stopped, and what happens next.</p>
        <div className="mt-3 grid gap-3">
          <div><label className={labelCls} htmlFor="c-title">Title</label><input id="c-title" className={inputCls} {...FIELDS.updateCampaign.title} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="c-setting">Setting</label><textarea id="c-setting" className={inputCls} {...FIELDS.updateCampaign.setting} value={setting} onChange={(e) => setSetting(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="c-palette">Tone and world palette</label><textarea id="c-palette" className={inputCls} {...FIELDS.updateCampaign.worldPalette} value={palette} onChange={(e) => setPalette(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="c-premise">Premise and opening hook</label><textarea id="c-premise" className={`${inputCls} min-h-24`} {...FIELDS.updateCampaign.premise} value={premise} onChange={(e) => setPremise(e.target.value)} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="c-loc">Current location</label><input id="c-loc" className={inputCls} {...FIELDS.updateCampaign.currentLocation} value={loc} onChange={(e) => setLoc(e.target.value)} /></div>
            <div><label className={labelCls} htmlFor="c-session">Session number</label><input id="c-session" className={inputCls} type="number" {...FIELDS.updateCampaign.sessionNumber} value={session} onChange={(e) => setSession(Number(e.target.value))} /></div>
          </div>
          <div><label className={labelCls} htmlFor="c-resume">Where play stopped (resume)</label><textarea id="c-resume" className={`${inputCls} min-h-24`} {...FIELDS.updateCampaign.resumeText} value={resume} onChange={(e) => setResume(e.target.value)} /></div>
          <div><label className={labelCls} htmlFor="c-next">Next beat</label><textarea id="c-next" className={inputCls} {...FIELDS.updateCampaign.nextBeat} value={nextBeat} onChange={(e) => setNextBeat(e.target.value)} /></div>
          <div>
            <label className={labelCls} htmlFor="c-dm">DM Reserve, sealed notes</label>
            <textarea id="c-dm" className={`${inputCls} min-h-28`} {...FIELDS.updateCampaign.dmNotes} value={dmNotes} onChange={(e) => setDmNotes(e.target.value)} />
            <p className="mt-1 text-sm text-[var(--dim)]">Sealed truth behind the spoiler firewall. The DM narration uses it for consistency and never states it until the fiction earns it. Keep this hidden from other players in the room.</p>
          </div>
        </div>
        {err ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{err}</p> : null}
        {saved ? <p className="mt-2 text-sm font-semibold text-[var(--text)]">{saved}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className={btnCls} disabled={save.isPending}>Save campaign card</button>
          <button type="button" className={ghostCls} disabled={newSession.isPending} onClick={() => newSession.mutate()}>Wrap and start session {c.sessionNumber + 1}</button>
        </div>
      </form>

      <MemoryInspector />

      <section aria-label="Dice log" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Dices size={19} /> Honest dice log</span></SectionTitle>
        {data.rolls.length === 0 ? <p className="mt-1 text-[var(--dim)]">No rolls yet. Every roll made in the dice tray lands here, dice by dice, and in Chronicle.</p> : null}
        <ul className="mt-2 flex flex-col gap-2">
          {data.rolls.map((r) => (
            <li key={r.id} className="rounded-lg runic-panel bg-[var(--surface2)] p-3 text-base text-[var(--text)]">
              <strong>{r.notation}</strong>{r.purpose ? ` for ${r.purpose}` : ""}{r.characterName ? `, ${r.characterName}` : ""}: [{r.diceResults.join(", ")}]{r.modifier !== 0 ? ` ${r.modifier > 0 ? "+" : ""}${r.modifier}` : ""} = <strong>{r.total}</strong>{r.outcomeBand ? ` · ${r.outcomeBand}` : ""}
              <span className="block text-xs text-[var(--dim)]">{new Date(r.createdAt).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Restart campaign" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle>Restart the campaign</SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">Clears Chronicle, dice log, contracts, pack, atlas, people and screenshots, and restores the starting world and opening hook. Character sheets are kept.</p>
        {confirmReset ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnCls} disabled={reset.isPending} onClick={() => reset.mutate()}>Yes, restart from the opening hook</button>
            <button type="button" className={ghostCls} onClick={() => setConfirmReset(false)}>Keep playing</button>
          </div>
        ) : (
          <button type="button" className={`${ghostCls} mt-3`} onClick={() => setConfirmReset(true)}><Trash2 size={16} /> Restart campaign</button>
        )}
      </section>

      <section aria-label="About this framework" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle>How this table runs</SectionTitle>
        <p className="font-body mt-1 text-base leading-relaxed text-[var(--text)]">Built on the open D&amp;D framework at github.com/hawaiidocpsb-dev/Claude-based-dnd-framework-complete (MIT): a persistent record that survives every session, a resume card, a spoiler firewall for sealed truth, and honest dice logged before outcomes are known. Solo, you play one character and the DM narrates. In the same room, each player adds their own character in the Party tab and you pass the phone for their turn.</p>
        <p className="font-body mt-2 text-base leading-relaxed text-[var(--text)]">Rules reference: <strong>{data.campaign.rulesReference}</strong>, the System Reference Document 5.2.1 by Wizards of the Coast LLC (CC BY 4.0), with the Open5e monster books as DM inspiration. The full reference, its attribution and a live monster search live in the Rules section.</p>
      </section>
    </div>
  );
}

/* ---------------- Rules: SRD 5.2.1 reference + Open5e monster inspiration ---------------- */

type SrdData = ApiResponse<typeof api, "getSrdReference">;
type MonsterHit = ApiResponse<typeof api, "searchMonsterInspiration">["monsters"][number];

function RulesView({ data }: { data: State }) {
  const srd = useQuery({ queryKey: ["srd-reference"], queryFn: () => api.getSrdReference({}) });
  const [filter, setFilter] = useState("");
  const [openRule, setOpenRule] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [askErr, setAskErr] = useState("");
  const ask = useMutation({
    mutationFn: async () => await api.askRulesQuestion({ question: question.trim() }),
    onError: (e) => setAskErr(e instanceof Error ? e.message : "That lookup did not work."),
  });
  const [mQuery, setMQuery] = useState("");
  const [mSource, setMSource] = useState("");
  const [mCr, setMCr] = useState("");
  const [mType, setMType] = useState("");
  const monsterSearch = useMutation({
    mutationFn: async () => await api.searchMonsterInspiration({ query: mQuery.trim(), sourceSlug: mSource, challengeRating: mCr.trim(), creatureType: mType, limit: 12 }),
  });
  const ref: SrdData | undefined = srd.data;
  const f = filter.trim().toLowerCase();
  const shownRules = ref ? ref.rules.filter((r) => !f || `${r.title} ${r.category} ${r.summary} ${r.keywords.join(" ")}`.toLowerCase().includes(f)) : [];
  const shownChapters = ref ? ref.chapters.filter((c) => !f || `${c.title} ${c.detail}`.toLowerCase().includes(f)) : [];
  const monsterResult: { ok: boolean; message: string; total: number; monsters: MonsterHit[] } | undefined = monsterSearch.data;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Rules reference, SRD 5.2.1" className="rounded-xl runic-card-chronicle border border-[var(--gold-dark)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Library size={19} /> Rules reference: SRD 5.2.1</span></SectionTitle>
        <p className="font-body mt-2 text-base leading-relaxed text-[var(--text)]">
          This campaign is ruled by the <strong>System Reference Document 5.2.1</strong>, the free core of the 2024 revised rules, published by Wizards of the Coast LLC on 1 May 2025. Every check, DC, action cost, spell and combat ruling at this table is decided under it, and the DM carries its digest in every narration. This section is the working copy: what the SRD contains, where each rule lives, and a plain summary of the rules this table uses most.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          Rules reference on the campaign card: <strong className="text-[var(--text)]">{data.campaign.rulesReference}</strong>. The SRD is a foundation, not the full Player's Handbook: {ref ? ref.meta.scopeNote : "some Handbook content, such as the Artificer, the Aasimar and the Beholder, is not in it, and for Clerics it includes the Life Domain, so a War Domain cleric's features come from that character's own sheet."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer" className={btnCls}><BookOpen size={16} /> SRD on D&amp;D Beyond <ExternalLink size={14} /></a>
          <a href="https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf" target="_blank" rel="noreferrer" className={ghostCls}><ScrollText size={16} /> Read the full SRD 5.2.1 PDF <ExternalLink size={14} /></a>
          <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer" className={ghostCls}><Scale size={16} /> CC BY 4.0 licence <ExternalLink size={14} /></a>
        </div>
        <div className="runic-panel mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3">
          <p className="text-sm font-semibold text-[var(--text)]">Attribution, as the SRD asks for it</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">This work includes material from the System Reference Document 5.2.1 (&ldquo;SRD 5.2.1&rdquo;) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.</p>
        </div>
      </section>

      <section aria-label="Ask the DM a rules question" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><MessageCircle size={19} /> Ask the DM a rules question</span></SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">Answered from the SRD index below, with the section and page for the full text. Try &ldquo;how does concentration work&rdquo;, &ldquo;what happens at 0 hit points&rdquo;, or &ldquo;can I grapple instead of attacking&rdquo;.</p>
        <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (question.trim().length < 3) { setAskErr("Ask a little more than that, name the rule or the situation."); return; } setAskErr(""); ask.mutate(); }}>
          <label className={labelCls} htmlFor="rules-q">Your question</label>
          <div className="flex flex-wrap gap-2">
            <input id="rules-q" className={`${inputCls} min-w-0 flex-1`} {...FIELDS.askRulesQuestion.question} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="How does an Opportunity Attack work?" />
            <button type="submit" className={btnCls} disabled={ask.isPending}><Search size={16} /> {ask.isPending ? "Looking it up…" : "Look it up"}</button>
          </div>
          {askErr ? <p className="text-sm font-semibold text-[var(--accent)]">{askErr}</p> : null}
        </form>
        {ask.data ? (
          <div className="mt-3 rounded-lg border border-dashed border-[var(--gold)] p-3" aria-live="polite">
            <p className="font-body whitespace-pre-wrap text-base leading-relaxed text-[var(--text)]">{ask.data.answer}</p>
            {ask.data.sources.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1">
                {ask.data.sources.map((s) => (
                  <li key={s.title} className="text-sm text-[var(--dim)]"><strong className="text-[var(--text)]">{s.title}</strong> · {s.category} · SRD 5.2.1 page {s.page}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-label="SRD contents and rules index" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><BookOpen size={19} /> Contents and rules index</span></SectionTitle>
        <div className="mt-3">
          <label className={labelCls} htmlFor="rules-filter">Search the reference</label>
          <input id="rules-filter" className={inputCls} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="concentration, death saves, Cleric, grapple…" aria-label="Search the SRD contents and rules index" />
        </div>
        {srd.isPending ? <p className="mt-3 text-[var(--dim)]">Opening the reference…</p> : null}
        {srd.error ? (
          <div className="mt-3">
            <p className="text-[var(--text)]">The reference did not open.</p>
            <button type="button" className={`${btnCls} mt-2`} onClick={() => srd.refetch()}>Try again</button>
          </div>
        ) : null}
        {ref ? (
          <>
            <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-[var(--gold)]">What is in SRD 5.2.1</h3>
            {shownChapters.length === 0 ? <p className="mt-1 text-[var(--dim)]">No part of the contents matches that search.</p> : null}
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {shownChapters.map((c) => (
                <li key={c.title} className="rounded-lg runic-panel bg-[var(--surface2)] p-3">
                  <p className="text-base font-semibold text-[var(--text)]">{c.title} <span className="text-sm font-normal text-[var(--dim)]">· page {c.page}</span></p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{c.detail}</p>
                </li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-[var(--gold)]">The rules this table uses, in plain words</h3>
            <p className="mt-1 text-sm text-[var(--dim)]">Short summaries written for this table, each with the SRD page where the full rule lives. Tap one to read it.</p>
            {shownRules.length === 0 ? <p className="mt-2 text-[var(--dim)]">No rule in the index matches that search. Try the Ask the DM box above, or the full PDF.</p> : null}
            <ul className="mt-2 flex flex-col gap-2">
              {shownRules.map((r) => {
                const open = openRule === r.id;
                return (
                  <li key={r.id} className="rounded-lg runic-panel bg-[var(--surface2)]">
                    <button type="button" className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left" aria-expanded={open} aria-label={`${open ? "Close" : "Read"} the rule: ${r.title}`}
                      onClick={() => setOpenRule(open ? null : r.id)}>
                      <span className="text-base font-semibold text-[var(--text)]">{r.title} <span className="text-sm font-normal text-[var(--dim)]">· {r.category} · p. {r.page}</span></span>
                      <ChevronDown size={17} className={`shrink-0 text-[var(--gold)] transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open ? <p className="font-body px-3 pb-3 text-base leading-relaxed text-[var(--text)]">{r.summary}</p> : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </section>

      <section aria-label="Monster inspiration from Open5e" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Sparkles size={19} /> Monster inspiration: Open5e</span></SectionTitle>
        <p className="font-body mt-2 text-base leading-relaxed text-[var(--text)]">
          The SRD's own bestiary is deliberately small, so the DM also keeps a wider inspiration shelf: the monster books aggregated by <strong>Open5e</strong>, all openly licensed Open Game Content. Inspiration only, never canon: the DM reskins what it borrows into Aldermark, keeps the challenge honest under SRD 5.2.1, and nothing here can change what is already true in the fiction. Search the live Open5e API below, 3,207 monsters across all its sources when last checked.
        </p>
        {ref ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {ref.monsterSources.map((s) => (
              <li key={s.slug} className="rounded-lg runic-panel bg-[var(--surface2)] p-3">
                <p className="text-base font-semibold text-[var(--text)]">{s.title} <span className="text-sm font-normal text-[var(--dim)]">· {s.publisher}{s.monsters !== null ? ` · ${s.monsters} monsters` : ""}</span></p>
                <p className="mt-0.5 text-sm leading-relaxed text-[var(--dim)]">{s.note}</p>
                <p className="mt-1 text-sm"><a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-[var(--gold)] underline underline-offset-2">The book <ExternalLink size={12} className="inline" /></a> <span className="text-[var(--dim)]">· {s.licence}</span></p>
              </li>
            ))}
          </ul>
        ) : null}
        <form className="mt-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); monsterSearch.mutate(); }} aria-label="Search Open5e monsters">
          <div>
            <label className={labelCls} htmlFor="m-q">Creature name or word</label>
            <input id="m-q" className={inputCls} {...FIELDS.searchMonsterInspiration.query} value={mQuery} onChange={(e) => setMQuery(e.target.value)} placeholder="griffon, sea, hag, wolf…" />
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label className={labelCls} htmlFor="m-source">Source book</label>
              <select id="m-source" className={inputCls} value={mSource} onChange={(e) => setMSource(e.target.value)}>
                <option value="">All sources</option>
                {ref ? ref.monsterSources.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>) : null}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="m-cr">Challenge rating</label>
              <input id="m-cr" className={inputCls} {...FIELDS.searchMonsterInspiration.challengeRating} value={mCr} onChange={(e) => setMCr(e.target.value)} placeholder="2, 1/2, 5…" />
            </div>
            <div>
              <label className={labelCls} htmlFor="m-type">Type</label>
              <select id="m-type" className={inputCls} value={mType} onChange={(e) => setMType(e.target.value)}>
                <option value="">Any type</option>
                {["Aberration", "Beast", "Celestial", "Construct", "Dragon", "Elemental", "Fey", "Fiend", "Giant", "Humanoid", "Monstrosity", "Ooze", "Plant", "Undead"].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div>
            <button type="submit" className={btnCls} disabled={monsterSearch.isPending}><Search size={16} /> {monsterSearch.isPending ? "Searching Open5e…" : "Search for inspiration"}</button>
          </div>
        </form>
        {monsterSearch.isError ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">That search did not work. Try again in a moment.</p> : null}
        {monsterResult ? (
          <div className="mt-3" aria-live="polite">
            {monsterResult.ok ? (
              <>
                <p className="text-sm text-[var(--dim)]">{monsterResult.total} matching creatures in Open5e. Showing {monsterResult.monsters.length}. Inspiration for the DM to reskin, with each creature's own source credited.</p>
                {monsterResult.monsters.length === 0 ? <p className="mt-2 text-[var(--text)]">Nothing matched. Loosen the filters, or try a broader word.</p> : null}
                <ul className="mt-2 flex flex-col gap-2">
                  {monsterResult.monsters.map((m) => (
                    <li key={`${m.sourceSlug}-${m.slug}`} className="rounded-lg runic-panel bg-[var(--surface2)] p-3">
                      <p className="text-base font-semibold text-[var(--text)]">{m.name} <span className="text-sm font-normal text-[var(--dim)]">· CR {m.challengeRating} · {m.size} {m.creatureType}</span></p>
                      <p className="mt-0.5 text-sm text-[var(--dim)]">AC {m.armorClass} · {m.hitPoints} HP{m.alignment ? ` · ${m.alignment}` : ""} · from <strong className="text-[var(--text)]">{m.sourceTitle}</strong> via Open5e</p>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-[var(--text)]">{monsterResult.message}</p>
            )}
          </div>
        ) : null}
        <p className="mt-3 text-sm text-[var(--dim)]">
          Browse everything at <a href="https://open5e.com/monsters" target="_blank" rel="noreferrer" className="font-semibold text-[var(--gold)] underline underline-offset-2">Open5e monsters <ExternalLink size={12} className="inline" /></a>. {ref ? ref.monsterMeta.licenceNote : ""}
        </p>
      </section>
    </div>
  );
}

/* ---------------- Settings ---------------- */

function SettingsView({ data, audio }: { data: State; audio: AudioPrefs }) {
  const { ambienceOn, diceSoundOn, volume, setAmbienceOn, setDiceSoundOn, setVolume } = audio;
  const queryClient = useQueryClient();
  const [narrationToggleErr, setNarrationToggleErr] = useState("");
  const narrationToggle = useMutation({
    mutationFn: async (enabled: boolean) => await api.setNarrationEnabled({ enabled }),
    onSuccess: () => { setNarrationToggleErr(""); queryClient.invalidateQueries({ queryKey: ["state"] }); },
    onError: (e) => setNarrationToggleErr(e instanceof Error ? e.message : "The narration setting did not save."),
  });
  const latestNarration = [...data.story].reverse().find((s) => s.kind === "narration");
  const latestSnapshot = latestNarration ? parseSnapshot(latestNarration.sceneSnapshot) : null;
  // Same read as the Play tab: the campaign's current engine weather
  // is the authority, with the story snapshot and painting as history.
  const weatherInfo = detectWeather(data.campaign.currentWeather, latestSnapshot?.weather ?? "", data.sceneImage?.weather ?? "", latestNarration?.content ?? "");
  const weatherLabel = data.campaign.currentWeather || latestSnapshot?.weather || data.sceneImage?.weather || weatherInfo.label || "";
  const timeOfDay = timeFromStoryText(latestNarration?.content ?? "") || latestSnapshot?.timeOfDay || timeFromStoryText(data.sceneImage?.brief ?? "") || data.sceneImage?.timeOfDay || data.campaign.timeOfDay || "";
  const scene: SceneId = detectScene(data.campaign.currentLocation, latestNarration?.content ?? "", data.campaign.nextBeat, weatherLabel);
  const sceneInfo = SCENES[scene];
  const ambLabel = ambienceLabel(scene, weatherLabel, weatherInfo.kind, timeOfDay);
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Sound settings" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Waves size={19} /> Sound</span></SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">
          <strong>Ambience now: {ambLabel}.</strong> {sceneInfo.description} The ambience is real field recordings, not generated sounds: one recording for the place you are in, with a second recording for the story's weather ({weatherLabel || "not yet established"}) mixed quietly over it. When the scene or the weather changes, the recordings crossfade rather than cut.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Audio toggles">
          <button type="button" className={ambienceOn ? btnCls : ghostCls} aria-pressed={ambienceOn} aria-label="Toggle scene ambience"
            onClick={() => setAmbienceOn(!ambienceOn)}>
            <Waves size={16} /> Ambience {ambienceOn ? "on" : "off"}
          </button>
          <button type="button" className={diceSoundOn ? btnCls : ghostCls} aria-pressed={diceSoundOn} aria-label="Toggle dice roll sounds"
            onClick={() => { const next = !diceSoundOn; setDiceSoundOn(next); if (next) playDiceSound(); }}>
            <Dices size={16} /> Dice sounds {diceSoundOn ? "on" : "off"}
          </button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <label className={labelCls} htmlFor="amb-volume" style={{ marginBottom: 0 }}>Ambience volume</label>
          <input id="amb-volume" type="range" min={0} max={1} step={0.05} value={volume} aria-label="Ambience volume"
            onChange={(e) => setVolume(Number(e.target.value))} className="flex-1" />
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">These settings apply on the Play tab, where the ambience and dice sounds play while the story is in front of you.</p>
      </section>
      <section aria-label="Narration voice settings" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><Mic size={19} /> Narration voice</span></SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">
          New DM narration and NPC dialogue entries are recorded in the background in <strong>Bantering Oak's</strong> voice, British, very deep and wry, older. The text lands at once as always; the Play button appears on the entry when its clip is ready, and every later play is instant because the recording is stored with the entry, at roughly half a megabyte per entry. Player actions, dice lines and ledger lines are never recorded. Entries from before the voice arrived are not recorded in bulk: each one carries its own Narrate button in the Chronicle, so any single past entry can be recorded on tap.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Narration toggle">
          <button type="button" className={data.campaign.narrationEnabled ? btnCls : ghostCls} aria-pressed={data.campaign.narrationEnabled} aria-label="Toggle automatic Bantering Oak narration for new Chronicle entries"
            disabled={narrationToggle.isPending}
            onClick={() => narrationToggle.mutate(!data.campaign.narrationEnabled)}>
            <Mic size={16} /> Auto narration {data.campaign.narrationEnabled ? "on" : "off"}
          </button>
        </div>
        {narrationToggleErr ? <p role="alert" className="mt-2 text-sm font-semibold text-[var(--accent)]">{narrationToggleErr}</p> : null}
        <p className="mt-2 text-sm text-[var(--dim)]">With auto narration off, the game is text only again and nothing new is recorded; entries already recorded keep their Play buttons, and any entry can still be narrated one at a time from its Narrate button.</p>
      </section>
      <section aria-label="How your words become game state" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><ScrollText size={19} /> How your words become game state</span></SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">
          Everything you type or say into the action box, the Talk box, or the turn menu goes through the same pipeline before the turn closes, so the story and the records can never drift apart:
        </p>
        <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-base text-[var(--text)]">
          <li><strong>Intent first.</strong> The DM reads your action and sorts the turn into intents: a transaction, a journey, meeting someone, learning something, a fight, a spell or feature, quest progress, a rest, or plain conversation. A turn can hold several at once.</li>
          <li><strong>Each intent is routed to the systems it touches.</strong> A transaction updates your Pack (items added, removed, or counted down, owned by the character who holds them), your coin purse, and consumable counts together, money and goods in one record. A journey moves you on the atlas, advances the campaign clock, and marks places visited. Meeting someone files them in People and checks what they should know. A finished quest changes its status, credits any stated reward, and enters the shared rumour ledger, the one source every NPC checks before speaking, filtered by where they live, their role and trade, who they know, and how long the news has had to travel.</li>
          <li><strong>Everything lands in the same turn as the prose.</strong> The DM produces a structured record alongside the narration, the engine applies all of it at once, and every change earns a Ledger line in the Chronicle naming what moved, between whom, and the price if there was one.</li>
          <li><strong>A reconciliation pass closes the turn.</strong> The finished narration is read once more, and anything it plainly did that the record missed, a pack item used up or given away, a clear coin amount, a quest plainly closed, is applied before the turn ends and marked as reconciled in the Chronicle. If a purchase ever debits your purse again, the goods will be in your Pack in the same turn.</li>
        </ol>
      </section>
      <section aria-label="Ambience recording credits" className="rounded-xl runic-card border border-[var(--border)] bg-[var(--surface)] p-4">
        <SectionTitle><span className="inline-flex items-center gap-2"><BookOpen size={19} /> Ambience recordings</span></SectionTitle>
        <p className="mt-1 text-base text-[var(--text)]">
          Every ambience track is a real recording from Freesound, released under Creative Commons 0 (public domain), trimmed into a seamless loop for this table. If one ever sounds wrong for the setting, modern traffic, clear modern speech, anything like that, it can be swapped for another recording.
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {AMBIENCE_CREDITS.map((c) => (
            <li key={c.sourceUrl} className="rounded-lg runic-panel bg-[var(--surface2)] px-3 py-2">
              <p className="text-base font-semibold text-[var(--text)]">{c.plays}</p>
              <p className="text-sm text-[var(--dim)]">
                “{c.title}” by {c.author} · {c.source} · {c.licence} ·{" "}
                <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--gold)] underline underline-offset-2">Recording page</a>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------------- Floating dice tray ---------------- */

const TRAY_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

// Navigation sweep: the dice tray no longer has a floating button of
// its own. It renders embedded inside the turn menu's More section
// (portrait, More, Dice tray: three taps), so `embedded` shows the
// panel inline with no fixed wrapper and no close button.
function DiceTray({ characters, audio, playOwnSound, embedded = false }: { characters: Character[]; audio: AudioPrefs; playOwnSound: boolean; embedded?: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [modifier, setModifier] = useState(0);
  const [mode, setMode] = useState<"normal" | "advantage" | "disadvantage">("normal");
  const [charId, setCharId] = useState<number | undefined>(undefined);
  const [results, setResults] = useState<{ label: string; text: string; total: number }[]>([]);
  const [trayErr, setTrayErr] = useState("");
  const roller = characters.find((c) => c.id === charId) ?? characters[0];

  const selected = TRAY_DICE.filter((d) => (counts[d] ?? 0) > 0);
  const totalDice = selected.reduce((a, d) => a + (counts[d] ?? 0), 0);
  const singleD20 = totalDice === 1 && (counts[20] ?? 0) === 1;
  const effMode = singleD20 ? mode : "normal";
  const summary = selected.map((d) => `${counts[d]}d${d}`).join(" + ") + (modifier !== 0 ? ` ${modifier > 0 ? "+" : "−"} ${Math.abs(modifier)}` : "");
  const grandTotal = results.reduce((a, r) => a + r.total, 0);

  const rollMut = useMutation({
    mutationFn: async () => {
      const out: { label: string; text: string; total: number }[] = [];
      let first = true;
      for (const d of selected) {
        const count = counts[d] ?? 0;
        const modHere = first ? modifier : 0;
        const notation = `${count}d${d}${modHere !== 0 ? (modHere > 0 ? `+${modHere}` : `${modHere}`) : ""}`;
        const r = await api.rollDice({ notation, purpose: "", characterName: roller?.name ?? "", free: true, mode: first ? effMode : "normal" });
        out.push({
          label: notation,
          text: `[${r.diceResults.join(", ")}]${r.modifier !== 0 ? ` ${fmtMod(r.modifier)}` : ""} = ${r.total}${r.outcomeBand ? ` · ${r.outcomeBand}` : ""}`,
          total: r.total,
        });
        first = false;
      }
      return out;
    },
    onSuccess: (out) => {
      setResults(out);
      setTrayErr("");
      // On the Play tab the chronicle's own dice-sound effect plays when the
      // roll lands, so the tray only plays its own sound on the Party tab.
      if (audio.diceSoundOn && playOwnSound) playDiceSound();
      queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => setTrayErr(e instanceof Error ? e.message : "That roll did not work."),
  });

  function resetSelection() {
    setCounts({});
    setModifier(0);
    setMode("normal");
  }

  if (!open && !embedded) {
    // No floating dice button any more: the tray is reached through
    // the turn menu's More section, where it is rendered embedded.
    return null;
  }

  return (
    <div className={embedded ? "" : "fixed inset-x-0 bottom-0 z-50"}>
      <div className={embedded ? "rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3" : "mx-auto max-h-[86dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-xl runic-pop border-t-2 border-[var(--gold)] bg-[var(--surface)] p-4 pb-safe shadow-2xl"}>
        {embedded ? null : (
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display runic-gold-text text-lg font-bold">Roll dice</h2>
          <button type="button" className={ghostCls} aria-label="Close the dice tray" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        )}

        {characters.length > 0 ? (
          <div className="mt-2">
            <label className={labelCls} htmlFor="tray-roller">Rolling as</label>
            <select id="tray-roller" className={inputCls} value={roller?.id ?? ""} onChange={(e) => setCharId(Number(e.target.value) || undefined)}>
              {characters.map((c) => <option key={c.id} value={c.id}>{c.name}{c.playerName ? ` (${c.playerName})` : ""}</option>)}
            </select>
            <p className="mt-1 text-sm text-[var(--dim)]">Rolling to everyone at the table: the roll is credited to this character in Chronicle.</p>
          </div>
        ) : null}

        <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Choose dice, tap a die to add one">
          {TRAY_DICE.map((d) => {
            const n = counts[d] ?? 0;
            return (
              <button key={d} type="button" className={`runic-tile relative flex min-h-[64px] flex-col items-center justify-center rounded-lg border p-2 ${n > 0 ? "runic-tile-active border-[var(--gold)] bg-[var(--surface2)]" : "border-[var(--border)] bg-[var(--surface)]"}`}
                aria-label={`Add one d${d}${n > 0 ? `, ${n} selected` : ""}`} aria-pressed={n > 0}
                onClick={() => setCounts((prev) => ({ ...prev, [d]: Math.min(10, (prev[d] ?? 0) + 1) }))}>
                <Dices size={22} className="text-[var(--text)]" />
                <span className="mt-0.5 text-sm font-bold text-[var(--text)]">d{d}</span>
                {n > 0 ? <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-[var(--on-accent)]">{n}</span> : null}
              </button>
            );
          })}
        </div>
        <div className="runic-panel mt-2 flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className="text-sm font-bold text-[var(--dim)]">MODIFIER</span>
          <div className="flex items-center gap-2">
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border)]" aria-label="Decrease the modifier" onClick={() => setModifier((m) => Math.max(-10, m - 1))}><Minus size={16} /></button>
            <span className="w-10 text-center font-display runic-gold-text text-lg font-bold">{fmtMod(modifier)}</span>
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border)]" aria-label="Increase the modifier" onClick={() => setModifier((m) => Math.min(10, m + 1))}><Plus size={16} /></button>
          </div>
        </div>

        {singleD20 ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Advantage or disadvantage for this d20 roll">
            {(["normal", "advantage", "disadvantage"] as const).map((m) => (
              <button key={m} type="button" className={mode === m ? btnCls : ghostCls} aria-pressed={mode === m}
                aria-label={m === "normal" ? "Roll the d20 normally" : `Roll the d20 with ${m}`}
                onClick={() => setMode(m)}>
                {m === "normal" ? "Normal" : m === "advantage" ? "Advantage" : "Disadvantage"}
              </button>
            ))}
          </div>
        ) : null}

        <p className="mt-3 text-base text-[var(--text)]" aria-live="polite">
          {totalDice > 0 ? <>Ready: <strong>{summary}</strong>{effMode !== "normal" ? <> with {effMode}</> : null}</> : "Tap dice above to build your roll."}
        </p>

        {results.length > 0 ? (
          <div className="mt-2 rounded-lg border border-dashed border-[var(--gold)] p-3" aria-live="polite">
            {results.map((r) => (
              <p key={r.label} className="text-base text-[var(--text)]"><strong>{r.label}</strong>: {r.text}</p>
            ))}
            {results.length > 1 ? <p className="mt-1 text-base text-[var(--text)]"><strong>Combined total: {grandTotal}</strong></p> : null}
            <p className="mt-1 text-sm text-[var(--dim)]">Logged in Chronicle and the dice log. Tray rolls are free rolls, they never hold the story waiting.</p>
          </div>
        ) : null}
        {trayErr ? <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{trayErr}</p> : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={ghostCls} onClick={resetSelection}>Reset</button>
          <button type="button" className={`${btnCls} flex-1`} disabled={totalDice === 0 || rollMut.isPending}
            aria-label="Roll the selected dice" onClick={() => rollMut.mutate()}>
            <Dices size={17} /> {rollMut.isPending ? "Rolling…" : "Roll"}
          </button>
          <button type="button" className={ghostCls} aria-label="Clear the dice and the result"
            onClick={() => { resetSelection(); setResults([]); }}>
            <Eraser size={16} /> Clear dice
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Character hub: sheet pop-out with the app navigation ---------------- */

// Restructure Iteration 2: the floating character profile button is the
// single hub of the whole Space. There is no bottom menu bar any more:
// the pop-out it opens carries, at its top, the navigation the bottom
// bar held (Party, Contracts, Play, Campaign, Rules, Settings, with
// Play at the right-hand end of the first row for a right thumb;
// Pack and World are not hub tiles, they live in other areas, and
// the sound settings live in the Settings section itself, not on a
// parent row in the hub), and below it the character sheet, laid out the
// D&D Beyond way since 8 Dec 2026: name centred over a stat band
// (armour shield, initiative pentagon, portrait, hit point box),
// a rest / settings / conditions utility row, ornate ability plaques,
// and saving throw and senses pills side by side, with the collapsible
// sections (skills, attacks and spells, features, equipment, notes,
// experience) below. Tapping a section closes the hub and opens that
// section. The hub renders on
// every section, outside the per-tab error boundary, so navigation is
// always reachable even if a section fails to open. One tap on a badge
// rolls that check for real, and a tap that answers the DM's prompted
// check is narrated by the DM straight away.
function CharacterSheetTray({ characters, uploads, items = [], audio, pendingCheck, open, setOpen, combatActive = false, currentTab, onNavigate }: {
  characters: Character[];
  uploads: UploadRow[];
  items?: Item[];
  audio: AudioPrefs;
  pendingCheck: PendingCheck;
  open: boolean;
  setOpen: (open: boolean) => void;
  combatActive?: boolean;
  currentTab: TabId;
  onNavigate: (tab: TabId) => void;
}) {
  const [charId, setCharId] = useState<number | undefined>(undefined);
  const sheetChar = characters.find((c) => c.id === charId) ?? characters[0];

  if (!open) {
    return (
      <button type="button" aria-label="Open my character sheet and sections" aria-expanded={open} onClick={() => setOpen(true)}
        className="runic-portrait fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-[var(--surface)] text-[var(--gold)] shadow-[var(--shadow-pop)]">
        <BookOpen size={28} />
      </button>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50">
      <div className="mx-auto max-h-[88dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-xl runic-pop border-t-2 border-[var(--gold)] bg-[var(--surface)] p-4 pb-safe shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display runic-gold-text text-lg font-bold">Character and sections</h2>
          <button type="button" className={ghostCls} aria-label="Close my character sheet" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <div className="runic-divider mt-3" aria-hidden="true"><span /></div>

        <nav aria-label="Campaign sections" className="mt-3">
          <div className="grid grid-cols-3 gap-1.5">
            {HUB_TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-label={`Open ${label}`} aria-current={currentTab === id ? "page" : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs font-semibold ${currentTab === id ? "runic-tile runic-tile-active border-[var(--gold)] bg-[var(--surface2)] text-[var(--accent)]" : "runic-tile border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"}`}
                onClick={() => { setOpen(false); onNavigate(id); }}>
                <Icon size={19} /> {label}
              </button>
            ))}
          </div>
        </nav>

        {characters.length === 0 ? (
          <p className="mt-3 text-base text-[var(--text)]">No character yet. Open the Party section above to add your character, paste a build, or upload a screenshot of your sheet, and it will pop out here.</p>
        ) : (
          <>
            {characters.length > 1 ? (
              <div className="mt-3">
                <label className={labelCls} htmlFor="sheet-tray-character">Whose sheet</label>
                <select id="sheet-tray-character" className={inputCls} value={sheetChar?.id ?? ""} onChange={(e) => setCharId(Number(e.target.value) || undefined)}>
                  {characters.map((c) => <option key={c.id} value={c.id}>{c.name}{c.playerName ? ` (${c.playerName})` : ""}</option>)}
                </select>
              </div>
            ) : null}
            {sheetChar ? (
              <CharacterSheet c={sheetChar} audio={audio} pendingCheck={pendingCheck} combatActive={combatActive} portraitSrc={portraitFor(sheetChar, uploads)} items={items} onOpenSettings={() => { setOpen(false); onNavigate("settings"); }} />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- App shell ---------------- */

// Hub grid order: Play sits at the right-hand end of the first row
// (user request, 8 Dec 2026: Play is the most-used section and he is
// right handed, so it belongs under his right thumb, not top left).
// The default tab is still Play; only the tile order changed.
const TABS = [
  { id: "party", label: "Party", icon: Users },
  { id: "quests", label: "Contracts", icon: ScrollText },
  { id: "pack", label: "Pack", icon: Backpack },
  { id: "play", label: "Play", icon: Swords },
  { id: "world", label: "World", icon: MapIcon },
  { id: "campaign", label: "Campaign", icon: BookOpen },
  { id: "rules", label: "Rules", icon: Library },
  { id: "settings", label: "Settings", icon: Settings },
] as const;
type TabId = (typeof TABS)[number]["id"];

// Hub grid tiles: Pack and World are NOT tiles here (user request,
// 8 Dec 2026): both live in other areas, the Pack in the sheet's own
// Equipment and pack section and the World atlas behind the floating
// compass, so their tiles only duplicated those routes. The tabs
// themselves still exist above and still render when reached from
// those places (the compass still turns the tab to World). The six
// remaining tiles run three across, which keeps Play at the
// right-hand end of the first row.
const HUB_TABS = TABS.filter((t) => t.id !== "pack" && t.id !== "world");

export function App() {
  const [tab, setTab] = useState<TabId>("play");
  const [sheetOpen, setSheetOpen] = useState(false);
  // The atlas plate being looked at (null is the index page) and the
  // permanent compass: both live in the shell, not the World tab, so
  // the compass toggle in the floating stack can open the rose from
  // any section and turn the World tab to the chosen plate.
  const [worldPlateId, setWorldPlateId] = useState<string | null>(null);
  const [compassOpen, setCompassOpen] = useState(false);
  const [ambienceOn, setAmbienceOnState] = useState(() => loadPref("dnd-ambience", true));
  const [diceSoundOn, setDiceSoundOnState] = useState(() => loadPref("dnd-dice-sound", true));
  const [volume, setVolumeState] = useState(0.7);
  const audio: AudioPrefs = {
    ambienceOn,
    diceSoundOn,
    volume,
    setAmbienceOn: (on) => { setAmbienceOnState(on); savePref("dnd-ambience", on); },
    setDiceSoundOn: (on) => { setDiceSoundOnState(on); savePref("dnd-dice-sound", on); },
    setVolume: (v) => setVolumeState(v),
  };
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const beganRef = useRef(false);
  // Backend-only button usage logging (user request, 6 Dec 2026):
  // a single delegated click listener records every button tap to
  // the feature_usage table via logFeatureUse, so Muse can report
  // back weekly or when asked what is used and what is not, and
  // where taps land for right-hand reach. There is deliberately no
  // UI for this in the Space: no panel, no counts, no settings row.
  // Logging is fire-and-forget and never blocks or re-renders play.
  const tabRef = useRef(tab);
  tabRef.current = tab;
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      try {
        const target = e.target as HTMLElement | null;
        if (!target || typeof target.closest !== "function") return;
        const el = target.closest('button, [role="button"], summary') as HTMLElement | null;
        if (!el) return;
        if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") return;
        const labelRaw = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ");
        if (!labelRaw) return;
        const explicitKey = el.getAttribute("data-usage-key") || "";
        const controlLabel = labelRaw.slice(0, 120);
        const controlKey = (explicitKey || labelRaw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "unknown_button").slice(0, 80);
        const w = typeof window !== "undefined" ? window.innerWidth : 0;
        const tapZone = w > 0 ? (e.clientX < w / 3 ? "left" : e.clientX > (w * 2) / 3 ? "right" : "centre") : "";
        void api.logFeatureUse({ controlKey, controlLabel, section: tabRef.current, tapZone }).catch(() => undefined);
      } catch { /* logging must never break play */ }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, []);

  useEffect(() => {
    if (state.data && state.data.storyCount === 0 && !beganRef.current) {
      beganRef.current = true;
      api.beginCampaign({}).then(() => state.refetch()).catch(() => undefined);
    }
  }, [state.data, state]);

  return (
    <div className="min-h-dvh bg-[var(--bg)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {/* Card width vs the floating toggles: on phone widths the main
          column reserves a right-hand gutter (5.5rem) so no card runs
          underneath the floating button column (56px buttons at
          right-4, so the column's left edge sits 4.5rem from the edge;
          the gutter leaves a clear gap beside it). That strip stays
          bare page background the full height of the screen, above the
          buttons as well as beside them, so it works as a swipe area
          for scrolling the page. At lg widths the centred max-w-3xl
          column no longer reaches the buttons, so the gutter drops
          away and the cards get their full width back. */}
      <main className="no-scroll-anchor mx-auto w-full max-w-3xl pb-28 pl-3 pr-[5.5rem] pt-3 sm:pl-4 lg:pr-4">
        {state.isPending ? <p className="py-16 text-center text-[var(--dim)]">Opening Chronicle…</p> : null}
        {state.error ? (
          <div className="py-16 text-center">
            <p className="text-[var(--text)]">Chronicle did not open.</p>
            <button type="button" className={`${btnCls} mt-3`} onClick={() => state.refetch()}>Try again</button>
          </div>
        ) : null}
        {state.data ? (
          <TabErrorBoundary key={tab} label={TABS.find((t) => t.id === tab)?.label ?? "section"} onBackToPlay={() => setTab("play")}>
            {tab === "play" ? <PlayView data={state.data} audio={audio} onOpenSheet={() => setSheetOpen(true)} /> : null}
            {tab === "party" ? <PartyView data={state.data} audio={audio} /> : null}
            {tab === "quests" ? <QuestsView data={state.data} /> : null}
            {tab === "pack" ? <PackView data={state.data} /> : null}
            {tab === "world" ? <WorldView data={state.data} plateId={worldPlateId} setPlateId={setWorldPlateId} /> : null}
            {tab === "campaign" ? <CampaignView data={state.data} /> : null}
            {tab === "rules" ? <RulesView data={state.data} /> : null}
            {tab === "settings" ? <SettingsView data={state.data} audio={audio} /> : null}
          </TabErrorBoundary>
        ) : null}
      </main>
      {/* Restructure Iteration 2: there is no bottom menu bar. The
          character hub (the floating profile button and its pop-out,
          with the section navigation at the top of the pop-out) is the
          only way around the Space, and it renders outside the per-tab
          error boundary, on every section, so a section that fails to
          open can never take the navigation down with it. */}
      {state.data ? (
        <CharacterSheetTray characters={state.data.characters} uploads={state.data.uploads} items={state.data.items} audio={audio} pendingCheck={state.data.pendingCheck} open={sheetOpen} setOpen={setSheetOpen} combatActive={state.data.campaign.combat.active} currentTab={tab} onNavigate={setTab} />
      ) : null}
      {/* The permanent atlas compass: a round toggle in the same
          floating stack as the character hub, in a fixed slot on
          every section (hub at the bottom, compass above it, and on
          Play the turn menu portrait above that; the dice tray is no
          longer a floating button, it lives in the turn menu's
          More). The rose opens in the middle of the screen from the
          plate being looked at, or, when no plate is open, from the
          plate the party stands on. Its centre is a real button,
          a thin gold ring over the painted rose's gem, with the
          plate's name (and You are here when it is the party's
          plate) in a pill below the rose: tapping the ring opens
          the World tab on that plate, the fix for the old fault
          where the current area could not be selected. Choosing a
          bearing does the same for a neighbouring plate; tapping
          the toggle again retreats it with nothing changed. It
          turns pages for looking only and never moves the party. */}
      {state.data ? (() => {
        const partyLoc = state.data.locations.find((l) => placeMatches(l.name, state.data.campaign.currentLocation));
        const fromId = tab === "world" && worldPlateId ? worldPlateId : (partyLoc?.plate || "central");
        const fromPlate = plateById(fromId);
        return (
          <>
            {compassOpen ? (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/60 p-4">
                <CompassRose from={fromPlate} isCurrent={fromPlate.id === (partyLoc?.plate || "central")} onChoose={(id) => { setWorldPlateId(id); setTab("world"); setCompassOpen(false); }} />
                <p className="text-center text-xs text-[var(--dim)]">Tap the centre to open the plate you are on, or a bearing to turn the page and look at that plate. Looking only: the journey itself is still played in Chronicle.</p>
              </div>
            ) : null}
            <button type="button"
              className={`runic-portrait fixed bottom-[11.5rem] right-4 flex h-14 w-14 items-center justify-center rounded-full border-2 bg-[var(--surface)] text-[var(--gold)] shadow-[var(--shadow-pop)] ${compassOpen ? "z-[60] runic-tile-active" : "z-40"}`}
              aria-expanded={compassOpen}
              aria-label={compassOpen ? "Close the atlas compass" : `Open the atlas compass from ${fromPlate.name}`}
              onClick={() => setCompassOpen((o) => !o)}
            >
              <Compass size={28} />
            </button>
          </>
        );
      })() : null}
    </div>
  );
}
