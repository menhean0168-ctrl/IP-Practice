# Week 12 Extra Practice: Answers

## 1. Why 202 Accepted and not 201 Created?

202 means "I got your job and will do it later." If the request waited for printing, the user would wait a long time and the request could time out.

## 2. Why load the list after the stream is open? Why compare versions?

If we load first, we could miss changes that happen before the stream opens. Comparing version stops an old copy from replacing a newer one.

## 3. Why are SSE enough here? When would you use WebSockets?

Only the server needs to push updates, so SSE is enough and simpler. I would use WebSockets for a live chat, where both sides send messages often.

## 4. Why exponential backoff?

A broken service needs time to recover. If 200 jobs retry at once, they overload it and fail again.

## 5. What happens to 3 waiting jobs when the API restarts?

The 3 waiting jobs are lost because they are only in memory. BullMQ saves jobs in Redis, so they can survive an API restart and be processed later.
