// SRD 5.2.1 rules reference for this campaign.
//
// Source: System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of
// the Coast LLC, published 1 May 2025, available at
// https://www.dndbeyond.com/srd and as a PDF at
// https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
// Licence: Creative Commons Attribution 4.0 International (CC BY 4.0),
// https://creativecommons.org/licenses/by/4.0/legalcode
//
// Attribution required by that licence, reproduced exactly as the SRD
// itself asks for it:
// "This work includes material from the System Reference Document
// 5.2.1 (\"SRD 5.2.1\") by Wizards of the Coast LLC, available at
// https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
// Creative Commons Attribution 4.0 International License, available at
// https://creativecommons.org/licenses/by/4.0/legalcode."
//
// What lives here is this table's working reference: the SRD's own
// contents and page numbers (facts about the document), plus short
// plain summaries of each rule written for this Space. The full rule
// text itself stays in the official PDF linked above; summaries are
// deliberately brief so a player or the DM can find the right rule
// and its SRD page in seconds, then read the full text there.

export const SRD_META = {
  name: "System Reference Document 5.2.1",
  shortName: "SRD 5.2.1",
  version: "5.2.1",
  publisher: "Wizards of the Coast LLC",
  published: "1 May 2025",
  licence: "Creative Commons Attribution 4.0 International (CC BY 4.0)",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/legalcode",
  officialPageUrl: "https://www.dndbeyond.com/srd",
  pdfUrl: "https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf",
  attribution:
    "This work includes material from the System Reference Document 5.2.1 (\"SRD 5.2.1\") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.",
  scopeNote:
    "The SRD is the free, shareable core of the 2024 revised rules, not the full Player's Handbook. It covers Playing the Game, Character Creation, Classes, Origins, Feats, Equipment, Spells, the Rules Glossary, Magic Items and Monsters. Some Handbook content is not in it, for example the Artificer class, the Aasimar species and the Beholder, and for Clerics it includes the Life Domain subclass, so a War Domain cleric's domain features come from the Handbook, not the SRD.",
} as const;

export type SrdChapter = { title: string; page: number; detail: string };
export const SRD_CHAPTERS: SrdChapter[] = [
  { title: "Legal Information", page: 1, detail: "The CC BY 4.0 licence and the attribution statement this Space uses." },
  { title: "Playing the Game", page: 5, detail: "Rhythm of play, the six abilities, D20 Tests, actions, exploration, travel and combat." },
  { title: "Character Creation", page: 19, detail: "Building a character, level advancement, starting at higher levels and multiclassing." },
  { title: "Classes", page: 28, detail: "Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock and Wizard, each with one subclass and its spell list where it has one." },
  { title: "Character Origins", page: 83, detail: "Backgrounds (Acolyte, Criminal, Sage, Soldier) and species (Dragonborn, Dwarf, Elf, Gnome, Goliath, Halfling, Human, Orc, Tiefling)." },
  { title: "Feats", page: 87, detail: "Origin feats, general feats, Fighting Style feats and Epic Boon feats." },
  { title: "Equipment", page: 89, detail: "Coins, weapons and mastery properties, armour, tools, adventuring gear, mounts, lifestyle and crafting." },
  { title: "Spells", page: 104, detail: "Gaining and casting spells, then spell descriptions A to Z from page 107." },
  { title: "Rules Glossary", page: 176, detail: "The alphabetical definitions the rest of the rules rely on, including every condition." },
  { title: "Gameplay Toolbox", page: 192, detail: "Travel pace, creating a background, curses, environmental effects, fear, poison, traps and building combat encounters." },
  { title: "Magic Items", page: 204, detail: "Categories, rarity, activation, cursed and sentient items, then Magic Items A to Z from page 209." },
  { title: "Monsters", page: 254, detail: "How to read and run a stat block, then Monsters A to Z from page 258 and Animals from page 344." },
];

