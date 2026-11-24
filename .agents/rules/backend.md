---
description: Backend, API, database, and collaboration server rules for Deckforge
activation: model_decision
---

# Deckforge Backend Rules

## Stack & Services
- **Runtime**: Node 22, Fastify, TypeScript strict.
- **Data Layer**: PostgreSQL 16 with Drizzle ORM.
- **Cache & Queues**: Redis with BullMQ for background jobs (exports, imports, thumbnails, AI tasks).
- **Object Storage**: S3-compatible storage (MinIO for local dev).
- **Collaboration**: Hocuspocus CRDT server running Yjs sync, authentication hooks, compaction, and persistence.
- **Auth**: Better Auth with OAuth, passkeys, magic link, and PKCE desktop flow.

## Guidelines
- Strict schema validation using Zod for every REST route and IPC boundary.
- Row-level authorization on all database queries and deck access checks.
- Document mutations flow through the collaboration CRDT; REST API manages metadata, access permissions, versions, and assets.
- No secrets in code or git; use `.env.example` as a template.
