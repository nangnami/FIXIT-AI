# FIXIT AI Dataset Review Studio

Standalone local application for independent human review
of synthetic duplicate detection datasets.

## Current status

Application scaffolding only.

- Worksheet reading: disabled.
- Worksheet writing: disabled.
- Human review: not started.
- Evaluation authorization: false.

## Requirements

Use the existing FIXIT AI Node.js and Express installation.
No additional dependencies are required for this scaffold.

## Start

From the repository root:

    node tools/dataset-reviewer/server.js

Open:

    http://127.0.0.1:3100

Press Ctrl+C in the server terminal to stop.

## Scope

The reviewer application is local-only.
It does not connect to Supabase or production AI services.

Reviewer isolation, strict CSV processing, answer validation,
stage locking, backups, and atomic saving must be implemented
and tested before real review begins.

Do not deploy this application publicly.