export type SrdRule = {
  id: string;
  title: string;
  category: string;
  page: number;
  summary: string;
  keywords: string[];
};

export const SRD_RULES: SrdRule[] = [
  { id: "six-abilities", title: "The six abilities", category: "Playing the Game", page: 5, summary: "Every creature has Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma. A score's modifier is (score minus 10) divided by 2, rounded down, and that modifier is what gets added to D20 Tests and damage where the rule says so.", keywords: ["ability", "strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma", "modifier", "score"] },
  { id: "d20-tests", title: "D20 Tests", category: "Playing the Game", page: 6, summary: "The core roll of the game: roll a d20, add the relevant ability modifier and Proficiency Bonus if proficient, and compare with a target number. Ability checks, saving throws and attack rolls are all D20 Tests, and a natural 20 or natural 1 matters most on attack rolls and death saves.", keywords: ["d20", "test", "roll", "check", "dc", "target"] },
  { id: "ability-checks", title: "Ability checks and skills", category: "Playing the Game", page: 6, summary: "When the outcome is uncertain and failure has a consequence, the DM calls for an ability check against a Difficulty Class (DC). A skill such as Perception (Wisdom) or Athletics (Strength) focuses the check; if you are proficient in the skill you add your Proficiency Bonus. Typical DCs run from 5 (very easy) through 10, 15 and 20 to 30 (nearly impossible).", keywords: ["ability check", "skill", "perception", "athletics", "stealth", "dc", "difficulty class", "proficiency"] },
  { id: "saving-throws", title: "Saving throws", category: "Playing the Game", page: 7, summary: "A saving throw is your attempt to resist a spell, trap, poison or other threat you are not choosing to face. Roll a d20 plus the ability modifier, plus your Proficiency Bonus if you are proficient in that save. Meet or beat the DC to succeed; spells set the DC from the caster's spell save DC.", keywords: ["saving throw", "save", "resist", "dc", "spell save dc"] },
  { id: "attack-rolls", title: "Attack rolls", category: "Playing the Game", page: 7, summary: "To attack, roll a d20 plus your ability modifier (Strength for most melee, Dexterity for ranged and Finesse weapons) plus Proficiency Bonus if you are proficient with the weapon. Meet or beat the target's Armour Class (AC) to hit. A natural 20 is a Critical Hit, a natural 1 always misses.", keywords: ["attack", "to hit", "ac", "armour class", "armor class", "critical"] },
  { id: "advantage-disadvantage", title: "Advantage and Disadvantage", category: "Playing the Game", page: 7, summary: "With Advantage you roll two d20s and use the higher; with Disadvantage you use the lower. They never stack with themselves, and if you have both at once they cancel out and you roll one die. Only one applies to any single D20 Test.", keywords: ["advantage", "disadvantage", "roll twice"] },
  { id: "proficiency", title: "Proficiency Bonus", category: "Playing the Game", page: 8, summary: "Your Proficiency Bonus starts at +2 at level 1 and rises with your level, reaching +3 at level 5. You add it to D20 Tests you are proficient in, and to your spell attack rolls and spell save DC (8 plus Proficiency Bonus plus spellcasting modifier). If a rule lets you add it twice or not at all, that rule says so.", keywords: ["proficiency", "proficiency bonus", "pb", "expertise"] },
  { id: "heroic-inspiration", title: "Heroic Inspiration", category: "Playing the Game", page: 6, summary: "A 2024 rules change in SRD 5.2.1: Heroic Inspiration lets you reroll one die you have just rolled, and you must use the new roll. You can hold only one at a time; gaining it while you already have it means it is wasted, or can be passed to another player character who lacks it where the table allows.", keywords: ["inspiration", "heroic inspiration", "reroll"] },
  { id: "actions", title: "Actions on your turn", category: "Playing the Game", page: 9, summary: "On your turn you move and take one action. The standard actions include Attack, Cast a Spell, Dash (double your movement), Disengage (leave reach without provoking), Dodge (attackers have Disadvantage and you gain Advantage on Dexterity saves), Help, Hide, Ready, Search, Study, Influence and Utilise. Improvising something else is always allowed; the DM rules on it.", keywords: ["action", "dash", "disengage", "dodge", "help", "hide", "ready", "attack action"] },
  { id: "bonus-actions", title: "Bonus Actions", category: "Playing the Game", page: 10, summary: "You get a Bonus Action only when a feature, spell or item specifically gives you one, such as Healing Word or a War Priest's extra attack. You choose when to take it on your turn, and you can take only one per turn.", keywords: ["bonus action", "healing word", "war priest"] },
  { id: "reactions", title: "Reactions", category: "Playing the Game", page: 10, summary: "A Reaction is an instant response to a trigger, such as an Opportunity Attack when an enemy leaves your reach, the Shield spell when you are hit, or Counterspell. You get one Reaction per round, and it refreshes at the start of your own turn.", keywords: ["reaction", "opportunity attack", "shield", "counterspell", "trigger"] },
  { id: "order-of-combat", title: "The order of combat and Initiative", category: "Combat", page: 13, summary: "Combat runs in rounds of about 6 seconds. Everyone rolls Initiative (a Dexterity check) and acts in that order each round. On your turn you can move up to your Speed and take one action, plus any Bonus Action or free interaction a rule gives you. Your Reaction refreshes when your turn starts.", keywords: ["combat", "initiative", "round", "turn order", "dexterity"] },
  { id: "movement-position", title: "Movement and position", category: "Combat", page: 14, summary: "You can split your movement before and after your action. Difficult Terrain costs extra movement, standing up from Prone costs half your Speed, and moving through an ally's space is allowed while an enemy's space is not, unless a rule says otherwise. Leaving an enemy's reach normally provokes an Opportunity Attack.", keywords: ["movement", "speed", "difficult terrain", "prone", "opportunity attack", "reach"] },
  { id: "making-an-attack", title: "Making an attack, range and cover", category: "Combat", page: 14, summary: "Pick a target in range, roll to hit against its AC, and on a hit roll damage. Half Cover gives +2 to AC and Dexterity saves, Three-Quarters Cover gives +5, and a target behind Total Cover cannot be targeted directly. Ranged attacks in close combat have Disadvantage when an enemy is within 5 feet, and ranged attacks have a normal and a long range, with Disadvantage beyond normal range.", keywords: ["attack", "cover", "range", "ranged", "melee", "reach", "grapple", "shove"] },
  { id: "grapple-shove", title: "Grappling and shoving", category: "Combat", page: 14, summary: "Instead of damage, an Unarmed Strike can grapple (the target makes a Strength or Dexterity save against 8 plus your Strength modifier plus Proficiency Bonus, or gains the Grappled condition) or shove a creature 5 feet away or knock it Prone on the same save. This is how a strong character controls a fight without a weapon.", keywords: ["grapple", "shove", "unarmed strike", "prone", "push"] },
  { id: "damage-healing", title: "Damage and healing", category: "Combat", page: 16, summary: "On a hit, roll the weapon or spell's damage dice and add the relevant modifier. Hit Points are not meat: losing them is being worn down, and healing restores them up to your maximum. You never go below 0 Hit Points.", keywords: ["damage", "healing", "hit points", "hp", "heal"] },
  { id: "critical-hits", title: "Critical Hits", category: "Combat", page: 16, summary: "A natural 20 on an attack roll is a Critical Hit: roll all the attack's damage dice twice and add them together, then add modifiers once. Extra dice the attack adds, such as Sneak Attack dice, are doubled too; dice added by other effects that are not part of the attack are not.", keywords: ["critical", "crit", "natural 20", "double dice"] },
  { id: "resistance-vulnerability", title: "Damage types, Resistance and Vulnerability", category: "Combat", page: 16, summary: "Damage has a type, such as Fire, Radiant or Bludgeoning. Resistance halves damage of that type (rounded down), Vulnerability doubles it, and Immunity reduces it to zero. If several apply, apply Immunity, then Resistance or Vulnerability, once each.", keywords: ["resistance", "vulnerability", "immunity", "damage type", "radiant", "fire"] },
  { id: "dropping-to-zero", title: "Dropping to 0 Hit Points and death saves", category: "Combat", page: 17, summary: "At 0 Hit Points you fall Unconscious and make death saving throws at the start of each of your turns: a plain d20, 10 or higher is a success. Three successes stabilise you; three failures kill you. A natural 20 returns you to 1 Hit Point, a natural 1 counts as two failures, and taking damage while at 0, or a Critical Hit against you, adds failures.", keywords: ["death save", "death saving throw", "unconscious", "0 hit points", "dying", "stabilise"] },
  { id: "temporary-hp", title: "Temporary Hit Points", category: "Combat", page: 18, summary: "Temporary Hit Points are a buffer lost before real Hit Points. They do not stack: when you gain more, you choose whether to keep the pool you have or take the new one. They are not healing and cannot raise you above 0 on their own unless a rule says so.", keywords: ["temporary hit points", "temp hp", "buffer"] },
  { id: "conditions", title: "Conditions", category: "Rules Glossary", page: 176, summary: "Conditions change what a creature can do: Blinded, Charmed, Deafened, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned and Unconscious, plus Exhaustion with its worsening levels. Each condition's full effect is defined in the Rules Glossary, and this Space's sheet shows a plain reminder for each one.", keywords: ["condition", "blinded", "charmed", "frightened", "grappled", "paralyzed", "poisoned", "prone", "restrained", "stunned", "unconscious", "exhaustion", "invisible"] },
  { id: "hiding-vision", title: "Hiding, vision and light", category: "Playing the Game", page: 11, summary: "To hide you need cover or heavy obscurement and a Dexterity (Stealth) check against passive Perception. Bright Light, Dim Light and Darkness set what can be seen; Darkvision and other senses change that, and a heavily obscured area effectively blinds creatures relying on sight in it.", keywords: ["hide", "stealth", "vision", "light", "darkness", "darkvision", "perception", "obscured"] },
  { id: "travel-exploration", title: "Exploration and travel pace", category: "Playing the Game", page: 11, summary: "Exploration is handled in minutes and hours rather than rounds. A normal travel pace is about 3 miles per hour or 24 miles per day; a fast pace is quicker but penalises Perception, and a slow pace allows Stealth. The Gameplay Toolbox (page 192) expands travel, hazards and environmental effects.", keywords: ["travel", "exploration", "pace", "journey", "marching"] },
  { id: "rests", title: "Short Rests and Long Rests", category: "Rules Glossary", page: 176, summary: "A Short Rest is at least 1 hour of light activity, during which you can spend Hit Dice to heal and some features return, such as a Cleric's Channel Divinity. A Long Rest is at least 8 hours, restores all Hit Points and spent spell slots, returns all Hit Dice up to half your level, and clears one level of Exhaustion. You can benefit from only one Long Rest in 24 hours.", keywords: ["rest", "short rest", "long rest", "hit dice", "heal", "spell slots"] },
  { id: "casting-spells", title: "Casting spells", category: "Spells", page: 104, summary: "Every spell has a level, a casting time, range, components and duration. Cantrips are cast at will. A levelled spell spends a spell slot of its level or higher. Verbal, Somatic and Material components must be provided, a spell with a longer casting time needs concentration while you cast it, and you cannot cast two levelled spells with your action and Bonus Action on the same turn beyond the SRD's one-slot-per-turn limit.", keywords: ["spellcasting", "cast", "spell", "components", "cantrip", "casting time"] },
  { id: "spell-slots-upcasting", title: "Spell slots, upcasting and rituals", category: "Spells", page: 104, summary: "Spell slots are spent as you cast and return on a Long Rest (with class exceptions). Casting a spell with a higher slot than its level is upcasting: only spells whose description says so gain anything from it, such as extra damage or extra targets. A spell tagged Ritual can be cast without spending a slot by adding 10 minutes, if your class feature allows ritual casting.", keywords: ["spell slot", "upcast", "upcasting", "ritual", "higher level"] },
  { id: "concentration", title: "Concentration", category: "Spells", page: 104, summary: "Some spells need Concentration for up to their full duration, and you can concentrate on only one at a time. Taking damage while concentrating calls for a Constitution save, DC 10 or half the damage taken, whichever is higher, or concentration ends. Casting another concentration spell, being Incapacitated or dying also ends it.", keywords: ["concentration", "constitution save", "maintain spell", "bless"] },
  { id: "spell-save-attack", title: "Spell save DC and spell attacks", category: "Spells", page: 104, summary: "Your spell save DC is 8 plus your Proficiency Bonus plus your spellcasting ability modifier (Wisdom for a Cleric). Your spell attack bonus is your Proficiency Bonus plus that same modifier. Targets save against the DC; spell attacks roll against AC like other attacks.", keywords: ["spell save dc", "spell attack", "dc 13", "wisdom"] },
  { id: "cleric", title: "Cleric", category: "Classes", page: 36, summary: "Clerics are Wisdom-based divine spellcasters who prepare spells each day from the Cleric list, choosing a number equal to their Wisdom modifier plus their Cleric level, on top of any always-prepared domain spells. Core features include Spellcasting, Channel Divinity (Turn Undead and a domain use), and Divine Order at level 1. The Cleric spell list is on page 38 and the SRD subclass, Life Domain, on page 40.", keywords: ["cleric", "priest", "channel divinity", "turn undead", "divine order", "prepare spells", "life domain"] },
  { id: "cleric-channel-divinity", title: "Channel Divinity", category: "Classes", page: 36, summary: "Channel Divinity is a Cleric's pool of divine power, used for Turn Undead and for domain features. At low levels it holds one use, returns on a Short or Long Rest, and grows with Cleric level. Turn Undead forces undead that fail a Wisdom save to be turned for a minute or until they take damage.", keywords: ["channel divinity", "turn undead", "war priest"] },
  { id: "war-priest-note", title: "War Priest and the War Domain", category: "Classes", page: 36, summary: "War Priest, the bonus-action weapon attack a War Domain cleric gains, and the War Domain spell list are Player's Handbook content, not SRD content: SRD 5.2.1 includes only the Life Domain for Clerics. A table running a War Domain cleric keeps that domain exactly as built from the character's own sheet, and uses the SRD for everything around it, including bonus actions, spellcasting and Channel Divinity.", keywords: ["war priest", "war domain", "domain", "bonus attack"] },
  { id: "level-up-multiclass", title: "Level advancement and multiclassing", category: "Character Creation", page: 23, summary: "Characters advance by experience or milestones as the DM runs it, gaining Hit Points, features and, at set levels, Proficiency Bonus increases and Ability Score Improvements or feats. Multiclassing (page 24) requires meeting each class's ability minimums and combines features and spell slots by the multiclass rules.", keywords: ["level up", "level", "xp", "experience", "multiclass", "ability score improvement", "feat"] },
  { id: "weapons-mastery-armour", title: "Weapons, mastery properties and armour", category: "Equipment", page: 89, summary: "Weapons list their damage, properties and a Mastery property (page 90), such as Vex, Sap, Nick or Push, usable if you have the class feature that grants mastery with that weapon. Armour gives its AC by category and needs the matching armour training to wear effectively; a shield adds +2 to AC. Coins run 1 gold piece to 10 silver to 100 copper.", keywords: ["weapon", "mastery", "vex", "sap", "armour", "armor", "shield", "training", "coins", "gold"] },
];

