// Spell cards and condition reminders for the character sheet.
//
// The cards cover the spells on a typical cleric sheet, kept here as a
// worked example (the example cleric list from the seed campaign).
// Casting time, range and duration are the
// spell's own facts; the effect line is a short plain summary written for
// this table, not the spell's full text. A spell with no card here still
// shows on the sheet from the character's spell list, it just has no card
// written for it yet.

export type SpellCard = {
  level: string;
  castingTime: string;
  range: string;
  duration: string;
  concentration: boolean;
  effect: string;
};

export const SPELL_CARDS: Record<string, SpellCard> = {
  "Guidance": { level: "Cantrip", castingTime: "1 action", range: "Touch", duration: "Concentration, up to 1 minute", concentration: true, effect: "A willing creature you touch adds 1d4 to one ability check of its choice, made before the spell ends." },
  "Sacred Flame": { level: "Cantrip", castingTime: "1 action", range: "60 feet", duration: "Instant", concentration: false, effect: "Radiant flame falls on a creature you can see. It makes a Dexterity save or takes radiant damage (1d8 at this level), and cover does not protect it." },
  "Mending": { level: "Cantrip", castingTime: "1 minute", range: "Touch", duration: "Instant", concentration: false, effect: "Repairs one break or tear in an object you touch, up to 1 foot across: a torn cloak, a snapped chain link, a cracked jug." },
  "Shield of Faith": { level: "1st level", castingTime: "1 bonus action", range: "60 feet", duration: "Concentration, up to 10 minutes", concentration: true, effect: "A shimmering ward gives one creature you can see +2 to its armour class for the duration." },
  "Divine Favor": { level: "1st level", castingTime: "1 bonus action", range: "Self", duration: "Concentration, up to 1 minute", concentration: true, effect: "Your weapon attacks deal an extra 1d4 radiant damage on a hit for the duration." },
  "Bless": { level: "1st level", castingTime: "1 action", range: "30 feet", duration: "Concentration, up to 1 minute", concentration: true, effect: "Up to three creatures you choose each add 1d4 to their attack rolls and saving throws for the duration." },
  "Cure Wounds": { level: "1st level", castingTime: "1 action", range: "Touch", duration: "Instant", concentration: false, effect: "A creature you touch regains 1d8 + your spellcasting modifier (Wisdom, +3) hit points." },
  "Command": { level: "1st level", castingTime: "1 action", range: "60 feet", duration: "1 round", concentration: false, effect: "Speak one word: approach, drop, flee, grovel or halt. The target makes a Wisdom save or follows the command on its next turn." },
  "Healing Word": { level: "1st level", castingTime: "1 bonus action", range: "60 feet", duration: "Instant", concentration: false, effect: "A creature you can see regains 1d4 + your spellcasting modifier (Wisdom, +3) hit points. Works at range, and on a creature at 0 hit points." },
  "Bane": { level: "1st level", castingTime: "1 action", range: "30 feet", duration: "Concentration, up to 1 minute", concentration: true, effect: "Up to three creatures make a Charisma save or subtract 1d4 from their attack rolls and saving throws for the duration." },
  "Create or Destroy Water": { level: "1st level", castingTime: "1 action", range: "30 feet", duration: "Instant", concentration: false, effect: "Create up to 10 gallons of clean water in an open container (or as rain in a 30 foot cube), or destroy the same amount, or clear fog in a 30 foot cube." },
  "Detect Evil and Good": { level: "1st level", castingTime: "1 action", range: "Self", duration: "Concentration, up to 10 minutes", concentration: true, effect: "You sense aberrations, celestials, elementals, fey, fiends and undead within 30 feet, and places or objects that have been consecrated or desecrated." },
  "Detect Magic": { level: "1st level", castingTime: "1 action (or ritual)", range: "Self", duration: "Concentration, up to 10 minutes", concentration: true, effect: "You sense magic within 30 feet, and by spending an action you can see a faint aura around a creature or object that bears it, and learn its school." },
  "Detect Poison and Disease": { level: "1st level", castingTime: "1 action (or ritual)", range: "Self", duration: "Concentration, up to 10 minutes", concentration: true, effect: "You sense poisons, poisonous creatures and diseases within 30 feet, and can identify the kind of each one." },
  "Guiding Bolt": { level: "1st level", castingTime: "1 action", range: "120 feet", duration: "1 round", concentration: false, effect: "A flash of light streaks to one creature: make a ranged spell attack, and on a hit it takes 4d6 radiant damage and the next attack roll against it before your next turn ends has advantage." },
  "Inflict Wounds": { level: "1st level", castingTime: "1 action", range: "Touch", duration: "Instant", concentration: false, effect: "Make a melee spell attack. On a hit, the target takes 3d10 necrotic damage." },
  "Protection from Evil and Good": { level: "1st level", castingTime: "1 action", range: "Touch", duration: "Concentration, up to 10 minutes", concentration: true, effect: "One willing creature is warded against aberrations, celestials, elementals, fey, fiends and undead: they attack it with disadvantage and cannot charm, frighten or possess it." },
  "Purify Food and Drink": { level: "1st level", castingTime: "1 action (or ritual)", range: "10 feet", duration: "Instant", concentration: false, effect: "All nonmagical food and drink within a 5 foot sphere is purified and made free of poison and disease." },
  "Sanctuary": { level: "1st level", castingTime: "1 bonus action", range: "30 feet", duration: "1 minute", concentration: false, effect: "The warded creature forces anyone targeting it with an attack or harmful spell to make a Wisdom save or pick a new target. The ward ends if the creature attacks or casts a spell that affects an enemy." },
  "Ceremony": { level: "1st level", castingTime: "1 hour (or ritual)", range: "Touch", duration: "Instant", concentration: false, effect: "Perform a religious rite: a coming of age, a dedication, a funeral, a wedding. Those it honours gain a small blessing tied to the rite." },
  "Shield": { level: "1st level", castingTime: "1 reaction, which you take when you are hit by an attack or targeted by magic missile", range: "Self", duration: "1 round", concentration: false, effect: "An invisible barrier springs up: you gain +5 to armour class, including against the triggering attack, until the start of your next turn, and you take no damage from magic missile." },
  "Hellish Rebuke": { level: "1st level", castingTime: "1 reaction, which you take in response to being damaged by a creature within 60 feet that you can see", range: "60 feet", duration: "Instant", concentration: false, effect: "You point at the creature that damaged you and it is momentarily engulfed in flames: it makes a Dexterity save or takes 2d10 fire damage, half on a success." },
  "Absorb Elements": { level: "1st level", castingTime: "1 reaction, which you take when you take acid, cold, fire, lightning or poison damage", range: "Self", duration: "Until the start of your next turn", concentration: false, effect: "The spell captures some of the incoming energy: you resist that damage type until your next turn starts, and your first melee attack on your next turn deals an extra 1d6 of that type." },
  "Counterspell": { level: "3rd level", castingTime: "1 reaction, which you take when you see a creature within 60 feet casting a spell", range: "60 feet", duration: "Instant", concentration: false, effect: "You interrupt a creature casting a spell of 3rd level or lower, and that spell fails and has no effect. A higher level spell needs an ability check against it." },
  "Silvery Barbs": { level: "1st level", castingTime: "1 reaction, which you take when a creature you can see within 60 feet succeeds on an attack roll, an ability check or a saving throw", range: "60 feet", duration: "Instant", concentration: false, effect: "You magically distract the creature, forcing it to reroll and use the lower result, and you give advantage to one other creature's next attack roll, ability check or saving throw within a minute." },
};

