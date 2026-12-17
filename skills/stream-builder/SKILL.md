---
name: stream-builder
description: Deprecated compatibility shim for older CLI versions. Do not select unless explicitly named; use the stream skill and product skills instead.
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Builder (deprecated)

`stream-builder` is deprecated and kept temporarily only for older `getstream`
CLI versions (`<= v1.25.2`).

Follow the `stream` router skill and route to the matching product skill
(`stream-chat`, `stream-video`, `stream-feeds`, `stream-moderation`, or
`stream-agents`). Install missing product skills with
`getstream skills <name>` (or `getstream skills` for the full pack).