// A compact digest injected into DM prompts, so narration, checks,
// DCs and spell rulings are decided under SRD 5.2.1 rather than from
// memory. Kept short on purpose: the full text is the PDF.
export const SRD_DIGEST = [
  "Rules reference: SRD 5.2.1 (System Reference Document 5.2.1, Wizards of the Coast LLC, CC BY 4.0). Decide every mechanic under SRD 5.2.1:",
  "D20 Tests (ability checks, saving throws, attack rolls) are d20 plus ability modifier plus Proficiency Bonus when proficient, against a DC or AC. Advantage rolls two d20 and takes the higher, Disadvantage the lower; both together cancel.",
  "On a turn a character moves up to their Speed and takes one action (Attack, Cast a Spell, Dash, Disengage, Dodge, Help, Hide, Ready and the other standard actions), plus a Bonus Action only when a feature or spell grants one, and one Reaction per round which refreshes at the start of their own turn.",
  "A natural 20 on an attack is a Critical Hit (damage dice rolled twice); a natural 1 always misses. Resistance halves a damage type, Vulnerability doubles it, Immunity negates it.",
  "At 0 Hit Points a character falls Unconscious and makes death saves (d20, 10 or higher succeeds; three successes stabilise, three failures kill, natural 20 restores 1 HP, natural 1 counts as two failures).",
  "Spell save DC is 8 plus Proficiency Bonus plus spellcasting modifier (Wisdom for Clerics); spell attack is Proficiency Bonus plus that modifier. A levelled spell spends a slot of its level or higher, upcasting only helps where the spell says so, rituals add 10 minutes and spend no slot, and Concentration covers one spell at a time and is tested by a Constitution save (DC 10 or half the damage) when the caster takes damage.",
  "A Short Rest is at least 1 hour and returns Short Rest features and lets Hit Dice heal; a Long Rest is at least 8 hours and returns Hit Points, spell slots and Long Rest features.",
  "Apply the SRD's conditions as defined in its Rules Glossary. Where the SRD has no rule for a Handbook-only feature in play (for example the War Domain), rule in the SRD's spirit and say so only if the player asks. Never quote long SRD passages in narration; state the ruling in your own words and name the SRD section when a ruling matters.",
].join(" ");

