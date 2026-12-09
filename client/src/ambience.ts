// Real-recording ambience for the campaign table.
//
// The old engine synthesized every sound with oscillators and filtered
// noise. This player instead plays a small bundled library of real field
// recordings: one base track per scene type, plus one separate weather
// track mixed over the top (rain over the tavern, wind over the hills),
// chosen by the same story-driven scene and weather detection the
// Chronicle already uses. Every recording is a seamless loop trimmed from
// a longer take, loudness-matched so layers sit together.
//
// Two decks per layer: when the scene or the weather changes, the new
// track fades in on the spare deck while the old one fades out, so the
// sound crossfades instead of cutting. Dice sounds stay synthesized (see
// audio.ts); only the ambience is recorded.
//
// Licence: every track is a Freesound recording under Creative Commons 0
// (public domain dedication), verified on its Freesound page when the
// library was built. Pixabay was the first-choice source in the plan but
// its pages and downloads are blocked from the build environment, so the
// whole library is Freesound CC0, which the plan allowed for filling the
// library. Full credits are listed in Settings and in AMBIENCE_CREDITS
// below. No music, no intelligible modern speech, no traffic or machinery
// in any track, per the curation rules agreed for the library.

import { getAudioCtx, type SceneId, type WeatherKind } from "./audio";

import tavernUrl from "./assets/audio/tavern.mp3";
import harbourUrl from "./assets/audio/harbour.mp3";
import seaUrl from "./assets/audio/sea.mp3";
import wildernessUrl from "./assets/audio/wilderness.mp3";
import dungeonUrl from "./assets/audio/dungeon.mp3";
import combatUrl from "./assets/audio/combat.mp3";
import townUrl from "./assets/audio/town.mp3";
import shrineUrl from "./assets/audio/shrine.mp3";
import campUrl from "./assets/audio/camp.mp3";
import mysteryUrl from "./assets/audio/mystery.mp3";
import rainUrl from "./assets/audio/rain.mp3";
import drizzleUrl from "./assets/audio/drizzle.mp3";
import stormUrl from "./assets/audio/storm.mp3";
import windUrl from "./assets/audio/wind.mp3";
import snowUrl from "./assets/audio/snow.mp3";
import fogUrl from "./assets/audio/fog.mp3";
import clearUrl from "./assets/audio/clear.mp3";

export const SCENE_TRACKS: Record<SceneId, string> = {
  tavern: tavernUrl,
  harbour: harbourUrl,
  sea: seaUrl,
  wilderness: wildernessUrl,
  dungeon: dungeonUrl,
  combat: combatUrl,
  town: townUrl,
  shrine: shrineUrl,
  camp: campUrl,
  mystery: mysteryUrl,
};

export const WEATHER_TRACKS: Partial<Record<WeatherKind, string>> = {
  storm: stormUrl,
  rain: rainUrl,
  drizzle: drizzleUrl,
  wind: windUrl,
  snow: snowUrl,
  fog: fogUrl,
  clear: clearUrl,
};

export type AmbienceCredit = {
  plays: string;
  title: string;
  author: string;
  source: string;
  sourceUrl: string;
  licence: string;
};

