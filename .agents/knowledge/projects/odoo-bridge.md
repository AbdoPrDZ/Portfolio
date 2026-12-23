# Odoo Bridge

A bridge API that gives mobile apps, web apps and AI agents secure, controlled access to Odoo.

| | |
|---|---|
| Field | Enterprise systems, integration |
| Repository | Private. Do not link |
| Publish | **limited** (owner, 2026-12-22): name and general description only |
| Source | CV-B, CV-C, CV-D, Draft |

## Problem

Mobile and web apps need Odoo data, but exposing Odoo directly gives too much access and ties every app to its internal
API.

## What it does

Sits between Odoo and its clients, and decides what each client may do. Technical notes are in `../private/project-details.md`.

## Exhibition

A concept model of the general idea only: apps on one side, Odoo on the other, a controlled crossing between them. No
internal design, screens or media.
