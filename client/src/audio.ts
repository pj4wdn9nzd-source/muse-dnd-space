// Audio helpers for the campaign table.
//
// Ambience is real field recordings, played by the two-deck crossfading
// player in ambience.ts (one scene track plus one weather track, both
// bundled loops); this file keeps the scene and weather detection those
// tracks are chosen by, plus the shared AudioContext. Dice are synthesized
// clatter. Narration uses the device speech voices (speechSynthesis) because
// the DM and NPC text is generated at runtime, per the spoken-audio guidance.

export type SceneId =
  | "tavern" | "harbour" | "sea" | "wilderness" | "dungeon"
  | "combat" | "town" | "shrine" | "camp" | "mystery";

export const SCENES: Record<SceneId, { label: string; description: string }> = {
  tavern: { label: "Tavern hearth", description: "A real tavern room: indistinct crowd murmur, glasses and laughter." },
  harbour: { label: "Harbour in the rain", description: "A working harbour: water, boats and quay sounds." },
  sea: { label: "Open water", description: "Ocean waves on an open shore, steady and slow." },
  wilderness: { label: "Wild country", description: "A woodland nature reserve: birds, leaves and open air." },
  dungeon: { label: "Underground dark", description: "A real cave: dripping water and deep stone quiet." },
  combat: { label: "Danger close", description: "A low, tense atmosphere while steel is out." },
  town: { label: "Town streets", description: "A street market in full bustle: crowd, stalls and footsteps." },
  shrine: { label: "Shrine quiet", description: "The hushed air of a great church nave." },
  camp: { label: "Night camp", description: "A campfire in a forest at night, crackling close by." },
  mystery: { label: "Unsettled quiet", description: "A dark forest edge: wind, birds and something not quite right." },
};

export type WeatherKind = "storm" | "rain" | "drizzle" | "snow" | "fog" | "wind" | "clear" | "";

// Weather is set by the server's weather engine: rolled against the
// season, or held at one type for a quest scenario. It is read here
// from the campaign's current weather first (the engine's word), then
// the story and the scene brief, never generated on a timer here.
//
// The texts arrive in authority order and the FIRST one that names
// weather wins. The campaign's current weather is the engine's word
// for the sky right now; the later texts (a story entry's snapshot,
// the current painting's stored weather, the narration itself) are
// history and may predate the last roll. An earlier version picked
// the SHORTEST text instead, so a painting's old "Sea rain" label
// outranked the engine's "Clear and crisp" and the rain track kept
// playing over a clear sky: priority order, not brevity, is what
// makes the present win.
export function detectWeather(...texts: string[]): { kind: WeatherKind; label: string } {
  const from = (x: string): WeatherKind =>
    /\b(thunderstorm|storm|tempest|gale)\b/.test(x) ? "storm"
    : /\b(drizzle)\b/.test(x) ? "drizzle"
    : /\b(rain|shower|downpour)\b/.test(x) ? "rain"
    : /\b(snow|blizzard|hail)\b/.test(x) ? "snow"
    : /\b(fog|mist)\b/.test(x) ? "fog"
    : /\b(clear|sunshine|sunny|fair)\b/.test(x) ? "clear"
    : /\b(wind|breeze|gust)\b/.test(x) ? "wind"
    : "";
  for (const text of texts) {
    const trimmed = (text ?? "").trim();
    if (!trimmed) continue;
    const kind = from(trimmed.toLowerCase());
    if (!kind) continue;
    // A short stored label names the weather itself, so show it as
    // the label; long prose (a narration) falls back to the kind's
    // plain name.
    const label = trimmed.length <= 40
      ? trimmed
      : kind === "storm" ? "Storm" : kind === "rain" ? "Rain" : kind === "drizzle" ? "Drizzle"
      : kind === "snow" ? "Snow" : kind === "fog" ? "Fog" : kind === "clear" ? "Clearing" : "Wind";
    return { kind, label };
  }
  return { kind: "", label: "" };
}

