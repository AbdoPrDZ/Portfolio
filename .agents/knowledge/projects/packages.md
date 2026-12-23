# Real-time and storage packages

Open-source packages for Flutter, Laravel and Node.js. **These are the five repositories pinned on the GitHub profile.**

| Package | What it does | Language | Stars | Forks | Licence |
|---|---|---|---|---|---|
| [pusher_client_socket](https://github.com/AbdoPrDZ/pusher_client_socket) | Pusher client over WebSocket for every Flutter platform: public, private, encrypted and presence channels | Dart | 10 | 16 | Unlicense |
| [laravel_echo_null](https://github.com/AbdoPrDZ/laravel_echo_null) | Laravel Echo client for Flutter with Socket.IO and Pusher; improved version of `laravel_echo` | Dart | 5 | 8 | MIT |
| [storage_database](https://github.com/AbdoPrDZ/storage_database) | Local storage database for Flutter with replaceable sources | Dart | 4 | 0 | Unlicense |
| [pusher_client_fixed](https://github.com/AbdoPrDZ/pusher_client_fixed) | Fixed Pusher client for Flutter (Kotlin SDK error) | Kotlin | 4 | 12 | MIT |
| [fixed-laravel-echo-server](https://github.com/AbdoPrDZ/fixed-laravel-echo-server) | Laravel Echo server updated to current Socket.IO, with Redis; on npm as `@abdopr/fixed-laravel-echo-server` | TypeScript | 2 | 2 | MIT |

## Credit

From the licence file of each repository, read 2026-12-22:

| Package | Continues | Author |
|---|---|---|
| `laravel_echo_null` | `laravel_echo` | Kakajan SH |
| `pusher_client_fixed` | `pusher_client` | Romario Chinloy |
| `fixed-laravel-echo-server` | `laravel-echo-server` | Thiery Laverdure |

## More facts

- `pusher_client_socket` reconnects by itself and checks that the connection is still active. Source: README.
- Related: [`pusher_client_cpp`](https://github.com/AbdoPrDZ/pusher_client_cpp), a C++17 library built on Boost: connect,
  subscribe to channels, handle events, authenticate. 2023-07, BSL-1.0. Source: README.
- There are also two Laravel Echo example servers, which are not shown.

Publish: yes. `laravel_echo_null`, `pusher_client_fixed` and `fixed-laravel-echo-server` continue other people's
packages; say so. Source: READMEs and GitHub counts on 2026-12-22. Counts change, so show them with a date or not at all.

## Exhibition

A "message relay": press a button on one side of the room and follow the event through server, channel and client.