export type SpellEntry = { name: string; group: string; ritual: boolean; alwaysPrepared: boolean };

// Reads the spell list out of the free text a real sheet carries: the
// cantrips line, the always prepared line, and the levelled spell lists.
export function parseSpellList(spellsText: string): SpellEntry[] {
  const out: SpellEntry[] = [];
  const seen = new Set<string>();
  const add = (raw: string, group: string, alwaysPrepared: boolean) => {
    for (const part of raw.split(",")) {
      const ritual = /\(ritual\)/i.test(part);
      const name = part.replace(/\(ritual\)/gi, "").trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      out.push({ name, group, ritual, alwaysPrepared });
    }
  };
  const cantrips = spellsText.match(/Cantrips:\s*([^.]+)\./i);
  if (cantrips) add(cantrips[1]!, "Cantrip", false);
  const always = spellsText.match(/Always prepared[^:]*:\s*([^.]+)\./i);
  if (always) add(always[1]!, "1st level", true);
  const lists = spellsText.matchAll(/(\d+)(?:st|nd|rd|th) level spells[^:]*:\s*([^.]+)\./gi);
  for (const l of lists) {
    const lvl = parseInt(l[1]!, 10);
    add(l[2]!, lvl === 1 ? "1st level" : lvl === 2 ? "2nd level" : lvl === 3 ? "3rd level" : `${lvl}th level`, false);
  }
  return out;
}

/* ----- Iteration 2: the dynamic action engine's typed records -----
   Every spell and feature carries a typed record of what it costs
   (action, bonus action, reaction or free), what resource it spends and
   whether it needs concentration, derived from the spell cards above and
   the feature data on the sheet. The turn menu and the spell cards read
   these records to decide what can be cast or used right now; the server
   holds the same facts and does the actual spending. */

