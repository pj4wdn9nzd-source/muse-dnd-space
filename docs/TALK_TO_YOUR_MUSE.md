# Talk to Your Muse: setting this Space up in plain words

You do not need to touch code to use this repository. Your Muse does the editing and the rebuilding. Your job is to say, in plain words, what you want, and then to check the result.

This guide gives you words you can copy, paste and fill in. Every prompt below is written to be pasted into a normal chat with your Muse, the same Muse that can build and edit Spaces for you.

If you want the technical version of any of this, with file names and constants, it is in `docs/IMPORT.md`. You never need it unless you want it.

## The two conversations, do not mix them up

There are two different places you will talk, and keeping them apart makes everything simpler.

1. **Setup talk happens in chat with your Muse, outside the Space.** Building the Space, changing the world, replacing a map, changing the narrator voice, fixing something that looks wrong. All of that is setup, and all of it happens out here.
2. **Play happens inside the Space.** What your character says and does goes in the Space's action box, or on its turn menu in combat. Play is not setup. If you type a setup request into the Space mid game, you will confuse your campaign record.

A good habit: one chat for setup, kept just for this Space, and the Space itself for play.

## Ground rules worth saying once, at the start

Paste this near the beginning of your setup chat. It sets how your Muse should work on this Space, and it prevents most of the common disappointments.

> Before you change anything in this Space, tell me what you plan to change and what will stay the same, and wait for me to say build. Make one change at a time. After each build, do not tell me it is done until it has actually finished building and you have checked it works. Then ask me to check it on my phone before we call it finished. Never show me, or put anywhere I can see as a player, anything from the sealed DM notes. If the story text and the records ever disagree, the records and the ledger lines win, and corrections get added as new lines, never silent edits.

## Step 1: Build the Space

> I want you to build a Muse Space from the source code in this repository: [paste the repository link or say where the files are]. Keep the file layout exactly as it is, let the Space builder build it, and run the database migrations in order so it starts with an empty campaign. Do not invent any campaign content of your own. When it opens, tell me what you see on the first screen.

Then check it on your phone. It should open on an example campaign, described in Step 2. If it opens empty or shows an error, say so in the setup chat, in those words, and ask Muse to inspect and rebuild. Do not try to fix it yourself.

## Step 2: Try the example first

The Space starts with a small example world: a harbour town, an inn, a shop, a few people, a couple of contracts and one hidden quest. It is there so you can learn the Space safely.

Useful things to say while you explore it:

> Talk me through what is on this screen, one part at a time. What does the Chronicle do, what is the Pack, and where is my money shown?

> Start a throwaway session in the example world and let me try a few actions, a conversation, a purchase and a dice check, so I can see how each one is recorded.

Nothing in the example is precious. You will replace it or wipe it in Step 4, so experiment freely.

## Step 3: Design your own world, in plain words

Fill in this template and paste it into your setup chat. Leave blank anything you want your Muse to invent, and say so.

> Change my campaign to my own world. Here it is:
>
> Campaign title:
> The feel of the world (grim, cosy, swashbuckling, eerie, and so on):
> Where it is set, in a sentence or two:
> My starting town or place:
> The three or four locations there that matter most:
> The main people there, who they are and what they are like:
> My first job or contract, as my character would hear it:
> The hidden truth behind it, which is a sealed DM secret, never to be shown to me as a player:
> Anything you must never change:
>
> Plan the change first and show me the plan. When I say build, put this world in place of the example, rebuild the Space, and then show me the Campaign tab details so I can check the title, setting and starting place are mine.

Two things worth knowing:

- The sealed secret is what makes the mystery work. Give your Muse the truth, and let the spoiler firewall keep it from you in play. Discovering it is the game.
- You do not have to design the whole world up front. A starting town, a first job and a secret is enough. Ask your Muse to grow the map and the people as play reaches them, and to record everything it invents in the campaign record as it goes.

## Step 4: The map

The bundled map paintings show a northern mainland with islands. If that fits your world, keep them and just rename the places. If it does not:

> My world does not look like the bundled maps. Here is what it looks like instead: [describe it, or attach your own text free map art]. Keep place names out of the artwork itself, put the names in the data layer above it, and rebuild the atlas so the places, routes and travel times match my world. Show me the atlas afterwards so I can check each place sits where it should.

