# Credits and licences

Every outside source this project drew on, what each one contributed, and the terms it came under. If you reuse this code, keep these credits with it.

## The original framework

- **Claude-based-dnd-framework-complete**, by **hawaiidocpsb-dev**, built with **Claude (Anthropic)**.
- Repository: https://github.com/hawaiidocpsb-dev/Claude-based-dnd-framework-complete
- Public, created 29 November 2026.
- Licence: code under the MIT License; written material under Creative Commons Attribution 4.0 (CC BY 4.0), as stated in that repository's licence files.
- What it contributed: the base and the idea this Space started from. A ready to play framework for a long, persistent, rules honest D&D 5e campaign with Claude as Dungeon Master: audited modules, a spoiler firewall, honest dice, state written the moment it changes, and a record that survives every conversation. This Space's Chronicle, sealed DM reserve, honest dice log, write it when it happens discipline and spoiler firewall all descend from that framework's design.
- That framework ships with no campaign content, and none is reproduced here. This repository likewise ships with no real campaign content.

## This Space build

- Built by **Joseph Pisani** and **Cora (Muse)**, December 2026, as a Muse Space: the React client, the server action engines (turns, combat, weather, atlas, transactions, XP), the memory v2 system and its promotion, the continuity pack, Bantering Oak narration, and the presentation work.
- Code in this repository is MIT licensed, copyright Joseph Pisani. See `LICENSE` at the repository root.
- The memory discipline additions in the memory system (write time classification, the type match rule, the sequence sanity check, the conflict rule and the supersession register) come from Cora's Core, the memory system Joseph and Cora built for Cora herself, which itself grew out of this campaign's memory build.

## Rules: SRD 5.2.1

- **System Reference Document 5.2.1**, by **Wizards of the Coast LLC**.
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/legalcode
- Source: https://www.dndbeyond.com/srd
- Required attribution, as carried in the Space's Rules section: "This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode."
- The SRD document is **not redistributed** in this repository, and it was not redistributed in the upstream framework either. This repository carries an index of the SRD, page references, and short summaries written for this table. Each user downloads their own copy.
- Dungeons and Dragons is a trademark of Wizards of the Coast. This project is unofficial and is not affiliated with or endorsed by Wizards of the Coast.
- Note on scope: SRD 5.2.1 is a foundation, not the full Player's Handbook. Some Handbook content (for example the Artificer, and for Clerics the War Domain, where the SRD includes only the Life Domain) is not in it. In play, such features come from the character's own sheet, and the Space's rules index says so where it matters.

## Monster inspiration: Open5e

- **Open5e** (https://open5e.com), an open aggregation of openly licensed 5e content, used through its live API for monster inspiration only.
- Sources aggregated by Open5e and listed in `server/src/open5e.ts`, each credited on every search result in the Space: the 5e Core Rules (SRD) from Wizards of the Coast; Tome of Beasts 1, 2 and 3 and the Creature Codex from Kobold Press; the Monstrous Menagerie from EN Publishing (Level Up Advanced 5e); and the Black Flag SRD. These works are Open Game Content under the Open Gaming License, or their own stated terms on Open5e.
- How it is used here: inspiration only. The DM reskins what it borrows into the campaign world, keeps the challenge honest under SRD 5.2.1, and never lets a borrowed creature override the fiction. No monster text is redistributed in this repository; searches run against the live Open5e API. Product Identity creatures are never used.

## Platform

- Built as a Space in **Muse**, with **Claude** by Anthropic as the Dungeon Master model and co-author of the build, in the same spirit as the upstream framework's credit to Claude.
- The Bantering Oak narration voice is a text to speech voice provided through the Muse platform tooling. The voice identifier is a constant in `server/src/actions.ts`; importers can substitute their own.
- Ambience audio and artwork in `client/src/assets/` were produced for this Space during its build and are covered by this repository's MIT licence for code and, for the artwork and audio, are offered on the same permissive terms by the copyright holder. Place names are not baked into any artwork; atlas labels live in the data layer.
