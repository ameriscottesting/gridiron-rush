# Gridiron Rush

An American football squad game for Android with endless random levels and no ads. It is free and always will be.

![A split field by day, a night game and a snow game](docs/screenshots.png)

Pick your team, or stay with New England. You start with one player at the bottom of the field while the other team runs at you. Drag to move, and your squad throws footballs on its own.

- **Gates** change your squad: `+8`, `×2`, faster throws, stronger throws. Red gates cost you players. Hitting a plus gate raises its number.
- **Split fields:** a row of `+1` cards on one half, a packed crowd on the other. Collect cards to grow, or fight before the crowd arrives. Hitting a card raises its number. The last one brings the boss.
- **Crates** hold the next football: old leather, pro, green, blue, purple, red and finally gold. Break one before it reaches you. From level 12 on, every level has enough crates to reach gold.
- **Opponents** change every level, and you meet all 31 other teams before one comes back. A giant lineman ends every level. Don't let him reach you.
- **Coins** buy permanent upgrades. If you lose, you keep your level, still earn some coins, and the opponents come back slightly weaker.
- **Every team has its own career.** A team you pick for the first time starts from scratch: level 1, no coins and no upgrades. Each team's progress is remembered.
- **Your own helmet picture:** tap **Add helmet picture** in the menu and choose a picture from your phone. Your team wears it on their helmets, and it is painted on the field. A plain background is removed for you. The picture is saved only inside the app on your phone.

## Install on your phone

1. On your Android phone, open the [latest release](../../releases/latest) and tap `gridiron-rush.apk`.
2. Open the downloaded file. Android asks once whether your browser may install apps. Allow it, then tap **Install**.

Installing a newer version over the old one keeps your progress. Uninstalling the app deletes it, because nothing is backed up anywhere else. You need Android 8 or later.

## No ads, no tracking

The app asks Android for no permissions at all, including internet access, so it cannot load ads or send anything anywhere. A test checks that this stays true.

## Play on a computer

With [Node.js](https://nodejs.org) 22 or later, run `npm start`, open http://localhost:8123 and use the arrow keys or drag.

## Tests

```
npm test
```

There is nothing to install first. The tests cover:

- **Rules:** gates, split fields, footballs, opponents, crates, winning and losing.
- **Levels:** the same seed always gives the same level, and every pair of gates has a good choice.
- **Teams:** you never play yourself, and the two jerseys on the field never look alike.
- **Balance:** a bot plays hundreds of random levels. One player can win the first two levels without upgrades, later ones need them, and very high ones can be won. A clumsier bot plays careers of 40 levels, and has to lose now and then without ever getting stuck.
- **Pictures:** each team keeps its own, plain backgrounds are removed, and anything that is not a picture is ignored.
- **Drawing:** whole levels are played and drawn to the very end, in every kind of weather.
- **Saves:** losing keeps your level, every team keeps its own level, coins and upgrades, and damaged save data never breaks the game.
- **The real app:** on GitHub, every change is installed on an Android emulator, which picks a team, adds a helmet picture, starts a level and uses the back button.

`npm run balance` prints how often the bot wins at different levels and upgrades.

## How it is built

The game is plain JavaScript on a canvas, in [`app/src/main/assets/game`](app/src/main/assets/game), inside a small Android app. It uses no libraries.

| File | What it does |
| --- | --- |
| `config.js` | Footballs, opponents, upgrades and other tuning numbers |
| `teams.js` | Team colours and who you play next |
| `levels.js` | Makes level N from a seed |
| `engine.js` | The rules, with no drawing |
| `players.js` | Puts team colours and numbers on the players |
| `pictures.js` | Your own helmet pictures |
| `render.js`, `audio.js` | The field and the sounds, all made in code |
| `main.js` | Touch and menus |

The player images come from a 3D model in [`scripts/render-players.js`](scripts/render-players.js). Running it takes a few minutes and is only needed after changing the model.

Every push to `main` runs the tests, builds the app and publishes it as a release.

Each team's helmet and uniform colours follow its current home uniform, or its white one when two teams would look alike. Dallas wears navy at home here. Teams are cities and colours only, with no logos. This game is not connected to or endorsed by any league or club.
