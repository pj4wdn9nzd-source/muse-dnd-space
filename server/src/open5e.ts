// Open5e monster sources, as DM inspiration for this campaign.
//
// Open5e (https://open5e.com) aggregates openly licensed 5e content
// through its free public API at https://api.open5e.com. The monster
// sources below were verified against the live API on 6 Dec 2026:
// GET https://api.open5e.com/v1/documents/ listed 17 source books,
// and GET https://api.open5e.com/v1/monsters/?document__slug=<slug>
// returned the monster counts recorded here (3,207 monsters in
// total across all sources at the time of checking).
//
// Role in this Space, set by the user's follow-up on 6 Dec 2026:
// inspiration only. These books widen the DM's imagination for new
// creatures, variants, lair ideas and encounter shapes the SRD does
// not cover. They do not replace SRD 5.2.1 as the rules reference,
// they do not override anything already established in the fiction
// (the sealed truth and the atlas stay canon), and no stat block is
// imported wholesale as canon: the DM reskins what inspires it into
// this invented world and keeps its numbers honest under SRD 5.2.1.
// Product Identity creatures that are not openly licensed anywhere
// (for example Beholder and Mind Flayer) are never drawn from here.
//
// Licensing: the Kobold Press and EN Publishing monster books below
// are Open Game Content under the Open Gaming License (OGL 1.0a) as
// listed by the Open5e API; the 5e Core Rules source is the Wizards
// SRD line. Each result the search returns names its own source
// book, so credit travels with the creature.

export type MonsterSource = {
  slug: string;
  title: string;
  publisher: string;
  monsters: number | null;
  licence: string;
  url: string;
  note: string;
};

export const OPEN5E_META = {
  name: "Open5e",
  siteUrl: "https://open5e.com/monsters",
  apiUrl: "https://api.open5e.com/v1/monsters/",
  licenceNote:
    "Monster books aggregated by Open5e are Open Game Content under the Open Gaming License (OGL 1.0a), as listed in the Open5e API's document records. Inspiration is credited to the source book named on each result.",
  roleNote:
    "Inspiration, not canon: a wider bestiary for the DM to reskin into Aldermark. SRD 5.2.1 stays the rules reference, and anything already true in the fiction stays true.",
} as const;

export const MONSTER_SOURCES: MonsterSource[] = [
  { slug: "wotc-srd", title: "5e Core Rules (SRD)", publisher: "Wizards of the Coast", monsters: 322, licence: "Open Gaming License / SRD", url: "https://www.dndbeyond.com/srd", note: "The SRD monster line in Open5e's older 5.1-based listing. This campaign's own rules reference is the newer SRD 5.2.1; this source is here so a search can compare the classic version of a creature." },
  { slug: "tob", title: "Tome of Beasts", publisher: "Kobold Press", monsters: 391, licence: "Open Gaming License", url: "https://koboldpress.com/kpstore/product/tome-of-beasts-for-5th-edition-print/", note: "The original Kobold Press bestiary: fey courts, desert and underworld horrors, and folk-tale monsters that suit a gritty northern coast well." },
  { slug: "tob2", title: "Tome of Beasts 2", publisher: "Kobold Press", monsters: 383, licence: "Open Gaming License", url: "https://koboldpress.com/kpstore/product/tome-of-beasts-2-for-5th-edition/", note: "A second bestiary volume, strong on wilderness and sea creatures and on variants of familiar threats." },
  { slug: "tob3", title: "Tome of Beasts 3", publisher: "Kobold Press", monsters: 397, licence: "Open Gaming License", url: "https://koboldpress.com/kpstore/product/tome-of-beasts-3-for-5th-edition/", note: "The third volume, with more constructs, giants and high-country predators for the Northern Highlands and beyond." },
  { slug: "tob-2023", title: "Tome of Beasts 2023", publisher: "Kobold Press", monsters: 408, licence: "Open Gaming License", url: "https://koboldpress.com/kpstore/product/tome-of-beasts-1-2023-edition/", note: "The revised 2023 edition of the first Tome of Beasts, with updated stat blocks." },
  { slug: "cc", title: "Creature Codex", publisher: "Kobold Press", monsters: 356, licence: "Open Gaming License", url: "https://koboldpress.com/kpstore/product/creature-codex-for-5th-edition-dnd/", note: "A bestiary built around lairs, factions and creatures with agendas, good raw material for contract monsters that are more than a fight." },
  { slug: "menagerie", title: "Level Up Advanced 5e Monstrous Menagerie", publisher: "EN Publishing", monsters: 586, licence: "Open Gaming License", url: "https://www.levelup5e.com", note: "The largest single source in the API: classic creatures rebuilt with richer behaviour, signs and lore, useful for making a familiar monster feel investigated rather than met." },
  { slug: "blackflag", title: "Black Flag SRD", publisher: "Kobold Press", monsters: 360, licence: "Open Gaming License", url: "https://koboldpress.com/black-flag-reference-document/", note: "Kobold Press's own SRD line for Tales of the Valiant, a close cousin of the 5e rules and a clean source of core creature variants." },
];

export const OPEN5E_DIGEST =
  "Monster inspiration: beyond the SRD, you may draw inspiration from the Open5e monster sources (Kobold Press Tome of Beasts 1, 2, 3 and 2023, Creature Codex, EN Publishing's Monstrous Menagerie, and the Black Flag SRD, all Open Game Content via https://open5e.com) when you need a new creature, a variant, a lair idea or an encounter shape the SRD does not offer. Treat them as inspiration only: reskin whatever you borrow into this invented world with invented names where the fiction needs them, keep its challenge honest for the party's level under SRD 5.2.1, and never let a borrowed creature contradict anything already established, least of all the sealed truth. Never use Product Identity creatures that are not openly licensed (no Beholders, Mind Flayers or their kin).";