/* ----- XP and levelling tables (SRD 5.2.1) -----
   Experience point thresholds by level are from the SRD 5.2.1
   Character Creation chapter (level advancement); challenge rating
   XP values are the SRD's monster XP by challenge rating; the
   per-character encounter thresholds are the encounter-building
   values the Gameplay Toolbox chapter works from; and the Cleric
   table is the class table in the SRD's Classes chapter (Cleric,
   page 36): Hit Die d8, spell slots per level, Channel Divinity
   uses and Proficiency Bonus by level. The level-up flow reads its
   numbers from here, the Space's SRD rules reference, never from
   values scattered through the engine. War Domain features are
   Handbook content, not SRD content (see the war-priest-note rule
   above), so subclass feature names below stay generic: the flow
   names the step and records the feature from the character's own
   sheet rather than inventing SRD text for it. */

// XP needed to REACH each level (index 0 is level 1).
export const XP_THRESHOLDS: number[] = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

export function xpFloorForLevel(level: number): number {
  const l = Math.max(1, Math.min(20, Math.floor(level) || 1));
  return XP_THRESHOLDS[l - 1] ?? 0;
}
// The threshold for the level AFTER the given one, or null at 20.
export function xpNextThreshold(level: number): number | null {
  const l = Math.max(1, Math.min(20, Math.floor(level) || 1));
  return l >= 20 ? null : (XP_THRESHOLDS[l] ?? null);
}
export function levelForXp(xp: number): number {
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (xp >= (XP_THRESHOLDS[i] ?? 0)) level = i + 1;
  }
  return level;
}

