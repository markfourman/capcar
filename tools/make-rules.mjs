// npm run rules: writes firestore.rules from the list of boards and the fastest times that are possible.
import { writeFileSync } from 'node:fs';
import { BOARDS } from '../src/boards.js';
import { LEVELS } from '../src/levels/index.js';
import { buildTrack } from '../src/track.js';
import { botRun } from '../src/bot.js';

for (const b of BOARDS) if (b.low === null) b.low = Math.round(botRun(buildTrack(LEVELS.find((l) => l.id === b.key))).time * 800);
const list = BOARDS.map((b) => `        '${b.id}': ${b.low}`).join(',\n');
writeFileSync(new URL('../firestore.rules', import.meta.url), `rules_version = '2';

// Made by "npm run rules". Paste this into the Firebase console: Firestore Database > Rules > Publish.
// Players may only write their own row, only in the right shape, and only to improve it.
service cloud.firestore {
  match /databases/{database}/documents {

    // the best score anyone could plausibly send: thousandths of a second, or minus centimetres for Endless
    function low() {
      return {
${list}
      };
    }

    function fits(board, d) {
      return d.keys().hasOnly(['name', 'v', 'car', 'at'])
        && d.keys().hasAll(['name', 'v', 'car', 'at'])
        && d.name is string && d.name.matches('^[A-Z0-9]{3,8}$')
        && d.v is int && d.v >= low()[board] && d.v < 3600000
        && d.car is string && d.car.matches('^[a-z]{2,10}$')
        && d.at == request.time;
    }

    match /boards/{board}/scores/{player} {
      allow get: if true;
      allow list: if request.query.limit <= 25;
      allow create: if request.auth != null && request.auth.uid == player
        && board in low() && fits(board, request.resource.data);
      allow update: if request.auth != null && request.auth.uid == player
        && board in low() && fits(board, request.resource.data)
        && request.resource.data.v <= resource.data.v;
      allow delete: if request.auth != null && request.auth.uid == player;
    }
  }
}
`);
console.log(`firestore.rules: ${BOARDS.length} boards`);
