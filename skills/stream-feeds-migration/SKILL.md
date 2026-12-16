---
name: stream-feeds-migration
description: "Generate the v2 -> v3 sync mapping for a Stream Activity Feeds app by sampling its live v2 activities and reactions and, when the app's v2 integration code is available, reading its write paths, and, from that code, plan how the app's code moves from v2 to v3. Use when setting up a Feeds v2 to v3 migration, when asked to build, review, or debug a v3 sync mapping, when someone asks 'what mapping do we need for our app?', when asked how to port an app's v2 Feeds code to v3, or when a migrated activity lands in v3 with missing text, missing attachments, comments that are not comments, or bookmarks that went missing. Triggers on v3sync, v2 to v3, feeds migration, activity feeds migration, sync mapping, extra_context, reaction kinds, comments and bookmarks mapping, porting plan. The same mapping drives both the live syncer and the bulk exporter."
license: See LICENSE in repository root
compatibility: "Requires the v2 app's API key and secret as environment variables, plus Python 3 (standard library only). The sampler is written from fetch-sample.md into the working directory, run, then deleted. Read-only against the v2 app; writes one sample file to the working directory. No project or SDK required; when the app's repository is available, its v2 integration code is read to write a porting plan. The skill never modifies the app's code."
metadata:
  author: GetStream
allowed-tools: >-
  Read, Glob, Grep,
  Bash(python3 *),
  Bash(ls *),
  Bash(git log *),
  Bash(getstream *)
---

# Stream Feeds - v2 to v3 sync mapping

For CLI commands, docs lookups (`getstream docs search activity-feeds/<sdk> "<query>"`), or routing to another Stream skill, use the stream skill.

Produce the `mapping` object for an app's v2 -> v3 sync configuration by looking
at what the app's v2 data actually contains, rather than at what anyone believes
it contains.

One mapping serves both migration paths - the live syncer and the bulk exporter
read the same configuration. Getting it right once fixes both; getting it wrong
breaks both in the same way.

---

## Workflow

**Load only the module needed for your current step** (do not bulk-read all runbook files up front):

| Current task | Read only |
|---|---|
| Sampling live v2 activities/reactions from Stream | [`fetch-sample.md`](fetch-sample.md) |
| Auditing a multi-file v2 repo's write paths | [`code-inventory.md`](code-inventory.md) |
| Producing or reviewing a `v3-sync-mapping.json` from a sample | [`mapping-keys.md`](mapping-keys.md) (plus [`analysis-checklist.md`](analysis-checklist.md) for live-sample caveats) |
| Writing a staged v2 -> v3 read/write code porting plan | [`porting-plan.md`](porting-plan.md) + `getstream docs activity-feeds/<sdk>` |

### 1. Get credentials into the environment

Use `getstream env` to write the **v2 app's** credentials to an env file. Read
`getstream env -h` for app selection and output options. Use `--target web` so
the file contains both `STREAM_API_KEY` and `STREAM_API_SECRET`, which the
sampler expects.

Load that file when running the sampler below. Do not print its contents or put
credential values in chat or tool commands.

### 2. Pick the target

**Default to production** - `https://api.stream-io-api.com`. Use it unless the
user names a different environment (EU, dedicated, staging), in which case pass
`--base-url <that URL>`.

Do not raise alternative environments on your own; production is the assumed
target and the user will say so if they mean otherwise.

### 3. Fetch the sample

The plugin does not ship the sampler. Read [`fetch-sample.md`](fetch-sample.md),
next to this file. If `fetch_sample.py` is not already in the working directory,
write that script there, exactly as given. Run it, then delete it. Do not commit
it, and do not write it into the skill directory.

```bash
set -a
. "<env-file>"
set +a
python3 fetch_sample.py --out v3sync-sample.json
```

`<env-file>` is the absolute path to the file written by `getstream env`. Run
the block in one shell invocation, from the directory where you wrote
`fetch_sample.py`, so Python inherits the credentials.

The key and secret are read from `STREAM_API_KEY` and `STREAM_API_SECRET`. The
script takes **no `--secret` flag** by design - a secret passed as an argument
would land in the process list and the shell history, which is exactly what the
environment variable avoids. (`--api-key` exists, since the key is not
sensitive.) The sample is written to the working directory, which is where you
want it.

Standard library only - no pip install. It calls two read-only server endpoints (`/api/v1.0/migration/sample/activities` across newest/7d/30d/180d/1y/2y windows, and `/api/v1.0/migration/sample/reactions` for 5 per kind) returning raw `extra_context` and reaction `data`.

