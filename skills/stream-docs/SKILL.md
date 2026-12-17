---
name: stream-docs
description: Deprecated compatibility shim for older CLI versions. Do not select unless explicitly named; use getstream docs via the stream skill instead.
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Docs (deprecated)

`stream-docs` is deprecated and kept temporarily only for older `getstream` CLI
versions (`<= v1.25.2`).

Use `getstream docs <id>` and `getstream docs search <id> "<query>" --limit 6`
directly (see the `stream` skill for all canonical doc IDs and CLI usage). Cite
every page you answer from with the URL in its "For the most recent version of
this documentation" line.

Only when the CLI cannot be installed, fall back to
`https://getstream.io/docs/llms.txt` (or `/agents/docs/<sdk>/llms.txt` for
Agents) and cite the URL of each page you used.