// XP value of one creature by challenge rating, keyed by the CR as
// written ("0", "1/8", "1/4", "1/2", "1" ... "30").
export const CR_XP: Record<string, number> = {
  "0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700,
  "4": 1100, "5": 1800, "6": 2300, "7": 2900, "8": 3900, "9": 5000, "10": 5900,
  "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000,
  "17": 18000, "18": 20000, "19": 22000, "20": 25000, "21": 33000, "22": 41000,
  "23": 50000, "24": 62000, "25": 75000, "26": 90000, "27": 105000, "28": 120000,
  "29": 135000, "30": 155000,
};
export function xpForCr(cr: string): number | null {
  const key = cr.trim();
  if (key in CR_XP) return CR_XP[key] ?? null;
  // A decimal CR (0.125, 0.25, 0.5) names the same fractional ratings.
  const n = Number(key);
  if (Number.isFinite(n)) {
    if (n === 0.125) return 25;
    if (n === 0.25) return 50;
    if (n === 0.5) return 100;
    if (Number.isInteger(n) && n >= 0 && n <= 30) return CR_XP[String(n)] ?? null;
  }
  return null;
}

// Per-character encounter XP thresholds by character level: a
// non-combat challenge of a given difficulty pays one character the
// threshold value, exactly as fighting an encounter of that
// difficulty would. Index 0 is level 1.
export const ENCOUNTER_XP: { easy: number; medium: number; hard: number; deadly: number }[] = [
  { easy: 25, medium: 50, hard: 75, deadly: 100 },
  { easy: 50, medium: 100, hard: 150, deadly: 200 },
  { easy: 75, medium: 150, hard: 225, deadly: 400 },
  { easy: 125, medium: 250, hard: 375, deadly: 500 },
  { easy: 250, medium: 500, hard: 750, deadly: 1100 },
  { easy: 300, medium: 600, hard: 900, deadly: 1400 },
  { easy: 350, medium: 750, hard: 1100, deadly: 1700 },
  { easy: 450, medium: 900, hard: 1400, deadly: 2100 },
  { easy: 550, medium: 1100, hard: 1600, deadly: 2400 },
  { easy: 600, medium: 1200, hard: 1900, deadly: 2800 },
  { easy: 800, medium: 1600, hard: 2400, deadly: 3600 },
  { easy: 1000, medium: 2000, hard: 3000, deadly: 4500 },
  { easy: 1100, medium: 2200, hard: 3400, deadly: 5100 },
  { easy: 1250, medium: 2500, hard: 3800, deadly: 5700 },
  { easy: 1400, medium: 2800, hard: 4300, deadly: 6400 },
  { easy: 1600, medium: 3200, hard: 4800, deadly: 7200 },
  { easy: 2000, medium: 3900, hard: 5900, deadly: 8800 },
  { easy: 2100, medium: 4200, hard: 6300, deadly: 9500 },
  { easy: 2400, medium: 4900, hard: 7300, deadly: 10900 },
  { easy: 2800, medium: 5700, hard: 8500, deadly: 12700 },
];
export function encounterXpFor(level: number, difficulty: "easy" | "medium" | "hard" | "deadly"): number {
  const l = Math.max(1, Math.min(20, Math.floor(level) || 1));
  return ENCOUNTER_XP[l - 1]?.[difficulty] ?? 0;
}

