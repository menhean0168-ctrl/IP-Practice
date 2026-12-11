# Week 10 Answers

## 1. The unit tests pass with a fake PrismaService. Name two bugs they can never find, and the kind of test that finds them.
A wrong query (for example a wrong `where` or a misspelled column) and a missing
database rule (for example no unique constraint or a missing migration). The fake
database returns whatever the test tells it to, so it never runs real SQL.
An e2e test with a real database finds these bugs.

## 2. Why do the e2e tests use their own database, reset before every test, and run one file at a time?
A separate database keeps the tests from touching real data. Resetting before every
test gives each test the same starting state, so tests do not depend on each other.
Running one file at a time stops two files from changing the same rows together.

## 3. A double click sends two bookings at the same moment. Why does “find a booking first, then create one” not stop it, when the unique constraint does?
Two requests arrive at the same moment, both look for a booking, and both find none,
so both create one. The unique constraint is checked by the database itself in one
atomic step, so one insert wins and the other fails with P2002.

## 4. Coverage is 100% for a service. Does that mean the service has no bugs? Give an example.
No. Coverage only shows that every line ran, not that the test checked the result.
For example, a test can call `create` and assert nothing, or `lt` instead of `lte`
can still be covered by a test that never checks the exact condition.

## 5. In Part B you checked what the app sent to the API and what the user sees, not the component's variables. Why is that better?
These things are the real behavior, so the test still passes when I refactor the
component's code. Testing internal variables breaks on every rename even when
nothing changed for the user.