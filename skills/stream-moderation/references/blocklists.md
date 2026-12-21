# Stream Moderation - Blocklists & Config Operations

**Docs lead:** The blocklist page of your language has every call; read it by section:

```bash
getstream docs moderation/<lang> configuration/filters.md --section "<heading>" --lang <lang>   # Create a Blocklist, List Blocklists, ...
getstream docs search moderation/<lang> "<A> <B> <C>" --limit 6
```

## Blocklist Lifecycle

1. **Check before you create:** List the existing blocklists (`getstream api ListBlockLists`) **before** creating one; a second list with the same name fails. Sections: `"List Blocklists"`, `"Create a Blocklist"` (its `"Request Parameters"` hold the list type and the matching options), `"Update a Blocklist"`, `"Get a Blocklist"`, `"Delete a Blocklist"`.
2. **Spelling trap:** Method names and JSON response fields spell the word differently (one has a capital in the middle). Copy each from the page; do not rename a response field to match the method.
3. **A blocklist is inactive until a policy uses it:** Attach it to a moderation policy, with the action to take on a match (`--section "Attach a Blocklist to a Policy"`). A policy is scoped by its key and an optional team (`configuration/policies.md`, `configuration/multitenancy.md`).
4. **App-wide writes:** Creating a blocklist and changing a policy both change app-wide settings. Run `getstream status` and confirm the linked app before mutating production traffic (`stream` -> `cli-shared-rules.md`).

## Flags and Review Actions

- **Entity type of a flag:** A namespaced string per product (chat message, user, video call, feed activity), or your own custom type. Copy the value from `content-moderation/flag-mute-ban.md --section "Flag Content"`; never shorten it.
- **Moderator actions:** The action types and the payload each one takes are in `content-moderation/actions.md` (`--section "Supported Action Types"`, `--section "Request Parameters"`).