// Spells that get stronger, or reach more targets, from a higher slot.
// A slot picker only offers higher slots for these; every other levelled
// spell can only be cast from a slot of its own level.
export const UPCAST_SPELLS: ReadonlySet<string> = new Set([
  "Bless", "Bane", "Command", "Create or Destroy Water", "Cure Wounds",
  "Guiding Bolt", "Healing Word", "Inflict Wounds", "Hellish Rebuke", "Absorb Elements",
]);

export type ActionCost = "action" | "bonus" | "reaction" | "free";

export type SpellActionDef = {
  name: string;
  level: number; // 0 for a cantrip
  cost: ActionCost;
  concentration: boolean;
  ritual: boolean;
  upcast: boolean;
};

export function spellLevelOfGroup(group: string): number {
  if (group === "Cantrip") return 0;
  const m = group.match(/^(\d+)/);
  return m ? parseInt(m[1]!, 10) : 1;
}

export function ordinalLevel(n: number): string {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

// The typed record for one spell on a character's list, from its card
// when a card exists and from its list entry otherwise.
export function spellActionDef(entry: SpellEntry): SpellActionDef {
  const card = SPELL_CARDS[entry.name];
  const level = card ? spellLevelOfGroup(card.level) : spellLevelOfGroup(entry.group);
  const castingTime = card?.castingTime ?? "1 action";
  const cost: ActionCost = /bonus action/i.test(castingTime) ? "bonus" : /reaction/i.test(castingTime) ? "reaction" : "action";
  return {
    name: entry.name,
    level,
    cost,
    concentration: card?.concentration ?? false,
    ritual: entry.ritual || /ritual/i.test(castingTime),
    upcast: level > 0 && UPCAST_SPELLS.has(entry.name),
  };
}

export type FeatureActionDef = {
  cost: ActionCost;
  // War Priest's bonus action attack only exists once the Attack action
  // has been taken this turn, so the turn menu only offers it then.
  requiresAttackAction: boolean;
};

export const FEATURE_DEFS: Record<string, FeatureActionDef> = {
  "War Priest": { cost: "bonus", requiresAttackAction: true },
  "Channel Divinity": { cost: "action", requiresAttackAction: false },
  "Magic Deck of Cards": { cost: "action", requiresAttackAction: false },
};

export function featureActionDef(name: string): FeatureActionDef {
  return FEATURE_DEFS[name] ?? { cost: "action", requiresAttackAction: false };
}

export const CONDITIONS: { name: string; reminder: string }[] = [
  { name: "Blinded", reminder: "Cannot see. Attacks against them have advantage, their own attacks have disadvantage, and sight based checks fail." },
  { name: "Charmed", reminder: "Cannot attack or target the charmer with harmful effects. The charmer has advantage on social checks with them." },
  { name: "Deafened", reminder: "Cannot hear, and fails checks that rely on hearing." },
  { name: "Frightened", reminder: "Disadvantage on ability checks and attack rolls while the source of the fear is in sight, and cannot move closer to it." },
  { name: "Grappled", reminder: "Speed is 0. It ends if the grappler is incapacitated, or the creature is moved out of the grappler's reach." },
  { name: "Incapacitated", reminder: "Cannot take actions or reactions." },
  { name: "Invisible", reminder: "Cannot be seen without special help. Their attacks have advantage, and attacks against them have disadvantage." },
  { name: "Paralyzed", reminder: "Incapacitated and cannot move or speak. Fails Strength and Dexterity saves, attacks against them have advantage, and any hit from within 5 feet is a critical hit." },
  { name: "Petrified", reminder: "Turned to stone: incapacitated and unaware of everything. Attacks against them have advantage, and they resist all damage." },
  { name: "Poisoned", reminder: "Disadvantage on attack rolls and ability checks." },
  { name: "Prone", reminder: "Can only crawl, or stand up by spending half their movement. Their attacks have disadvantage; attacks against them have advantage in melee and disadvantage at range." },
  { name: "Restrained", reminder: "Speed is 0. Attacks against them have advantage; their own attacks and Dexterity saves have disadvantage." },
  { name: "Stunned", reminder: "Incapacitated, cannot move, and can speak only falteringly. Fails Strength and Dexterity saves, and attacks against them have advantage." },
  { name: "Unconscious", reminder: "Incapacitated, drops what they hold, falls prone and is unaware. Fails Strength and Dexterity saves, and any hit from within 5 feet is a critical hit." },
  { name: "Exhaustion", reminder: "Worsening levels of wear: disadvantage on checks, then halved speed, then disadvantage on attacks and saves, then halved hit point maximum, then speed 0, then death." },
];