// The label shown in the Chronicle header, changing as the scene does:
// the place's sound first, the story's weather woven in, for example
// "Harbour rain" on the quay in the rain and "Tavern fire" at the hearth.
export function ambienceLabel(scene: SceneId, weatherLabel: string, weatherKind: WeatherKind, timeOfDay: string): string {
  const w = weatherLabel.trim();
  const wl = w.toLowerCase();
  const tod = timeOfDay.trim().toLowerCase();
  switch (scene) {
    case "tavern":
      if (weatherKind === "storm") return "Tavern fire, storm outside";
      if (weatherKind === "rain" || weatherKind === "drizzle") return "Tavern fire, rain on the shutters";
      return "Tavern fire";
    case "harbour":
      if (weatherKind === "storm") return "Harbour storm";
      if (weatherKind === "rain" || weatherKind === "drizzle") return "Harbour rain";
      if (weatherKind === "fog") return "Harbour fog";
      if (weatherKind === "snow") return "Harbour snow";
      return "Harbour and tide";
    case "sea":
      if (weatherKind === "storm") return "Open water, storm";
      if (weatherKind === "rain") return "Open water, rain";
      return tod === "night" ? "Open water by night" : "Open water";
    case "wilderness":
      if (weatherKind === "storm") return "Hill storm";
      if (weatherKind === "rain") return "Hill rain";
      if (weatherKind === "snow") return "Hill snow";
      if (weatherKind === "fog") return "Hill fog";
      if (weatherKind === "wind" || weatherKind === "") return "Hill wind";
      return "Wild country";
    case "dungeon":
      return "Underground dark";
    case "combat":
      return w ? `Danger close, ${wl}` : "Danger close";
    case "town":
      if (weatherKind === "rain" || weatherKind === "drizzle") return "Town streets in the rain";
      if (weatherKind === "snow") return "Town streets in the snow";
      return "Town streets";
    case "shrine":
      return "Shrine quiet";
    case "camp":
      if (weatherKind === "rain") return "Night camp, rain on canvas";
      if (weatherKind === "storm") return "Night camp in a storm";
      return "Night camp fire";
    case "mystery":
    default:
      if (w) return `Unsettled quiet, ${wl}`;
      return tod === "night" ? "Unsettled quiet by night" : "Unsettled quiet";
  }
}

// The time of day the fiction itself states, read from story text (the
// latest narration, a scene brief). Present-tense markers win in a fixed
// order: a narration that says "tonight" and "the night" is at night even
// when it also recalls "before dawn" or asks about "first light". Returns
// "" when the text names no time, so callers can fall back.
export function timeFromStoryText(text: string): string {
  const t = text.toLowerCase();
  if (/\b(tonight|midnight|dead of night|nightfall|after dark|by night|this night|the night)\b/.test(t)) return "Night";
  if (/\b(dusk|evening|sunset|twilight)\b/.test(t)) return "Dusk";
  if (/\b(dawn|sunrise|first light|morning)\b/.test(t)) return "Morning";
  if (/\b(midday|noon|afternoon)\b/.test(t)) return "Afternoon";
  return "";
}

function matchScene(t: string): SceneId | null {
  if (/\b(combat|battle|attacks you|attack roll|initiative|draws (his|her|its|a) (sword|weapon|blade)| lunges|charges at you|ambush)\b/.test(t)) return "combat";
  if (/\b(cave|cavern|dungeon|cellar|vault|underground|lair|well shaft|tunnel|catacomb)\b/.test(t)) return "dungeon";
  // Place words only: a shrine is somewhere the party is standing, never a
  // person in the room. "Priest" names the party's own cleric and appears
  // in narration wherever he goes, so it must not mark the scene.
  if (/\b(shrine|temple|altar|chapel|sanctum|sanctuary|abbey)\b/.test(t)) return "shrine";
  if (/\b(ship|boat|ferry|sailing|sail|voyage|deck of the|aboard)\b/.test(t)) return "sea";
  if (/\b(inn|tavern|hearth|common room|harbour inn)\b/.test(t)) return "tavern";
  if (/\b(harbour|harbor|quay|dock|greyfirth|tide)\b/.test(t)) return "harbour";
  if (/\b(camp|campfire|nightfall|long rest|bedroll)\b/.test(t)) return "camp";
  if (/\b(pastures|hill|moor|forest|woods|glen|cairn|tracks|trail|heath|loch)\b/.test(t)) return "wilderness";
  if (/\b(market|street|town square|city|provost's hall|contract board)\b/.test(t)) return "town";
  return null;
}

export function detectScene(...texts: string[]): SceneId {
  // The first text is the party's current location: the place itself is
  // the strongest signal for its sound, so read it on its own before the
  // narration, where people and passing mentions can drown it out.
  const place = matchScene((texts[0] ?? "").toLowerCase());
  if (place) return place;
  return matchScene(texts.join(" \n ").toLowerCase()) ?? "mystery";
}

/* ---------------- shared AudioContext ---------------- */

let sharedCtx: AudioContext | null = null;
export function getAudioCtx(): AudioContext | null {
  try {
    if (!sharedCtx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      sharedCtx = new AC();
    }
    if (sharedCtx.state === "suspended") void sharedCtx.resume();
    return sharedCtx;
  } catch {
    return null;
  }
}

function makeNoiseBuffer(ctx: AudioContext, brown = false): AudioBuffer {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    } else {
      data[i] = white;
    }
  }
  return buf;
}