- `401`/`403`: wrong secret or user token instead of server token. `404`: endpoints not enabled yet ([Stream support](https://getstream.io/contact/)). Empty `activities` alongside reactions points to an unreadable activity store.
- **Check representativeness first:** inspect `reaction_reference_count`, `reaction_references`, and `slices` (`scanned` vs `posts`, `extended`). Crowded or empty older slices mean older posts may be under-represented - call that out and ask whether post schemas ever changed. Ignore `foreign_id: reaction:<id>` / `extra_context.reaction` target-feed copies.
- **Cover every feed group:** check `feed_groups` (or ask the user) and sample low-traffic or separate-writer groups with `--feed <group>:<id>` (repeatable; writes to `feed_samples`). See [`fetch-sample.md`](fetch-sample.md) for flags and error handling.

### 4. Read the integration code (when you have it)

The sample shows what is stored; the app's v2 integration code shows every way
it gets written - including the paths the sample is weakest on: low-traffic
feed groups, rarely used reaction kinds, child reactions, how users are
created, and whether `foreign_id` is unique. If the user's repository is in the
working directory (or they point you at it), read it. If not, ask once whether
it is available; the skill works without it.

Follow [`code-inventory.md`](code-inventory.md):

1. Search the repository for the v2 write methods in
   [`code-inventory.md`](code-inventory.md) and read every hit. Never quote a
   secret from the code.
2. Read the call sites and build the **inventory**: one row per write path,
   with its feed group(s), to-targets, fields, `foreign_id` construction,
   reaction kinds and data shape, child reactions, and user fields.
3. Check history for fields that changed (`git log -S'<field>'`): older
   activities still carry the old format.
4. Cross-check the inventory against the sample. Agreement confirms a key;
   code-only evidence is a rare or new path (map it, say so, and read a feed of
   it with `--feed`); sample-only evidence is another writer or an older
   version (ask). The sample stays the source of truth - the code is rarely
   the only writer.

### 5. Analyze

Read `v3sync-sample.json` and work through the checklist below. Read
[`mapping-keys.md`](mapping-keys.md) for the full key catalogue, defaults, exact
resolution rules, and worked examples of the common shapes - **do not guess key
names or defaults from memory.**

The single most common mistake is over-configuring. Every key has a default that
is right for a conventional v2 app. Only emit a key when the sample shows the
app deviates from that default. An empty mapping is a valid answer.

### 6. Emit the mapping

Produce **only** the `mapping` object, ready to paste into the app's existing
sync configuration. Do not emit the surrounding configuration (`enabled`,
`base_url`, `api_key`, `secret`, `sample_rates`, `feed_groups_synced`); those
are deployment concerns, they are not derived from the sample, and restating
them with placeholder credentials invites someone deploying a config with a
`<v3 app key>` still in it.

Explain each key you set by pointing at the evidence: rows in the sample, and,
when you read the code, the call sites (`file:line`). Say which keys rest on
code alone.

Flag explicitly anything you could not determine from the sample - see **Limits
of the sample** below. Silence there reads as "verified", which it is not.

### 7. Plan the code port (when you read the code)

If you read the integration code in step 4, also write a **porting plan**,
following [`porting-plan.md`](porting-plan.md): one row
per write and read path with its v2 call, its v3 call, the switch-over step it
belongs to (reads move first, every write moves together last), and the
behaviour that changes. Take the v3 calls from the **V2 to V3 Code Migration**
guide (through `getstream docs`), not from memory.

The plan is a document: do not edit the app's code. Offer to port it; if the
user asks, follow **Porting the code** in that reference (v3 read paths behind a
read flag, every write path behind one write flag, never writing to both
versions).

---

## Analysis checklist & sample limits

Follow [`analysis-checklist.md`](analysis-checklist.md) to evaluate every key across `activities[].extra_context`, `reactions` (`kinds`, `comments`, `bookmarks`, `comment_field`, `parent_id_field`, `reaction_comment_id_field`), `users`, and sample caveats (`slices`, `reaction_reference_count`, bounded windows).

---

## Output format

Emit the `mapping` JSON containing ONLY sample-justified non-default keys (`{}` is valid when defaults already fit), list omitted general-purpose keys and why (never mention legacy layout flags), suggest `"debug": true` for initial validation, and cross-check every emitted key against [`mapping-keys.md`](mapping-keys.md).

---

## Hand-off

- **v3 Feeds SDK questions:** `getstream docs activity-feeds/<sdk>`
- **Porting v2 code:** [`porting-plan.md`](porting-plan.md) (edit code only when asked)
- **Building v3 apps:** platform skill (`stream-react`, `stream-swift`, `stream-android`, `stream-react-native`, `stream-flutter`)
- **Support:** [getstream.io/contact](https://getstream.io/contact/)
