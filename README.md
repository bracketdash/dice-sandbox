# One Deck Dungeon Helper

Put in the boxes on a One Deck Dungeon card and the dice you rolled, and it shows where each die should go to lose the fewest hearts and the least time. One Deck Dungeon is a game that's sold in shops, and you need it to play. You can use your own dice or roll them here.

1. Go here: https://bracketdash.github.io/one-deck-dungeon/
2. Tap **Add a box** for each box on the card, and set its color, its number and what it costs if it's left open. Choose **Wide** if it takes several dice, and turn on the shield if it has one. Boxes on the dungeon card stay for the next encounter if you say so.
3. Under **Your dice**, pick a color and tap each number you rolled, or **Roll** to roll one here.
4. Each box shows the dice to put in it. Two dice joined by a line are traded for a black one. The line at the top says what you'd still lose.
5. When you use a skill, tap a die to change, reroll or remove it. **What would help** lists the single changes that would save you something; tap one to make it.
6. **Next encounter** clears the dice and the card's boxes. **Undo** takes back any change.

**Save first** says what matters more to you, hearts or time. The table is saved in your browser. The **example** link, there while the table is empty, shows one filled in.

For a peril, choose your option first, then put in its box and only the dice you roll for it.

## How it works

`dungeon.js` tries every set of boxes that could be covered, from the least lost to the most, and takes the first one the dice can do, with the fewest dice, so more are left to pay for skills. It follows these rules:

- A small box takes one die of its color showing its number or higher. A wide one takes any number of them, added up.
- A black die is any color.
- Any two dice can be traded for a black one with the lower of their numbers.
- Until every box with a shield is covered, nothing else can be.

It doesn't know your hero's skills, feats and potions, or what a foe does to your dice, so change the dice as those happen. It also doesn't say which skill to use, only what a changed or extra die would save. It takes up to 8 boxes and 16 dice.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the About window and the light / dark / system switch. Its utils plugin rolls the dice and saves the table with its Undo steps. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `dungeon.js` (where the dice go) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm test` (there's nothing to install). `tests/dungeon.test.js` checks each rule, that 1,500 small tables come out as well as trying every way to place and trade the dice, that every plan follows the rules, and old saves. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