export type ClericLevelRow = {
  level: number;
  proficiencyBonus: number;
  channelDivinityUses: number; // 0 before the feature arrives at level 2
  spellSlots: number[]; // per spell level, index 0 is 1st level slots
  features: string[];
  asi: boolean;
};
// The Cleric table from the SRD's Classes chapter. Spell slots are
// the full-caster progression; Channel Divinity holds one use from
// level 2, two from level 6 and three from level 18, returning on a
// Short or Long Rest.
export const CLERIC_HIT_DIE = 8;
export const CLERIC_TABLE: ClericLevelRow[] = [
  { level: 1, proficiencyBonus: 2, channelDivinityUses: 0, spellSlots: [2], features: ["Spellcasting", "Divine Order"], asi: false },
  { level: 2, proficiencyBonus: 2, channelDivinityUses: 1, spellSlots: [3], features: ["Channel Divinity"], asi: false },
  { level: 3, proficiencyBonus: 2, channelDivinityUses: 1, spellSlots: [4, 2], features: ["Cleric Subclass feature"], asi: false },
  { level: 4, proficiencyBonus: 2, channelDivinityUses: 1, spellSlots: [4, 3], features: [], asi: true },
  { level: 5, proficiencyBonus: 3, channelDivinityUses: 1, spellSlots: [4, 3, 2], features: ["Sear Undead"], asi: false },
  { level: 6, proficiencyBonus: 3, channelDivinityUses: 2, spellSlots: [4, 3, 3], features: ["Cleric Subclass feature"], asi: false },
  { level: 7, proficiencyBonus: 3, channelDivinityUses: 2, spellSlots: [4, 3, 3, 1], features: ["Blessed Strikes"], asi: false },
  { level: 8, proficiencyBonus: 3, channelDivinityUses: 2, spellSlots: [4, 3, 3, 2], features: [], asi: true },
  { level: 9, proficiencyBonus: 4, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 1], features: [], asi: false },
  { level: 10, proficiencyBonus: 4, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2], features: ["Divine Intervention"], asi: false },
  { level: 11, proficiencyBonus: 4, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1], features: [], asi: false },
  { level: 12, proficiencyBonus: 4, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1], features: [], asi: true },
  { level: 13, proficiencyBonus: 5, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1, 1], features: [], asi: false },
  { level: 14, proficiencyBonus: 5, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1, 1], features: ["Improved Blessed Strikes"], asi: false },
  { level: 15, proficiencyBonus: 5, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1, 1, 1], features: [], asi: false },
  { level: 16, proficiencyBonus: 5, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1, 1, 1], features: [], asi: true },
  { level: 17, proficiencyBonus: 6, channelDivinityUses: 2, spellSlots: [4, 3, 3, 3, 2, 1, 1, 1, 1], features: ["Cleric Subclass feature"], asi: false },
  { level: 18, proficiencyBonus: 6, channelDivinityUses: 3, spellSlots: [4, 3, 3, 3, 1, 1, 1, 1], features: [], asi: false },
  { level: 19, proficiencyBonus: 6, channelDivinityUses: 3, spellSlots: [4, 3, 3, 3, 2, 1, 1, 1], features: [], asi: true },
  { level: 20, proficiencyBonus: 6, channelDivinityUses: 3, spellSlots: [4, 3, 3, 3, 2, 2, 1, 1], features: ["Greater Divine Intervention"], asi: false },
];
export function clericRowFor(level: number): ClericLevelRow {
  const l = Math.max(1, Math.min(20, Math.floor(level) || 1));
  return CLERIC_TABLE[l - 1] ?? CLERIC_TABLE[0]!;
}
// Hit dice by class for the level-up HP roll, from the SRD class
// tables. Classes not listed fall back to d8.
export const CLASS_HIT_DICE: Record<string, number> = {
  barbarian: 12, fighter: 10, paladin: 10, ranger: 10,
  bard: 8, cleric: 8, druid: 8, monk: 8, rogue: 8, warlock: 8,
  sorcerer: 6, wizard: 6,
};
export function hitDieForClass(charClass: string): number {
  const key = Object.keys(CLASS_HIT_DICE).find((k) => charClass.toLowerCase().includes(k));
  return key ? (CLASS_HIT_DICE[key] ?? 8) : 8;
}

export function searchSrdRules(query: string): SrdRule[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  const scored = SRD_RULES.map((r) => {
    const hay = `${r.title} ${r.category} ${r.summary} ${r.keywords.join(" ")}`.toLowerCase();
    let score = 0;
    if (hay.includes(q)) score += 5;
    for (const t of terms) if (hay.includes(t)) score += 1;
    return { r, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((x) => x.r);
}
