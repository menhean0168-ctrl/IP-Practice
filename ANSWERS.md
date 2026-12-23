## Week12 Answers

1. Polling asks the server again and again, SSE lets the server push one way, and WebSockets allow both directions. Without socket.io I would pick SSE, because only the server needs to talk and browsers support it with automatic reconnect.

2. HTTP requests already have validation, authentication and clear error codes, so we don't need to rebuild them for the socket. Also, if the socket disconnects, changing data still works.

3. A forged token gets the messages sent to everyone, such as `seats`. It never gets `notification`, because it cannot join any `user:<id>` room.

4. Server 1 only sends to sockets connected to itself, so the organiser on server 2 gets nothing. The usual fix is the socket.io Redis adapter, which passes messages between servers.

5. The 11:00 reminders are lost, because the 12:00 run checks a different one-hour window. A job queue stores jobs, so a missed job can run after the restart and be retried if it fails.