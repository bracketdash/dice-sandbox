# Dice Sandbox

A tray of six-sided dice in four colors that you can roll, nudge up or down, and take away. It was made for playing One Deck Dungeon without physical dice, but it works for any game played with six-sided dice.

1. Go here: https://bracketdash.github.io/dice-sandbox/
2. Tap the dashed + at the start of a row to roll a die of that color (yellow, blue, pink or black).
3. Use the small round buttons on a die: + raises it by one, − lowers it by one, and × takes it away. A 6 has no +, and a 1 has no −.
4. Undo takes back the last change (a roll, a nudge or a die taken away), and Clear empties the tray (Undo brings it back).

The tray is saved in your browser, Undo and all, so a reload keeps your dice.

## How it works

Each roll is `Playset.dice.roll()` from Playset's utils plugin, a fair 1 to 6. A new die is added to the end of its row, so a die that's still fading out after × isn't brought back. The save is just the faces in each row, so a die that's fading out is already gone from it; Undo keeps up to 200 earlier trays.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the About window and the light / dark / system switch. Its utils plugin rolls the dice and saves the tray with its Undo steps. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm test` (there's nothing to install). There's no game logic to test here (rolling is Playset's `dice.roll`, tested with Playset). `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
