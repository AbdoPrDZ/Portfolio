# OTACenter

Self-hosted app distribution and over-the-air updates for React Native and Expo apps.

| | |
|---|---|
| Field | Mobile, distribution |
| Repository | https://github.com/AbdoPrDZ/OTACenter (public, GPL-3.0), latest release v1.7.1 on 2026-11-13 |
| Stack | Laravel 13, React 19, TypeScript, LDAP, Docker |
| Publish | yes |
| Source | README and releases, 2026-12-22; CV-C, CV-D |

## Problem

Teams that ship internal apps need a private store and a way to fix the app without a full store release.

## What it does

- Publishes apps and versions; users install from a public or private store, links or QR codes.
- Ships new JavaScript bundles over the air, optional or forced.
- Demo releases go to testers first, then get promoted to everyone.
- Access by LDAP or local accounts; domains decide who sees which app.
- Statistics per app, version, user and device.

## The family

| Part | Role | Licence |
|---|---|---|
| [react-ota-client](https://github.com/AbdoPrDZ/react-ota-client) | Android update engine in Kotlin for React Native: download, verify, swap, automatic rollback | MIT |
| [expo-ota-client](https://github.com/AbdoPrDZ/expo-ota-client) | Same for Expo, built on `expo-updates`, Android and iOS | MIT |
| [OTAStore](https://github.com/AbdoPrDZ/OTAStore) | React Native app store for the center | GPL-3.0 |

## Technical decisions worth explaining

1. A bundle that fails to start rolls back by itself, so a bad update cannot break an installed app.
2. Demo first, then promote: the same artifact goes from testers to everyone.

## Exhibition

- Centrepiece: a control room that sends an update to a wall of phones. One update is broken on purpose; the phones roll
  back.
- Media available: logos only. Screenshots needed.
