# Week 9 Answers

## 1. Why does Prisma's contains stop SQL injection, when the hand-written query did not? What does the database receive in each case?
With the hand-written query, the search text was glued into the SQL string, so the database received the attacker's quote and `OR '1'='1'` as part of the SQL code and ran it. With `contains`, Prisma sends the SQL with a placeholder (`ILIKE $1`) and the search text separately as a value. The database treats that value as plain text, never as SQL.

## 2. The API has a ValidationPipe with whitelist: true. Why did it not stop the role field, and what change made it stop it?
`whitelist` only removes fields that are not declared in the DTO, and `role` was declared in `RegisterDto`, so it counted as allowed. I deleted `role` from the DTO and from `register()`. Now `role` is an unknown field, and `forbidNonWhitelisted` rejects the request with 400.

## 3. Our API takes the token from the Authorization header, not from a cookie. Why does that protect us from CSRF? What would we need if we moved the token to a cookie?
Browsers attach cookies automatically to every request to our site, even one started by an evil page. They never add an `Authorization` header by themselves; our own JavaScript adds it from localStorage, and another site cannot read our localStorage. If the token moved to a cookie, we would need a `SameSite` cookie setting (Lax or Strict) and/or a CSRF token, plus `HttpOnly` and `Secure`.

## 4. The CORS test still gets a 200 from the evil origin. So what does CORS protect, and what does it not protect?
CORS tells the browser whether a page from another origin may read our response. The request still reaches the server and runs, which is why the test still gets 200 (the test is not a browser). CORS does not stop curl, Postman or a script from calling the API, so we still need authentication and authorisation.

## 5. Behind Nginx on the VPS every request comes from 127.0.0.1. What happens to the rate limit, and how do you fix it?
The limiter sees one IP for everyone, so all users share one bucket of 5 logins per minute, and one attacker can lock everybody out. The fix is to have Nginx send `X-Forwarded-For` and tell Express to trust the proxy (`trust proxy` set to 1), so `req.ip` is the real client IP.