// One row per bundled recording, shown in the Settings tab. Titles,
// authors and page URLs are copied from the Freesound sound pages the
// recordings came from; every one is Creative Commons 0.
export const AMBIENCE_CREDITS: AmbienceCredit[] = [
  { plays: "Tavern hearth (scene)", title: "Tavern_Ambience_Inside_Laughter.WAV", author: "ivolipa", source: "Freesound", sourceUrl: "https://freesound.org/people/ivolipa/sounds/326313/", licence: "Creative Commons 0" },
  { plays: "Harbour (scene)", title: "Genaral Habour Ambience", author: "Kinoton", source: "Freesound", sourceUrl: "https://freesound.org/people/Kinoton/sounds/561815/", licence: "Creative Commons 0" },
  { plays: "Open water (scene)", title: "Ocean Beach and Waves Ambience", author: "SecureSubset", source: "Freesound", sourceUrl: "https://freesound.org/people/SecureSubset/sounds/860010/", licence: "Creative Commons 0" },
  { plays: "Wild country (scene)", title: "Woods Nature Reserve A", author: "mandia-p", source: "Freesound", sourceUrl: "https://freesound.org/people/mandia-p/sounds/671430/", licence: "Creative Commons 0" },
  { plays: "Underground (scene)", title: "Cave Ambience", author: "pointlessperson1", source: "Freesound", sourceUrl: "https://freesound.org/people/pointlessperson1/sounds/740041/", licence: "Creative Commons 0" },
  { plays: "Danger close (scene)", title: "Strange Atmosphere", author: "SoundsCoolio", source: "Freesound", sourceUrl: "https://freesound.org/people/SoundsCoolio/sounds/814873/", licence: "Creative Commons 0" },
  { plays: "Town streets and markets (scene)", title: "Street-Market-Gap-France.wav", author: "Astounded", source: "Freesound", sourceUrl: "https://freesound.org/people/Astounded/sounds/483561/", licence: "Creative Commons 0" },
  { plays: "Shrine quiet (scene)", title: "Large Church Nave Ambience - Hallgrimskirkja", author: "NickTayloe", source: "Freesound", sourceUrl: "https://freesound.org/people/NickTayloe/sounds/828537/", licence: "Creative Commons 0" },
  { plays: "Night camp (scene)", title: "campfire in a forest at night.wav", author: "Duophonic", source: "Freesound", sourceUrl: "https://freesound.org/people/Duophonic/sounds/248303/", licence: "Creative Commons 0" },
  { plays: "Unsettled quiet (scene)", title: "Forest Birds Wind Dark Haunted Outdoor Eerie Atmo Atmosphere Cinematic.wav", author: "szegvari", source: "Freesound", sourceUrl: "https://freesound.org/people/szegvari/sounds/617747/", licence: "Creative Commons 0" },
  { plays: "Rain (weather layer)", title: "Early Morning Rain by Casco Bay Maine", author: "be-steele", source: "Freesound", sourceUrl: "https://freesound.org/people/be-steele/sounds/362415/", licence: "Creative Commons 0" },
  { plays: "Drizzle (weather layer)", title: "Perpignan Light Rain XY 20250302-03h12", author: "Sadiquecat", source: "Freesound", sourceUrl: "https://freesound.org/people/Sadiquecat/sounds/790664/", licence: "Creative Commons 0" },
  { plays: "Storm (weather layer)", title: "9th June 2018 thunderstorm part 1", author: "csengeri", source: "Freesound", sourceUrl: "https://freesound.org/people/csengeri/sounds/432166/", licence: "Creative Commons 0" },
  { plays: "Wind (weather layer)", title: "Thuir windy day ambience - Single NT5 - 2025 03 15 13h54", author: "Sadiquecat", source: "Freesound", sourceUrl: "https://freesound.org/people/Sadiquecat/sounds/792644/", licence: "Creative Commons 0" },
  { plays: "Snow (weather layer)", title: "Quiet Winter Night with Light Snow & Wind – Altenthann Ambience", author: "TSP-Talk", source: "Freesound", sourceUrl: "https://freesound.org/people/TSP-Talk/sounds/845502/", licence: "Creative Commons 0" },
  { plays: "Fog (weather layer)", title: "foggy morning.wav", author: "nigelcoop", source: "Freesound", sourceUrl: "https://freesound.org/people/nigelcoop/sounds/72961/", licence: "Creative Commons 0" },
  { plays: "Clear air (weather layer)", title: "New Forest Garden", author: "richwise", source: "Freesound", sourceUrl: "https://freesound.org/people/richwise/sounds/459774/", licence: "Creative Commons 0" },
];

const FADE_SECS = 2.5;
// The weather sits under the scene: present, never the main event.
const WEATHER_LEVEL = 0.55;

type Deck = {
  el: HTMLAudioElement;
  gain: GainNode;
  track: string | null;
};

// One layer (scene or weather) with two decks it crossfades between.
class Layer {
  private decks: Deck[] = [];
  private active = 0;
  track: string | null = null;

  constructor(private ctx: AudioContext, private out: GainNode) {}