/* ---------------- dice sound ---------------- */

export function playDiceSound() {
  // Dice clatter is decoration too: a Web Audio failure must never
  // escape into a roll handler or an effect and take the page down.
  try {
    playDiceSoundInner();
  } catch { /* the roll still lands, just silently */ }
}

function playDiceSoundInner() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const hits = 6;
  for (let i = 0; i < hits; i++) {
    const t = now + i * 0.07 + Math.random() * 0.03;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900 + Math.random() * 2200;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    const peak = 0.22 * (1 - i / (hits + 2));
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t, Math.random() * 1.5, 0.09);
  }
  // final settle thock
  const t = now + hits * 0.07 + 0.05;
  const osc = ctx.createOscillator(); osc.type = "sine";
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.1);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.15);
}

/* ---------------- speech (narration & NPC voices) ---------------- */

export type VoiceProfile = { pitch: number; rate: number };

export function narratorProfile(): VoiceProfile {
  return { pitch: 0.95, rate: 0.96 };
}

export function npcProfile(name: string): VoiceProfile {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return { pitch: 0.78 + (h % 45) / 100, rate: 0.9 + (h % 18) / 100 };
}

const FEMININE_HINTS = [
  "samantha", "zira", "aria", "jenny", "karen", "moira", "fiona", "serena",
  "hazel", "susan", "catherine", "google uk english female", "female",
];

export function pickNarratorVoice(): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;
    const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
    const pool = english.length ? english : voices;
    for (const hint of FEMININE_HINTS) {
      const hit = pool.find((v) => v.name.toLowerCase().includes(hint) && v.lang.toLowerCase().startsWith("en-us"));
      if (hit) return hit;
    }
    for (const hint of FEMININE_HINTS) {
      const hit = pool.find((v) => v.name.toLowerCase().includes(hint));
      if (hit) return hit;
    }
    return pool.find((v) => v.lang.toLowerCase() === "en-us") ?? pool[0] ?? null;
  } catch {
    return null;
  }
}

function cleanForSpeech(text: string): string {
  return text
    .replace(/[#*_`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function speakText(
  text: string,
  profile: VoiceProfile,
  opts?: { onEnd?: () => void },
): boolean {
  try {
    if (!("speechSynthesis" in window)) return false;
    const clean = cleanForSpeech(text);
    if (!clean) return false;
    window.speechSynthesis.cancel();
    const sentences = clean.match(/[^.!?…]+[.!?…]*\s*/g) ?? [clean];
    const chunks: string[] = [];
    let cur = "";
    for (const s of sentences) {
      if ((cur + s).length > 190 && cur) { chunks.push(cur); cur = s; }
      else cur += s;
    }
    if (cur.trim()) chunks.push(cur);
    const voice = pickNarratorVoice();
    let remaining = chunks.length;
    for (const chunk of chunks) {
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) u.voice = voice;
      u.pitch = profile.pitch;
      u.rate = profile.rate;
      u.onend = () => { remaining -= 1; if (remaining <= 0) opts?.onEnd?.(); };
      u.onerror = () => { remaining -= 1; if (remaining <= 0) opts?.onEnd?.(); };
      window.speechSynthesis.speak(u);
    }
    return true;
  } catch {
    opts?.onEnd?.();
    return false;
  }
}

export function stopSpeaking() {
  try { window.speechSynthesis.cancel(); } catch { /* no speech */ }
}

export function speechAvailable(): boolean {
  try { return "speechSynthesis" in window; } catch { return false; }
}

/* ---------------- speech recognition (talk to a character) ---------------- */

type RecognitionCtor = new () => SpeechRecognitionLike;
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function recognitionAvailable(): boolean {
  try {
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  } catch {
    return false;
  }
}

export function startListening(handlers: {
  onFinal: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): { stop: () => void } | null {
  try {
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return null;
    const rec = new Ctor();
    rec.lang = "en-GB";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const alt = last?.[0];
      if (alt?.transcript) handlers.onFinal(alt.transcript.trim());
    };
    rec.onerror = (e) => handlers.onError(e.error === "not-allowed" ? "Microphone permission was refused. You can type instead." : "Voice input did not work. You can type instead.");
    rec.onend = () => handlers.onEnd();
    rec.start();
    return { stop: () => { try { rec.stop(); } catch { /* done */ } } };
  } catch {
    return null;
  }
}
