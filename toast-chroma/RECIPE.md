# Chroma Toast

Every agent is a pixel creature that grows with the tasks it finishes.
Notifications show as game cards with the creature of the agent that sent them: a finished task is a cleared quest worth XP for that agent.
A creature has ten forms, three skills that play on the card as an animation, and two items to wear, which drop from the mobs it fights.
An agent that needs you is a boss: it reddens the longer it waits, retreats once the agent is answered, and is beaten by the agent's next finished task.
An error makes the creature fall until that agent's next finished task.
Under the cards a lane shows a small creature for every agent that is open, and over one at work the time it has worked.
The longer the work takes, the higher the tier of the quest's mob: another color, and more XP when the quest is cleared.

![Chroma Toast](preview.png)

The picture shows two cards of the `preview` command (creatures at their last form), the upper one in the middle of its fight, and the lane.

## What you see

- A column of up to 3 cards (and over them up to 3 cards of `preview`), 360 px wide, in a floating block at the top edge, aligned to the end (right).
  Newest on top.
  The lane sits under the cards; with no cards and no open agent the block is empty, and so hidden.
- Each card: theme `background`, a 2 px frame in the agent color, padding 10 by 8, `selection` on hover.
  Behind it, shifted 4 px down and right, a block in the agent color at 40% opacity: a hard pixel-game shadow.
  - Left: the agent's creature in its current form, facing right.
    One square of the drawing is 1 px; every form fits a box of 68 by 68 px and is 53 to 68 px on its long side (Claude's first form is 55 by 25, its last 68 by 47).
    On a boss card it shakes 1 px left and right (`.loop("left", { from: -1, to: 1, period: 360 })`) until the boss retreats, and a small boss stands over it (below).
    A card that is not from an agent has a 20 px glyph in the kind color there instead, in a 24 px column.
  - Heading, 13 px extra bold, in the kind color; on an agent's card after a 12 px glyph of the kind.
    A cleared quest that made a level says `LEVEL UP!`, one that reached a new form `EVOLVED!`, a golden one `GOLDEN QUEST!`, and one that beat a boss `BOSS DEFEATED!` (`EVOLVED!` comes first, then `GOLDEN QUEST!`, `BOSS DEFEATED!`, `LEVEL UP!`).
    A combo adds its count: `QUEST CLEAR! x2`.
    A boss card whose boss has retreated says `BOSS FLED!`, in `muted`.
  - Line two, 12 px: the agent name in the agent color, bold (at most 30% of the card width), then the notification body, truncated.
    The title comes first unless it is Herdr's own "X needs you" / "X finished" for a known agent.
  - Line three, 11 px, `muted`: on an agent's card the level and the name of the form, `LV 12 Wedge Horn`.
  - A bar of 10 segments, 5 px high, 2 px apart.
    Lit segments are in the kind color, the rest in `selection`.
    After the bar, in 10 px `muted`: `+50 XP` on a cleared quest (`+60 XP` in a x2 combo, `+150 XP` after 10 minutes of work), `click to open` on a boss card that has an action.
    On a `LEVEL UP!` or `EVOLVED!` card the bar blinks (`.loop("opacity", { from: 0.3, to: 1, period: 500 })`).
  - On a cleared quest of a creature that has a skill: a last line in the agent color, 11 px bold, `✦ Wedge Charge`.
    On the card that opened the skill it says `NEW SKILL · Wedge Charge`.
    On a card whose fight dropped an item the line names the item instead, in the item's color: `◆ LOOT · Ember Core`.
- Kinds:

  | Kind | Heading | Glyph | Color | Bar |
  |---|---|---|---|---|
  | needs you | `BOSS APPEARED!` | `☠` blinking | theme `blocked` | all lit |
  | done | `QUEST CLEAR!` | `★`/`☆` | theme `done` | XP inside the level (an agent's) |
  | error | `GAME OVER` | `✕` | `ansi1` | all lit |
  | warning | `DANGER AHEAD` | `▲`/`△` | `ansi3` | all lit |
  | notice | `NEW MESSAGE` | `✦`/`✧` | `accent` | all lit |

- XP: a cleared quest adds XP to the agent that sent it, by the tier of the time the agent worked on it.

  | Tier | Worked | XP | Mob color |
  |---|---|---|---|
  | 1 | under 2 minutes | 50 | its own |
  | 2 | 2 to 10 minutes | 100 | blue `#4DA6FF` |
  | 3 | 10 to 30 minutes | 150 | magenta `#E667E0` |
  | 4 | 30 minutes and on | 250 | orange `#FF7A2E` |

  - The time counts while the agent's status is `working`.
    Work that goes on after a question you answered is the same quest: its time is added, the wait is not.
  - A cleared quest whose notification names no terminal is worth 50 XP.
  - Combo: a quest cleared by the same agent within 2 minutes of its last one is a combo.
    Each step adds 10 XP, up to 50 (on a 50 XP quest x2 is 60 XP, x6 and on are 100 XP).
  - Golden: 1 cleared quest in 50 is golden and worth 3 times its XP.
- Forms and levels: a creature has 10 forms of 5 levels each, LV 1 to LV 50.
  500 XP make a level, so a form is 2,500 XP long; LV 50 starts at 24,500 XP and the count stops there.
- Skills: the 3rd, 5th and 7th form (LV 11, 21, 31) each open one of the creature's three skills.
  A skill is not a notification of its own.
  It plays once on the card of a cleared quest: 14 dots in the creature's color (2 px, every fourth 3 px and brighter) wait 120 ms at the creature and fly for 650 ms, each 20 ms after the one before, while the creature leans into it.
  Then they fly on to the mob of the fight (below) in 220 ms, each 10 ms after the one before, land a little apart and go out in 120 ms.
  The card that opened a skill plays that one; any other cleared quest plays one of the open skills at random.
  The first flight goes one of seven ways:

  | Way | The dots | The creature |
  |---|---|---|
  | `dash` | a trail left behind, in four bands | 8 px forward, 2 up |
  | `fan` | five lanes that spread forward | 1 px forward, 2 up |
  | `wave` | one wavy line forward | 1 px forward, 2 up |
  | `ward` | an arc in front | 1 px down |
  | `orbit` | a ring around it that turns | 1 px forward, 2 up |
  | `slam` | a ring that opens along the ground | 6 px up |
  | `eruption` | seven rays that rise from the feet | 4 px up |

- Fight: a cleared quest of an agent is a fight, played once on its card in the place of the text.
  A mob (slime, bat or mushroom, 2 px a square, picked at random when the work began) slides in from the right in 180 ms under an HP bar of 30 by 4 px, standing on the creature's ground line.
  At 760 ms it is hit: the bar empties in 300 ms and the mob blinks (a creature with no skill yet lunges 6 px at it).
  At 1,200 ms it is gone: four 4 px pieces in its color burst out and fade in 300 ms.
  At 2,300 ms the text is back (it fades in over 200 ms).
  On a card that plays a skill the mob is hit when the first dot lands, at 1,270 ms, and what follows is 510 ms later too (gone at 1,710 ms, text at 2,810 ms).
  - Tier: a mob of the 2nd, 3rd or 4th tier is drawn in that tier's color, shade and light (blue `#4DA6FF`, `#2A6CB8`, `#BFE1FF`; magenta `#E667E0`, `#9A3A99`, `#F8C8F5`; orange `#FF7A2E`, `#B84A12`, `#FFD3A8`), and so are its pieces.
    Its white, its black and a mushroom's stem keep their color.
    A golden mob is gold whatever its tier, and a boss keeps its own color.
  - Golden: the mob of a golden quest is drawn in gold (`#F2C94C`, shade `#B8860B`, light `#FFF3B0`; its white, its black, a mushroom's stem and a boss's eyes and horns keep their color), and so are its pieces.
  - Combo: a x2 quest fights 2 mobs of the same kind and x3 and on fight 3, 4 squares apart.
    They come in, are hit and burst together, and the skill's dots go to them in turn.
    Only as many as fit are drawn: on a card 200 px wide 2 or 3, by the width of the creature and of the mob.
  - New form: on a quest that reaches a new form the creature fights in the form it had.
    When the fight is done (1,900 ms; 2,300 ms when an item dropped; 510 ms later on a card that plays a skill) it blinks for 700 ms (`.loop("opacity", { from: 0.15, to: 1, period: 110 })`) under a small ring of 12 bright dots, then the new form shows and the dots fly out past its edge in 450 ms; the text is back 1,300 ms after the blinking began.
    On that card the creature's place is as wide as the wider of the two forms and as high as the higher.
  - Boss: on a boss card a boss (a horned skull, 20 by 16 squares) slides in where the text is, stands under a full HP bar, fades at 1,100 ms, and at 1,300 ms the text is back.
    After that a small boss (1 px a square) stays over the creature, and next to it, from the first minute on, the time the card has waited: `4m`, `3h`, `2d`, in 10 px bold in the theme `blocked`.
    Its color, shade and light turn toward the red of its eyes (`#FF4D5A`): 60% of the way after 10 minutes, and no further.
    The boss has retreated once `agents()` shows the card's terminal with a status other than `blocked` and the card is more than 3 s old.
    Then the small boss slides 20 px to the right and fades in 400 ms, the time goes, the creature stands still, and the heading, its glyph (which stops blinking) and the bar turn `muted`.
    The card stays until it is clicked; if the agent needs you again before that, the boss is back on it.
    A boss card with no terminal, or whose agent has closed, keeps its boss.
    The next cleared quest of that agent fights the boss in the place of a mob, alone whatever the combo, and its heading is `BOSS DEFEATED!` (unless the quest is golden or reaches a new form: those headings come first).
  - Fall: 300 ms after an agent's `GAME OVER` card is drawn its creature sinks 4 squares and dims to 45% opacity, in 400 ms, and stays so on that card.
    On the next cleared quest of that agent the creature starts fallen and gets up first; the skill and the fight start 500 ms later.
- Items: a creature has two items, and each must be found before it can be worn.
  1 fight in 20 the mob drops an item the agent has not found yet: it pops up where the mob stood (2 px a square), rises, then flies to the creature and fades.
  From LV 5 a found item can be worn.
  One is worn at a time, chosen in the gear (below), and it is drawn on the creature on the cards and in the party.
  An item changes nothing but the look.
- The creatures (the names of all 120 forms are in `creatures.js`):

  | Agent | Creature | First and last form | Skills (LV 11, 21, 31) | Items |
  |---|---|---|---|---|
  | Claude | `KILNBORN`, kiln salamander | Charcoal Hatchling, Furnace Crown | Wedge Charge (dash), Sail Vent (fan), Open Kiln (eruption) | Obsidian Pauldron, Ember Core |
  | Codex | `BASALT`, basalt gorilla | Blue Browstone, Three-Peak Crown | Basalt Pound (slam), Stone Brace (ward), Faultline (eruption) | Granite Bracer, Fault Core |
  | Gemini | `TWILIGHT`, twin-crested raptor | Twin Hatchling, Twilight Crowns | Twin Cut (dash), Crest Cross (fan), Double Dusk (orbit) | Plume Band, Twilight Pin |
  | Grok | `SILVERFANG`, silver-storm sabertooth | Ash Cub, Silverstorm King | Ivory Lunge (dash), Mane Shiver (fan), Silver Whiteout (orbit) | Graphite Collar, Frost Fang |
  | Kimi | `UNDERTOW`, deep-sea ribbon eel | Blue Fry, Bluestream Adult | Blue Coil (dash), Ribbon Current (wave), Abyss Spiral (orbit) | Deep Prism, Ribbon Clasp |
  | Cursor | `PALEWING`, alabaster blade owl | Folded Wings, Alabaster Crescent | Pinion Cut (dash), Alabaster Fan (fan), White Apex (eruption) | Ivory Feather, Slate Talon |
  | Copilot | `FERNBACK`, fern pangolin | Three-Leaf Scales, Fern Crown | Scale Ram (dash), Fern Curl (ward), Canopy Surge (eruption) | Fern Buckle, Moss Seed |
  | OpenCode | `SMELT`, amber forge beetle | Bronze Shell, Forge Glide | Spade Lift (slam), Amber Wing (fan), Forge Ascent (eruption) | Bronze Horn, Resin Beacon |
  | Amp | `REDHORN`, red-thunder bison | Red Tuft, Red-Thunder Lord | Red Horn (dash), Thunder Hoof (slam), Scarlet Fork (eruption) | Copper Hornband, Storm Shoe |
  | Kiro | `NIGHTHOOD`, amethyst cobra | First Violet Scales, Six-Spine Crown | Shadow Strike (dash), Double Hood (ward), Sixfold Eclipse (orbit) | Amethyst Pin, Shadow Loop |
  | Crush | `ROSEQUARTZ`, rose-quartz scorpion | Short Hook, Rose-Quartz Spire | Rose Pinch (dash), Thorn Drop (slam), Quartz Bloom (eruption) | Rose Clawcap, Thorn Charm |
  | Antigravity | `SOLARAY`, sun-sail manta | First Gold Line, Six Sun Sails | Sun Skim (dash), Sail Echo (wave), Zenith Descent (eruption) | Gold Keel, Sun Lens |

  goose, oh-my-pi and any agent that is not in the table use Grok's `SILVERFANG`, under their own name.
- The lane, under the cards: theme `background`, a 1 px `selection` border.
  One creature for every open agent, smaller than on a card and growing with its form (a first form is 14 px at the most on its long side, a last form 34 px), in the form of its XP.
  Agents that need you stand first, then working, done and idle; in each group the one that changed last comes first.
  As many as fit in the card width; the rest are left out.
  Over each, 3 px above it, in 10 px bold in the status color: `!` blinking (needs you), `★` (done), `.` `..` `...` (working), `z` `zZ` `zZz` (idle).
  From the first minute an agent has needed you its `!` takes turns with the time it has waited (`4m`): two blinks, then the time for 1.6 s.
  From the first minute an agent has worked on its quest that time (`12m`) stands in the place of its dots.
  A working creature bobs 1 px, one that needs you shakes 1 px, an idle one is at 55% opacity.
  Point at a creature for half a second for its label: the agent, its tab and what it does (`Claude · docs · done`).
  One at work or one that needs you also says for how long, from the first minute, and one at work the mob of its quest (`Claude · docs · working 12m · SLIME`).
- The menu, the party and the gear take the cards' place while open; the lane stays.
  Each is a box as wide as a card: theme `background`, a 2 px `accent` frame, the title in 13 px extra bold and a line of key hints in 10 px `muted`.
  - Menu (`CHROMA`): two rows, `P` party and `E` gear.
  - Party: up to 6 agents that have XP, most XP first.
    Each row: the creature, wearing its item, then the agent name, `KILNBORN · kiln salamander`, `LV 12 Wedge Horn` and the XP bar in the agent color.
  - Gear: one agent that has XP, with the same row.
    Under it its two items (a `1` or `2` key cap, the item drawn at 2 px a square, its name, then `WORN`, `NOT FOUND` until it has dropped, or `LV 5` before that level) and its three skills with the level that opens each.
    Rows that are not open yet are at 45% opacity.
- Agent colors: the same as in the other examples (the `AGENTS` table in `core.js`).
  An agent that is not in that table is framed in the theme `accent`; so is a non-agent notification, which shows `Herdr`.
- Monospace font: the first installed of JetBrains Mono, SF Mono, Menlo, Cascadia Mono, Consolas, DejaVu Sans Mono; else the app font.
- A narrow spot, such as a sidebar: the floating block can pass a card width and leave the lane out, `"content": { "mod": "toast-chroma", "props": { "width": 228, "lane": false } }` (default 360 and `true`; a width under 200 counts as 200).
  On a narrow card the body and the longest form names are cut with `…`.

## How it behaves

- Kind, in this order:
  1. The title is Herdr's own "X needs you" and X is an agent: a boss card.
     Herdr posts it with level `error`, so the title is read before the level.
  2. The title is Herdr's own "X finished" and X is an agent: a cleared quest (Herdr posts it with level `info`).
  3. Otherwise by level: `error`, `warning`, `success` (a cleared quest), anything else a notice card.
- `working`, `idle`: no card (Herdr posts none); the lane shows them.
- Which agent, in this order: the terminal the notification's action focuses (`agents()` by address: its reported `app` and program key), the icon file name, then the program named in Herdr's own "X needs you" / "X finished" title.
- XP is added when a cleared quest of an agent arrives, whether or not its card is still showing, and is kept per agent in `shared("toast-chroma.xp")`, so it survives restarts.
  A cleared quest that is not from an agent earns nothing.
  The demo's cleared quest counts too.
- Running combos are kept in `shared("toast-chroma.combo")`, the items each agent has found in `shared("toast-chroma.bag")` and the one it wears in `shared("toast-chroma.gear")`.
- A boss card marks its agent as having a boss to beat, and an agent's `GAME OVER` card marks it as fallen, in `shared("toast-chroma.pending")` (`{ "Claude": { "boss": true, "down": true } }`).
  The agent's next cleared quest takes both marks with it, onto its card; until then they stay, with no time limit.
  Neither changes the XP.
  Herdr posts no "finished" for a task you were watching, so the boss may be beaten on a later quest than the one you answered.
- The status of each open agent is kept by terminal address in `shared("toast-chroma.since")`, with when it last changed, the ms the agent had worked on its quest before that, and the mob of the quest (`{ "t1a": { "status": "working", "at": 1796869393856, "worked": 95000, "mob": 1 } }`).
  The copy that draws writes it, once a second at the most and only when a status changed or an agent closed (its entry is dropped).
  A status that turns to `working` starts a new quest, at 0 with a new mob, unless it was `blocked`: then the quest goes on.
  A status that turns from `idle` or `done` straight to `blocked` or `done` starts one too: its work was shorter than a second.
  A status that turns to `idle` with no `done` seen before it is taken as work that ended while you watched: no "finished" comes for such work, so its time is set to 0.
  While that copy does not run nothing is counted or seen: work that was `working` before such a gap and is `working` or `done` after it counts as one stretch, the gap included.
  The copy that receives a cleared quest takes the tier and the mob from its terminal's entry and sets the time back to 0, so the same work is not paid twice.
  With no entry (the block that draws is not in the layout) the quest is worth 50 XP and its mob is picked at random.
  The lane's times are counted from it; a card's waited time is counted from when the card arrived.
- The drop is rolled when the cleared quest arrives, like the XP, so an item is found even when its card is never drawn.
- A cleared quest's card keeps the XP total of the moment it arrived, so an older card still shows the form and the level it had then.
  Any other card shows the agent as it is now.
- A skill, a fight, a boss's entrance, a new form, a fall and a rise play the first time their card is drawn.
  A card that is more than 3 s old by then (Herdr restarted with a queue) plays nothing and shows how they end.
- A new card always shows.
  It replaces older cards about the same terminal, so each agent shows its latest news once.
  More than 3 cards: the oldest card that is not a boss card goes first; when all are boss cards, the oldest of those.
- Click a card: run its action (Herdr's own go to the agent) and remove the card.
  A card stays until then: nothing leaves on a timer, and a notification's own `timeout` is not used.
- Click a creature in the lane: go to that agent (`agent.focus` with its terminal).
- `herdr-app do toast-chroma.menu` shows the menu and takes the keyboard.
  P opens the party and E the gear; in the party E goes to the gear, in the gear P goes to the party.
  In the gear, left and right change the agent, and 1 and 2 put that item on or take it off (so does a click on its row); nothing happens before LV 5 or with an item that is not found.
  Any other key closes what is open and gives the keyboard back to the pane it came from; so does a click on the box, and a click elsewhere closes it within about a second.
  Chords with cmd, ctrl or alt are let through.
  Bind it to a key in the `global` section of `keys.json`: `"cmd-shift-j": "toast-chroma.menu"`.
  Then press cmd-shift-j, let go, and press P or E.
- `herdr-app do toast-chroma.party` and `toast-chroma.gear` open them directly; the same command again closes.
- `herdr-app do toast-chroma.demo` posts three sample cards: Claude boss, Codex quest clear, Gemini game over.
  They stay like any other; click them away.
  They leave marks like any other too: Claude has a boss to beat and Gemini is fallen until each clears a quest.
- `herdr-app do toast-chroma.preview` shows a card of a creature at its last form, wearing an item, for the next agent of the table each time, and the next of ten scenes: a cleared quest with a skill and the drop of the item, a golden quest, a x3 combo, a quest that reaches the last form, a boss card, a boss card that has waited 12 minutes and whose boss retreats after 4 s, a quest that beats the boss, a `GAME OVER` card, a quest on which the creature gets up, a quest whose mob has a higher tier (the next tier each round, with that tier's XP).
  It earns nothing, finds nothing, leaves no mark, is not put in the queue, and leaves after 10 s or on a click.
- `herdr-app do toast-chroma.pick` numbers the cards (1 to 9) and takes the keyboard:
  a digit opens that card as a click would, `pick` again or Enter opens the top one; any other key gives the keyboard back to the pane it came from.
  Bind it the same way: `"cmd-j": "toast-chroma.pick"`.

## Built from

- One mod, `mods/toast-chroma/`, 16 files:
  - `mod.json` = `{ "place": "none" }`.
  - `main.js`: draws the cards, the lane, the party and the gear, plays the skills and the fights, keeps the XP and the found items.
  - `core.js`: the agent table, agent and kind detection, the card queue, the picker.
    It is the same file in every herdr-agent-toast mod.
  - `creatures.js`: per agent the creature's name and kind, its sheet, ten forms, three skills, two items.
  - 12 sheets, one PNG per creature (`claude.png` ... `antigravity.png`), about 370 KB together.
- It is used in two places in the person's layout:
  - Root: `"toast": "toast-chroma"`.
    Herdr opens a copy for every notification with props `{title, body, level, icon, action, timeout, overlay}`.
    A copy with `overlay` and a string `title` adds a card to `shared("toast-chroma.queue")` (newest first, 3 kept, `until: 0` so it never expires), adds the XP for an agent's cleared quest by the tier of the time worked, picks the skill the card plays, takes the mob the agent fought, rolls the drop, sets or takes the agent's marks, and closes itself with `closeOverlay`.
  - A floating block on the node that holds the terminals: `{ "id": "toast-chroma", "content": { "mod": "toast-chroma" }, "edge": "top", "align": "end" }`.
    That copy draws, once a second drops expired `preview` cards and notes when an agent's status changed and what its quest is, and waits on `nextCommand()` for `demo`, `pick`, `menu`, `party`, `gear` and `preview`.
- A sheet is 2 pixels a square.
  Its first row holds the ten forms at card size, its second row at lane size, one empty square around each; `creatures.js` says where each sits (`box`, `small`, in squares).
- Drawing a form: a box of the form's size with `overflow_hidden`, and in it the whole sheet as an `image()`, `absolute`, moved left and up by the form's place.
  The image path is from Herdr's config folder: `mods/toast-chroma/claude.png`.
  One square is drawn `1 / zoom` wide, with the zoom from `settings()`.
- An item is drawn as blocks (`SHAPES` in `main.js`: plate, core, crest, ring) in the item's color, on the square `pins` names for that form.
- The skill's motion is Herdr's own: each dot has an `id` and is drawn at its start, then drawn again at the end of its way and once more on the mob, with `.transition("left", ...)`, `.transition("top", ...)` and `.transition("opacity", ...)`.
  Three timers (`cx.timer.after`) step a card through waiting, flying, striking and over.
- A mob is drawn as blocks from rows of letters (`MOBS` and `BOSS` in `main.js`), like an item.
  The fight moves the same way: six timers step it, and each mob, its HP bar, the pieces and the dropped item have an `id` and a `transition` on `left`, `top`, `width` or `opacity`.
  So do the boss's entrance, the new form, the fall and the rise: timers step them, and only `left`, `top` and `opacity` move.
  The small boss's retreat has no timer of its own: the once-a-second check draws again when its agent's status changed, and a `transition` on `left` and `opacity` moves it.
  The waited time in the lane is `.frames()` over the mark and the time, and the label is `.tooltip()` on the creature's column.
- The menu, the party and the gear share the picker's focus handle (`track_focus`, `on_key_down`).
- `herdr` functions: `props`, `closeOverlay`, `shared`, `setShared`, `agents`, `focused`, `run`, `theme`, `fonts`, `settings`, `notify`, `nextCommand`.
- No network, no `exec`, no files written; the only files read are the sheets.

## Watch out

- The drawings cannot be rebuilt from this text: copy all 16 files.
  `creatures.js` and the sheets belong together, so do not edit one without the other.
- The sheet path names the mod folder (`ART` in `main.js`); change it when the folder gets another name.
- Copying the folder alone changes nothing.
  Both layout entries are needed: without the root `toast`, Herdr's default toast shows; without the floating block, cards are queued but never drawn.
- Write `mod.json` (`place: none`) before the folder appears under `mods/`, or Herdr may dock it as a side panel first.
- Clone a shipped layout before editing it; edit the person's own layout otherwise.
- Do not sort by level first: Herdr's needs-you notification has level `error` and would show as a game-over card.
- `shared()` is saved to disk, so the cards are still there after Herdr restarts.
- Add the XP in the copy that receives the notification, not in the copy that draws, or it is counted on every redraw.
- The creatures face right, so a skill has the card to fly across; with the block on the left edge of the window they still face right.
- The menu takes the keyboard, like `pick`: while it shows, keys do not reach the terminal.
- A floating block is cut off at the edges of the node it floats on; in a narrow node pass a `width` that fits.
- Agent colors are fixed hex values; on a light theme the pale ones (Cursor, Antigravity, oh-my-pi) are faint.
- Tested with Herdr app 0.1.17 and 0.1.18 on macOS, on a 2x screen at zoom 1; the v1.5.0 scenes on a 1x screen at zoom 1.

## Done when

1. `herdr-app check ~/.config/herdr-app/mods/toast-chroma` passes.
2. `herdr-app status` shows no errors and lists `toast-chroma` under `floats`.
3. `herdr-app do toast-chroma.demo` shows three cards top right: Claude (orange frame, `BOSS APPEARED!`, `LV 1 Charcoal Hatchling`), Codex (blue frame, `QUEST CLEAR!`, `+50 XP`, `LV 1 Blue Browstone`), Gemini (purple frame, `GAME OVER`, `LV 1 Twin Hatchling`), each with its creature on the left.
   1 of the 10 parts of the Codex bar is lit (50 of the 500 XP of LV 1).
   1 time in 50 that card is golden: `GOLDEN QUEST!`, `+150 XP`, 3 parts lit.
4. Running the demo again within 2 minutes makes the Codex card say `QUEST CLEAR! x2` and `+60 XP`.
   The card that takes an agent to 500 XP says `LEVEL UP!`, shows `LV 2` and blinks its bar.
5. `herdr-app do toast-chroma.preview` shows a `LV 50` card whose creature wears an item: dots fly from it once and on to a mob that came in from the right, the mob bursts, an item pops out of it, and after about 3 s the text shows with a last line `◆ LOOT ·` and the item's name.
   Nine more times, each after the card before has left, show in turn: a golden mob and `GOLDEN QUEST!`; three mobs and `QUEST CLEAR! x3`; a creature that blinks into its last form after the fight, then `EVOLVED!` and `LV 46`; a horned skull that stands and fades, then `BOSS APPEARED!` and a small skull over the creature; a small reddish skull with `12m` next to it, which slides away after 4 s as the heading turns to `BOSS FLED!`; a fight with that skull and `BOSS DEFEATED!`; a `GAME OVER` card whose creature sinks and dims; a dimmed creature that gets up and fights; a blue mob and `+100 XP` (magenta and `+150 XP`, orange and `+250 XP` on the next rounds).
6. With an agent open, the lane under the cards shows its small creature, and a click on it goes to that agent.
   While the agent works dots run over the creature, and from the first minute the time worked stands in their place.
   Pointing at the creature shows its label.
7. With `"cmd-shift-j": "toast-chroma.menu"` in the `global` section of `keys.json`, cmd-shift-j shows the `CHROMA` box; P shows the party, E the gear, Escape closes it and the keyboard goes back to the terminal it was on.
