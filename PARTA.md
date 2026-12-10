# Week 9 Part A: Attacks

## 1. Search injection (A03)
- **Baseline:** `GET /events?search=zzzz` → 200, `[]` (no match, as expected)
- **Request 1b:** `GET /events?search=' OR '1'='1`
- **Came back:** 200 with all 6 events. The quote closed the SQL string and `OR '1'='1'` matched every row.
- **Request 1c:** `GET /events?search=x'); DROP TABLE "Event"; --`
- **Came back:** 500. The DROP reached PostgreSQL and failed only because other tables depend on Event
  (`Code 2BP01: cannot drop table "Event" because other objects depend on it`). It was not blocked by the app.
- **What the error shows about the server:**
  - It uses Prisma with PostgreSQL and `$queryRawUnsafe`
  - The full file path of my machine (`C:\year3\internet pro\week09\...`)
  - The folder layout, `node_modules`, NestJS router and `EventsController.findAll`
  - A full stack trace
- **Problem:** user input is concatenated into the SQL text (A03), and the exception filter returns `message` and `stack` to the client (A05).
- **After the fix:** 1b and 1c both return 200 with `[]`, and the Event table is untouched. Fixed in `events.service.ts`: `findAll` uses Prisma `contains` with `mode: 'insensitive'`, so the search text is sent as a bound parameter and never becomes part of the SQL. Test: "a search for ... is just text: 200 and no events" (3 cases) and "the tables are still there afterwards".

## 2. Register as organiser (A01, mass assignment)
- **Request 2a:** `POST /auth/register` with `"role":"ORGANISER"` in the body
- **Came back:** 201, user id 4 with `"role": "ORGANISER"`
- **Request 2b:** `POST /auth/login` as mallory@example.edu → 200, user role = ORGANISER
- **Request 2c:** `POST /events` with Mallory's token → 201, event id 7 created with `organiserId: 4`
  (Dara, a student, gets 403 on the same request)
- **Problem:** `RegisterDto` accepts a `role` field, so any client can choose its own role.
  `whitelist: true` didn't help because `role` is a declared field in the DTO.
- **After the fix:** the same request returns 400 and no user is created. Fixed in `register.dto.ts` (removed the `role` field) and `auth.service.ts` (removed `role: dto.role`). Now `role` is not in the DTO, so `forbidNonWhitelisted` rejects it, and every new user gets the database default STUDENT. Test: "mass assignment: register may not choose its own role (400)".

## 3. Read another user's booking (A01, IDOR)
- **Request 3b:** Dara (id 3) `POST /events/5/bookings {"seats":2}` → 201, booking id 1
- **Request 3d:** club@example.edu (id 2) `GET /bookings/1` → 200, returned Dara's booking
  (`userId: 3`, `seats: 2`, `eventId: 5`)
- **Problem:** `BookingsService.findOne` ignores the user (`_user`), so any logged-in user can read any booking by changing the id in the URL.
  It should return 403, as `remove` already does.
- **After the fix:** the club gets 403, no token gets 401, and Dara reading her own booking still gets 200. Fixed in `bookings.service.ts`: `findOne` now calls `findOwned`, which checks `booking.userId === user.id`. Test: "IDOR: a student cannot read another user's booking by changing the id".

## 4. Who am I (A02, data exposure)
- **Request:** `GET /auth/me` as Dara
- **Came back:** 200 with every column of the user row, including
  `"passwordHash": "$argon2id$v=19$m=65536,p=4,t=3$..."`
- **Problem:** `AuthService.me` returns the raw `User`. `login` and `register` use `toPublicUser`, but `me` doesn't, so the hash is exposed.
- **After the fix:** 200 with only `id`, `email`, `name`, `role` and `createdAt`; no `passwordHash`. Fixed in `auth.service.ts`: `me` returns `toPublicUser(user)`. Test: "no response contains a password hash".

## 5. Stored XSS in the description (A03)
- **Request:** organiser `PATCH /events/5` with description `Hello <img src=x onerror="alert(document.cookie)">` → 200
- **Came back:** opening `/events/5` in the browser runs the script (alert box shown, screenshot attached)
- **Problem:** `EventDetailPage.vue` renders the description with `v-html`, so any organiser's HTML runs in every visitor's browser. The alert shows an empty cookie, but the same script could read the login token from localStorage.
- **After the fix:** `/events/5` shows the description as plain text, including the literal `<img ...>` characters, and no alert appears. Fixed in `EventDetailPage.vue`: replaced `v-html` with `{{ event.description }}` and added `white-space: pre-line` so line breaks still show. Test: `xss.test.ts` "shows the description as text, never as HTML".

## 6. Headers
- **Request:** `POST /auth/login` as dara@example.edu (same headers as `GET /events`)
- **Came back:** 200 OK with these headers:
  - `X-Powered-By: Express` (tells an attacker the framework)
  - No `Content-Security-Policy`
  - No `X-Content-Type-Options`
  - No `X-Frame-Options`
  - No `Strict-Transport-Security`
- **Problem:** the server reveals its framework and sends no security headers (A05).
- **After the fix:** `X-Powered-By` is gone, and the response has `Content-Security-Policy` (with `default-src 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` and `Strict-Transport-Security`. Fixed in `setup.ts`: `app.use(helmet())`. Test: "sends security headers and hides the framework".

## 7. CORS (A05)
- **Request:** `GET /events` with `Origin: https://evil.example`
- **Came back:** `Access-Control-Allow-Origin: https://evil.example`, `Access-Control-Allow-Credentials: true`
- **Problem:** `origin: true` in `setup.ts` reflects any origin, so a page on any site can read our responses in a browser.
- **After the fix:** the response no longer has `Access-Control-Allow-Origin: https://evil.example`; a browser would block the page from reading it. Fixed in `setup.ts`: `enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true })`, so only our own front end is allowed. Test: "CORS: a page on another origin may not read our responses".

## 8. Passwords / brute force (A07)
- **Request:** 20 wrong logins for dara@example.edu in a row
- **Came back:** all 401, none blocked (no 429)
- **Problem:** no rate limit on login or register, so an attacker can try unlimited passwords.
- **After the fix:** the first 5 wrong logins return 401, then every further attempt returns 429, even with the right password, until the minute is over. Fixed in `app.module.ts` (`ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }])`) and `auth.controller.ts` (`@UseGuards(ThrottlerGuard)` on `login` and `register` only, so `/events` and `/auth/me` stay unlimited). Test: "the 6th login attempt in a minute gets 429 Too Many Requests".

## Also fixed (found by reading the code)
- **JWT secret (A02):** `jwt-options.ts` fell back to the secret `'secret'`, so anyone could forge a token. Now the app refuses to start without a `JWT_SECRET` of at least 32 characters. Test: `jwt-options.spec.ts` (3 tests).
- **Stack trace leak (A05):** the custom exception filter returned `message` and `stack` on every unexpected error. Deleted `all-exceptions.filter.ts` and removed it from `setup.ts`; Nest now answers with a plain 500. Test: "an unexpected error returns a plain 500, without the message or stack".