Text free matters. A name painted into the picture can never move, and your world will move.

## Step 5: Make your character

From scratch, one question at a time:

> Help me build my character from scratch under SRD 5.2.1. Ask me one question at a time and wait for each answer: species, class, background, ability scores, equipment. Then enter the character into the Space, set my starting coins and gear, and show me the finished sheet so I can check every number before we play.

From a sheet you already have:

> I am uploading a screenshot of my character sheet. Read it and build my character from it, then show me everything you read, abilities, saves, skills, attacks, spells and equipment, and flag anything you could not read clearly. Do not start play until I confirm the sheet is right.

Add a portrait the same way, by uploading a picture and asking Muse to attach it to the character. This repository ships with no portrait on purpose, so the choice is yours.

One honest limit to know about: the free SRD includes one subclass per class. If your character uses a subclass or feature from the Player's Handbook instead, that is fine, it comes from your own sheet, and the Space's rules section will flag it as Handbook content.

## Step 6: Change the feel

Everything presentational works the same way. Say what you want changed, ask for a sample where there is one, and check it before it goes live.

The narrator voice:

> Change the narration voice in my Space to a different voice you have available to you. Before you commit to it, make me a short sample file reading a passage from my campaign that I can play, and tell me plainly whether it is a file or a live preview. If I approve it, rebuild with that voice. If I do not, keep the current voice.

Turning narration off, changing the card borders, moving a button, renaming something on screen:

> Change [the thing] to [what you want]. Plan it first, build it when I say so, and I will check it on my phone. Change nothing else on that screen while you are there.

Bundle small fixes together. If three things annoy you on the same screen, list all three in one message, in full, and let your Muse make one repair pass. A list given a piece at a time produces a Space that drifts.

## Step 7: Playing well, in words

Inside the Space, you mostly just say what your character does. A few phrases help the systems work at their best:

- Say what you do, not what happens. "I search the desk" lets the dice decide. "I find a letter" does not.
- When a check appears, roll it rather than describing around it. The honest dice log is what keeps a long campaign fair.
- After anything involving money or gear, glance at the Pack and the purse. Buys, loot, gifts and losses should appear there in the same turn, with a ledger line in the Chronicle. If they do not, say this in the setup chat:

> In my last session, [what happened] changed in the story but my Pack and purse did not move. Inspect the record, fix the state so it matches what actually happened, and add a correcting ledger line that says what you fixed.

## Step 8: When something looks wrong

Describe what you saw, not what you think broke. Then:

> Something looks wrong in my Space: [describe exactly what you saw, and what you expected instead]. Inspect it before you change anything, tell me what you found, and propose one fix. Do not call it fixed until I have checked it on my phone.

This one pattern, symptom, inspect, one fix, phone check, is how the original Space was debugged, and it works.

## Step 9: Reset, start empty, and back up

Start again from your own seed:

> Reset my campaign back to my edited seed. Warn me first that this wipes my play data, and only go ahead when I confirm.

Start with no world at all:

> Empty the example world out completely and give me a blank campaign, just my character in an unnamed starting place. I will build the world with you as we play.

Back up, and do this every so often:

> Export my Space's data for me as a backup, and remind me to keep a copy of this repository with my world edits in it. My campaign lives in my Space's database, not in the repository, so the backup is the copy that matters.

## Step 10: Keep your own copy of the code up to date

If you keep your own copy of this repository, ask your Muse to look after it:

> Whenever you make a settled change to my Space, also update my copy of this repository with the same change, and tell me what you pushed. Try experiments on a branch, and only merge them into the main copy when I have checked the change in the Space and said it is settled.

## A short safety list

- Do not paste real personal information into your campaign. Invented people only.
- Download your own SRD 5.2.1 from Wizards of the Coast for reference, and never ask your Muse to put the SRD text, or any published book text, into a public repository.
- Keep the credits in `docs/CREDITS.md` intact in any copy you share. The framework this grew from was shared freely, and crediting it is part of the deal.
- If your Muse ever offers to reveal a sealed secret to make a setup task easier, refuse. Setup can always be done from the records you are allowed to see.
