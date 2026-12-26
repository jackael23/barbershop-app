# Barbershop Booking App

React + Vite + TypeScript + Firebase (Firestore, Google login, Hosting). PWA, kaya puwedeng "Add to Home screen".

## Subukan agad (walang Firebase)

I-double-click ang `start-barbershop-try.bat`, o patakbuhin ang `npm install` at `npm run try`.

- Customer: http://localhost:3010
- Admin: http://localhost:3010/admin (isang click lang ang login dito)

Sa phone: isara muna ang window sa itaas, i-double-click ang `start-barbershop-phone.bat`, at buksan sa phone (parehong WiFi) ang link sa tabi ng "Network". May sample na laman na agad doon.

Sa browser mo lang naka-save ang data dito. Mauna sa admin: i-save ang "Oras at shop", tapos magdagdag ng gupit.

## Totoong setup sa Firebase

1. Firebase Console: gumawa ng project (Spark, libre).
2. Firestore Database: Create, production mode, `asia-southeast1`.
3. Authentication: i-enable ang Google.
4. Project settings > Your apps > Web app: kopyahin ang config sa `src/firebaseConfig.ts`.
5. `npx firebase-tools login`, tapos `npx firebase-tools use --add` at piliin ang project.
6. `npx firebase-tools deploy --only firestore:rules`
7. `npm run dev`, buksan ang `/admin`, at mag-login. Ipapakita nito ang ID mo.
8. Firestore: gumawa ng collection na `admins`, ID mo ang Document ID, kahit anong field (hal. `ok: true`).
9. I-refresh ang `/admin`. I-save ang oras at mga gupit, tapos subukang mag-book, maglipat, at mag-cancel.
10. Kapag maayos na: `npm run build`, tapos `npx firebase-tools deploy --only hosting`.

## Paano hindi nao-overbook

Bawat upuan sa bawat oras ay isang doc sa `seats`. Isang beses lang ito puwedeng gawin, at `firestore.rules` ang nagbabantay, hindi lang ang app.

| Collection | Laman | Sino ang nakakakita |
|---|---|---|
| `settings/shop`, `services`, `days` | oras, gupit, espesyal na araw | lahat |
| `seats` | petsa at oras lang ng may naka-book | lahat |
| `bookings` | pangalan, number, gupit | admin, o ang may code at number |
| `seatOwners` | aling booking ang may hawak ng upuan | walang nakakabasa |
| `admins` | mga admin | sariling account lang; sa Console lang nadadagdagan |

## Test

`npm test`. Lokal na interpreter ng rules ang gamit (`src/dev/rules.ts`), hindi ang opisyal na Firebase emulator. Kaya subukan ulit sa totoong Firebase pagka-deploy ng rules (hakbang 9).

## Mga alam na limitasyon

- Walang SMS. Calendar ang paalala.
- Wala pang limit sa dami ng booking ng isang tao.
- Kapag pinalitan ang haba ng slot habang may naka-book, puwedeng magkapatong ang oras.
