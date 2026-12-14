# Featured games on Wezzet Host

Open-source games served at https://wezzet.com/host/<name> inside the Wezzet Host sandbox.
_worker.js serves these files only through /host/<name>/v.../ (direct /host-games/ URLs return 404).
Each folder keeps the original license file. Changes made for hosting: an inline script that keeps
localStorage/cookies in memory (sandboxed pages have no storage), analytics/ad tags removed,
racer: index.html is v4.final.html, only the mp3 track is kept, settings panel hidden and game scaled to the window; particle-clicker: jQuery ajax uses crossDomain, storage notices hidden; hextris: share/app-store buttons and remote ad loader removed; images get crossOrigin=anonymous so WebGL games work in the sandbox; we-become-what-we-behold: English snapshot ddf8e0d (later upstream commits switched art to Persian).
Cover images for /host are in assets/host-games/<name>.jpg.

| Page | Game | Source | License |
|---|---|---|---|
| dot-arena | Dot Arena, made for Wezzet as the multiplayer demo (uses /host/mp.js) | this repo | same as the site |
| 2048 | 2048 by Gabriele Cirulli | https://github.com/gabrielecirulli/2048 | MIT |
| hextris | Hextris by Logan Engstrom, Garrett Finucane, Noah Moroze, Michael Yang | https://github.com/Hextris/hextris | GPL-3.0 |
| t-rex-runner | T-Rex Runner from Chromium, extracted by wayou | https://github.com/wayou/t-rex-runner | BSD-3-Clause |
| racer | Javascript Racer by Jake Gordon | https://github.com/jakesgordon/javascript-racer | MIT |
| breakout | Javascript Breakout by Jake Gordon | https://github.com/jakesgordon/javascript-breakout | MIT |
| a-dark-room | A Dark Room by Doublespeak Games | https://github.com/doublespeakgames/adarkroom | MPL-2.0 |
| particle-clicker | Particle Clicker (CERN Webfest) | https://github.com/particle-clicker/particle-clicker | MIT |
| radius-raid | Radius Raid by Jack Rugile | https://github.com/jackrugile/radius-raid-js13k | MIT |
| tower-game | Tower Building Game by iamkun | https://github.com/iamkun/tower_game | MIT |
| trust | The Evolution of Trust by Nicky Case | https://github.com/ncase/trust | CC0 (public domain) |
| we-become-what-we-behold | We Become What We Behold by Nicky Case | https://github.com/ncase/wbwwb | CC0 (public domain) |

- **tilt-gp**: Tilt GP, original phone-steered racing game by Wezzet. Uses three.js r170 (MIT), vendored as three.module.min.js.