  private deck(i: number): Deck {
    let d = this.decks[i];
    if (!d) {
      const el = new Audio();
      el.loop = true;
      el.preload = "auto";
      el.crossOrigin = "anonymous";
      const src = this.ctx.createMediaElementSource(el);
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(this.out);
      d = { el, gain, track: null };
      this.decks[i] = d;
    }
    return d;
  }

  play(track: string | null, level: number) {
    // Audio is decoration: a Web Audio failure on any device must never
    // escape into React, where an uncaught effect error unmounts the
    // whole page. Every public entry point of this player swallows its
    // own errors for the same reason.
    try {
      this.playInner(track, level);
    } catch { /* ambience stays silent rather than taking the page down */ }
  }

  private playInner(track: string | null, level: number) {
    if (track === this.track) {
      // Same recording: just make sure it is running at the right level.
      if (track !== null) {
        const d = this.deck(this.active);
        d.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.3);
        if (d.el.paused) void d.el.play().catch(() => { /* unlocks on next tap */ });
      }
      return;
    }
    const old = this.decks[this.active];
    if (old) {
      old.gain.gain.setTargetAtTime(0, this.ctx.currentTime, FADE_SECS / 4);
      const el = old.el;
      window.setTimeout(() => { try { el.pause(); } catch { /* done */ } }, FADE_SECS * 1000 + 400);
      old.track = null;
    }
    this.track = track;
    if (track === null) return;
    this.active = this.active === 0 ? 1 : (this.decks.length > 1 ? 0 : 1);
    const d = this.deck(this.active);
    if (d.track !== track) {
      d.el.src = track;
      d.track = track;
    }
    d.gain.gain.setTargetAtTime(level, this.ctx.currentTime, FADE_SECS / 4);
    void d.el.play().catch(() => { /* browsers unlock audio on a user gesture; start() is retried on tap */ });
  }

  stopAll() {
    try {
      this.stopAllInner();
    } catch { /* see play(): audio errors never escape this player */ }
  }

  private stopAllInner() {
    this.track = null;
    for (const d of this.decks) {
      // The decks array is sparse: the first play jumps to deck 1, so
      // deck 0 may never have been created. Skip holes instead of
      // reading .gain on undefined, which crashed the whole page when
      // Play unmounted on a tab switch.
      if (!d) continue;
      d.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      const el = d.el;
      window.setTimeout(() => { try { el.pause(); } catch { /* done */ } }, 600);
      d.track = null;
    }
  }
}

export class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sceneLayer: Layer | null = null;
  private weatherLayer: Layer | null = null;
  private volume = 0.7;
  scene: SceneId | null = null;
  weather: WeatherKind = "";

  start(scene: SceneId, volume: number, weather: WeatherKind = "") {
    try {
      this.startInner(scene, volume, weather);
    } catch { /* see Layer.play: audio errors never escape this player */ }
  }

  private startInner(scene: SceneId, volume: number, weather: WeatherKind = "") {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (!this.ctx || !this.master || !this.sceneLayer || !this.weatherLayer) {
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.sceneLayer = new Layer(ctx, this.master);
      this.weatherLayer = new Layer(ctx, this.master);
    }
    this.volume = Math.max(0, Math.min(1, volume));
    this.master.gain.setTargetAtTime(this.volume * 0.9, ctx.currentTime, 0.3);
    this.scene = scene;
    this.weather = weather;
    this.sceneLayer.play(SCENE_TRACKS[scene], 0.85);
    const wTrack = weather ? WEATHER_TRACKS[weather] ?? null : null;
    this.weatherLayer.play(wTrack, WEATHER_LEVEL);
  }

  setVolume(volume: number) {
    try {
      this.volume = Math.max(0, Math.min(1, volume));
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(this.volume * 0.9, this.ctx.currentTime, 0.2);
      }
    } catch { /* audio errors never escape this player */ }
  }

  stop() {
    try {
      this.sceneLayer?.stopAll();
      this.weatherLayer?.stopAll();
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      }
    } catch { /* audio errors never escape this player */ }
    this.scene = null;
    this.weather = "";
  }
}
