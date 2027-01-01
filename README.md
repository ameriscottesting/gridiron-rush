# Squad Surge

A squad shooter for Android with endless random levels and no ads. It is free and always will be.

Your soldiers stand at the bottom of the screen and enemies run at you. Drag to move, and the squad shoots on its own.

- **Gates** change your squad: `+8`, `×2`, faster shooting, stronger shots. Red gates cost you soldiers. Shooting a plus gate raises its number.
- **Crates** hold the next weapon. Break one before it reaches you. There are seven weapons, from a pistol to rockets.
- **A boss** ends every level. Don't let it reach you.
- **Coins** buy permanent upgrades between levels, and you earn some even when you lose.

## Install on your phone

1. On your Android phone, open the [latest release](../../releases/latest) and tap `squad-surge.apk`.
2. Open the downloaded file. Android asks once whether your browser may install apps. Allow it, then tap **Install**.

Installing a newer version over the old one keeps your progress. You need Android 8 or later.

## No ads, no tracking

The app asks Android for no permissions at all, including internet access, so it cannot load ads or send anything anywhere. A test checks that this stays true.

## Play on a computer

With [Node.js](https://nodejs.org) 22 or later, run `npm start`, open http://localhost:8123 and use the arrow keys or drag.

## Tests

```
npm test
```

There is nothing to install first. The tests cover:

- **Rules:** gates, weapons, enemies, crates, winning and losing.
- **Levels:** the same seed always gives the same level, and every level has a fair choice at each gate.
- **Balance:** a simple bot plays hundreds of random levels to check that early ones can be won without upgrades, very high ones can be won with them, and a career of 60 levels never gets stuck.
- **Saves:** damaged or impossible save data never breaks the game.
- **The real app:** on GitHub, every change is installed on an Android emulator, which starts a level and uses the back button.

`npm run balance` prints how often the bot wins at different levels and upgrades.

## How it is built

The game is plain JavaScript on a canvas, in [`app/src/main/assets/game`](app/src/main/assets/game), inside a small Android app. It uses no libraries.

| File | What it does |
| --- | --- |
| `config.js` | Weapons, enemies, upgrades and other tuning numbers |
| `levels.js` | Makes level N from a seed |
| `engine.js` | The rules, with no drawing |
| `render.js`, `audio.js` | Pictures and sounds, all made in code |
| `main.js` | Touch, menus and saving |

Every push to `main` runs the tests, builds the app and publishes it as a release.
