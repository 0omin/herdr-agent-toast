# Changelog

One version for the whole repo, [Semantic Versioning](https://semver.org).
Each mod's `main.js` starts with the version it was released in.

- MAJOR: you must change your setup (a mod renamed, layout wiring changed, shared state keys renamed, an example removed).
- MINOR: something new (an example, an agent, a kind of notification).
- PATCH: fixes (bugs, colors, words, docs).

## v1.7.0

- In `toast-chroma` the time an agent works on a quest sets the quest's tier.
  - A cleared quest is worth 50 XP after less than 2 minutes of work, 100 XP from 2 minutes, 150 XP from 10 and 250 XP from 30.
    Combos and golden quests add to that as before.
  - From the second tier on the mob of the fight has the tier's color: blue, magenta, orange.
  - In the lane the time an agent has worked (`12m`) stands over it in the place of the working dots, from the first minute.
  - Pointing at a creature in the lane shows a label: the agent, its tab and what it does, for one at work or one that needs you how long, and for one at work the mob of its quest.
  - In the lane agents at work now stand before the ones that are done, and the mark over a creature stands 3 px above it.
- `preview` shows a mob of a higher tier too, ten scenes in all.
- `toast-chroma.since` also keeps the time each agent has worked on its quest and the mob of that quest.
- Nothing in your setup needs to change.

## v1.6.0

- In `toast-chroma` a boss waits with you and leaves when you answer.
  - A small boss stays over the creature on its card, next to the time the card has waited (`4m`, `3h`, `2d`), and reddens over ten minutes.
  - Once its agent is answered the boss retreats: the card says `BOSS FLED!`, goes quiet and stays until it is clicked.
    The agent's next cleared quest still fights the boss.
  - In the lane the `!` of an agent that needs you takes turns with the time it has waited.
- `preview` shows the retreat too, nine scenes in all.
- When the status of each open agent last changed is kept in a new key, `toast-chroma.since`.
- Nothing in your setup needs to change.

## v1.5.0

- `toast-chroma` gains five scenes on its cards.
  - A golden quest fights a golden mob.
  - A combo fights as many mobs as its count, three at the most.
  - A quest that reaches a new form ends with the creature blinking and turning into it.
  - An agent that needs you is a boss that stands on its card; the agent's next cleared quest fights it and says `BOSS DEFEATED!`.
  - A creature falls on its agent's `GAME OVER` card and gets up on the next quest that agent clears.
- `preview` shows these in turn, eight scenes in all.
- The XP is as before: none of the scenes adds or takes any.
- Which agents have a boss to beat or are fallen is kept in a new key, `toast-chroma.pending`.
- Nothing in your setup needs to change.

## v1.4.0

- New example: `toast-chroma`.
  Every agent is a pixel creature that grows with the tasks it finishes.
  - 12 creatures, one for each agent with a color of its own but goose and oh-my-pi; those two and unknown agents use Grok's.
  - 10 forms of 5 levels each, LV 1 to LV 50. A cleared quest is 50 XP, 500 XP make a level and combos add to it, as in `toast-quest`; 1 cleared quest in 50 is golden and worth 3 times its XP.
  - 3 skills, opened at LV 11, 21 and 31: a skill plays on the card of a cleared quest, as dots that fly from the creature to the mob it fights.
  - A cleared quest is a fight: a mob comes in on the card, is hit and bursts.
  - 2 items: 1 fight in 20 drops one that is not found yet. From LV 5 a found item can be worn, one at a time, and it changes only the look.
  - A card stays until it is clicked.
  - Under the cards a lane shows a small creature for every agent that is open; a click goes to that agent.
  - New commands: `menu` (then P for the party, E for the gear), `party`, `gear` and `preview`.
  - XP, combos, found items and worn items are kept in new keys: `toast-chroma.xp`, `toast-chroma.combo`, `toast-chroma.bag`, `toast-chroma.gear`.
- `install.sh` installs it like the others; for `toast-chroma` it also copies `creatures.js` and 12 PNG sheets, and checks that each sheet is a PNG.
- `toast-chroma` was tested with Herdr app 0.1.17.
- Nothing in your setup needs to change.

## v1.3.0

- `toast-quest` gains combos, trim levels, achievements and motion.
  - Combo: quests cleared by the same agent within 2 minutes add 10 XP a step, up to 50.
  - Past LV 50, each 5 levels are a step of metal trim, bronze to rainbow, and the XP bar takes the metal; past LV 200 the count starts again from LV 1 with a star.
  - 13 achievements, each shown once as a card of its own.
  - A level-up says `LEVEL UP!` and blinks the bar; a boss's glyph shakes.
- Tested with Herdr app 0.1.16.
- The XP stays in `toast-quest.xp`, as before; days, combos and achievements are kept in a new key, `toast-quest.stats`.
- Nothing in your setup needs to change.

## v1.2.0

- Every example has a `pick` command for the keyboard.
  It numbers the cards (1 to 9) and takes the keyboard: a digit opens that card as a click would, Enter or `pick` again opens the top one, and any other key without cmd, ctrl or alt gives the keyboard back to the pane it came from.
  `toast-history` opens its list first and numbers the 8 rows that show without scrolling; in `toast-retro` a number does what `Open` does, or `Dismiss` when there is no `Open`.
- To use it, bind it to a key in the `global` section of `keys.json`, for example `"cmd-j": "toast-agent.pick"`.
  `install.sh` does not do this for you.
- `core.js` adds `createPicker`, the picking every example shares.
- Nothing in your setup needs to change.

## v1.1.0

- Add two agents that Herdr app 0.1.16 knows: goose `#2EC4B6` and oh-my-pi `#A3E635`. Their icons come with Herdr app 0.1.16.
  On a light theme oh-my-pi is faint, like Cursor and Antigravity.
- `toast-agent` takes a card width from its floating block (`"props": { "width": 228 }`), like the other examples.
- Tested with Herdr app 0.1.16. Earlier releases were tested with 0.1.15; this one was not.
- Nothing in your setup needs to change.

## v1.0.0

- First stable release. It marks the start of the promise below, not a change: nothing in your setup needs to change.
  From here on, a change you must follow in your setup raises the MAJOR version.
- No mod, install step or layout wiring changed since v0.7.0; `install.sh` changed only its version comment.
- The README no longer says more examples are on the way.

## v0.7.0

- Add `toast-retro`: notifications as grey dialog boxes with a title bar that fades from the agent color, an icon for the kind, and `Open` and `Dismiss` buttons.
  Only the newest two show.
  The boxes are grey on every theme, with no font or sound of their own.
- `toast-retro` takes a box width from its floating block (`"props": { "width": 228 }`), like `toast-quest`.
- `install.sh`: the closing message now says "Sample notifications should be showing", as `toast-retro` shows two of its three.

## v0.6.0

- Add `toast-hud`: notifications as black control-room readouts with an uppercase status code (`AWAITING INPUT`, `COMPLETE`, `FAULT`, `CAUTION`, `NOTICE`).
  Corner brackets are in the agent color, and a cursor blinks on a card that needs you.
  The panels are black on every theme.
- `toast-hud` takes a card width from its floating block (`"props": { "width": 228 }`), like `toast-quest`.

## v0.5.0

- Add `toast-history`: every notification becomes a row in a list of the last 20, kept across restarts.
  A new one opens the list for 10 s; then it folds into a badge with the number of new rows (`≡ 3`).
  Click the badge to open the list, a row to go to that agent, `clear` to empty it.
- `toast-history` takes a list width from its floating block (`"props": { "width": 228 }`), like `toast-quest`.
- `install.sh`: the closing message now says "Three sample notifications should be showing", as not every example shows cards.

## v0.4.0

- Add `toast-focus`: only an agent that needs you and an error get a card, and those cards stay until they are clicked.
  Finished tasks, warnings and notices are counted in a chip under the cards (`✓ 2 done Codex, Claude +1 more`); a click clears it.
- `toast-focus` takes a card width from its floating block (`"props": { "width": 228 }`), like `toast-quest`.

## v0.3.0

- Add `toast-minimal`: each notification as one thin pill that says who and what (`Claude needs you`), with a dot in the color of its kind.
  Point at a pill to read the rest; pills leave after 5 s.
- `toast-minimal` takes `"props": { "width": 228 }` from its floating block too: there it is the widest a pill may be.

## v0.2.0

- Add `toast-quest`: notifications as 8-bit game cards (`BOSS APPEARED!`, `QUEST CLEAR!`, `GAME OVER`) with a hard shadow in the agent color.
  Every finished task adds 50 XP, and 500 XP make a level.
- `toast-quest` takes a card width from its floating block (`"props": { "width": 228 }`), for a narrow spot such as a sidebar.
- `install.sh`: installing another example puts it where the one you have is (same node, edge, align and props) instead of back in the top-right corner.

## v0.1.0

- Add `toast-agent`: notifications as cards in the top-right corner, framed in each agent's color and labeled Needs you, Done, Error, Warning or Notice.
- Supported agents: Claude, Codex, Gemini, Cursor, Copilot, OpenCode, Amp, Kiro, Grok, Kimi, Crush, Antigravity.
  Others use Herdr's own name and icon.
- `herdr-app do toast-agent.demo` shows three sample cards.
- Add `install.sh`: one command to copy a mod, wire it into your layout (with backups) and show the demo.
  `uninstall` takes it out of every layout and puts back the previous `"toast"` value.
