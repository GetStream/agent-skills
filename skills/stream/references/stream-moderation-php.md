# Stream Moderation - PHP (Server) Quick Reference

Uses the official multi-product generated Packagist package `getstream/getstream-php` to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
composer require getstream/getstream-php
```

```php
use GetStream\ClientBuilder;
use GetStream\GeneratedModels as Models;
```

## Client Init

Build a `ModerationClient` via `ClientBuilder`. It inherits root `Client` methods (blocklists, tasks, `blockUsers`, and `verifyAndParseWebhook`), so one instance covers moderation and root ops.

```php
// Loads STREAM_API_KEY and STREAM_API_SECRET (+ .env in cwd unless ->skipEnvLoad() is called)
$client = ClientBuilder::fromEnv()->buildModerationClient();
// Or pass credentials explicitly:
$client = (new ClientBuilder())->apiKey($apiKey)->apiSecret($apiSecret)->buildModerationClient();
```

## Checking & Flagging Content

Request models take PHP 8 named arguments (never positional associative arrays); cast `?object` fields (`custom`, `filter`) with `(object)[...]`. Read response payloads via `->getData()`. `check` supports text, images (max 30), videos, and audio (max 10); media checks may finish async (`status === 'partial'` with `taskID`).

```php
// Synchronous / async AI & blocklist check
$checkResp = $client->check(new Models\CheckRequest(
    entityType: 'post',
    entityID: 'post-123',
    entityCreatorID: 'user-456',
    moderationPayload: new Models\ModerationPayload(
        texts: ['Suspicious post text'],
        images: ['https://example.com/photo.jpg'],
        videos: ['https://example.com/clip.mp4'],
    ),
    configKey: 'my_config',
));
$action = $checkResp->getData()->recommendedAction; // 'keep', 'flag', 'remove', 'shadow', 'bounce'

// Flag a chat message, user ('stream:user'), activity ('stream:feeds:v2:activity'), or call ('stream:v1:call')
$flagResp = $client->flag(new Models\FlagRequest(
    entityType: 'stream:chat:v1:message',
    entityID: $messageId,
    entityCreatorID: 'author-1',
    reason: 'spam',
    custom: (object)['user_comment' => 'Repeated links'],
    userID: $moderatorId, // required server-side
));
$itemId = $flagResp->getData()->itemID;
```

## Review Queue & Moderation Actions

Query flagged items via `queryReviewQueue` (sort on `created_at`; paginate with `next`) and apply moderator decisions via `submitAction`, or call direct `ban`/`unban` and `mute`/`unmute` (`timeout` is in minutes).

```php
// Query unreviewed queue items
$qResp = $client->queryReviewQueue(new Models\QueryReviewQueueRequest(
    filter: (object)['entity_type' => 'stream:chat:v1:message', 'reviewed' => false],
    sort: [new Models\SortParam(field: 'created_at', direction: -1)],
    limit: 20,
));
$items = $qResp->getData()->items;

// submitAction: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
$client->submitAction(new Models\SubmitActionRequest(
    actionType: 'mark_reviewed', itemID: $itemId, userID: $moderatorId,
    markReviewed: new Models\MarkReviewedRequestPayload(reason: 'Context checked'),
));
$client->submitAction(new Models\SubmitActionRequest(actionType: 'delete_message', itemID: $itemId, userID: $moderatorId));
$client->submitAction(new Models\SubmitActionRequest(
    actionType: 'restore', itemID: $itemId, userID: $moderatorId,
    restore: new Models\RestoreActionRequestPayload(reason: 'False positive', decisionReason: 'Restored'),
));
$client->submitAction(new Models\SubmitActionRequest(
    actionType: 'ban', itemID: $itemId, userID: $moderatorId,
    ban: new Models\BanActionRequestPayload(reason: 'Harassment', timeout: 1440, channelCid: 'messaging:general'),
));

// Direct ban / unban (omit channelCID for app-wide; shadow: true for shadow ban) & mute / unmute
$client->ban(new Models\BanRequest(targetUserID: 'u1', bannedByID: $moderatorId, reason: 'Spam', timeout: 1440, shadow: true));
$client->unban(new Models\UnbanRequest(targetUserID: 'u1', createdBy: $moderatorId));
$client->mute(new Models\MuteRequest(targetIds: ['u1'], userID: $moderatorId, timeout: 60));
$client->unmute(new Models\UnmuteRequest(targetIds: ['u1'], userID: $moderatorId));
```

## Policies, Blocklists & Webhooks

Create blocklists (`createBlockList`, `updateBlockList`, `listBlockLists`, `getBlockList`, `deleteBlockList`), attach them to policies via `upsertConfig` (`getConfig`, `deleteConfig`, `queryModerationConfigs`), and verify moderation webhooks from raw body bytes.

```php
// Create blocklist (word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
$client->createBlockList(new Models\CreateBlockListRequest(
    name: 'profanity_custom', words: ['badword1', 'badword2'], type: 'word',
));
$client->upsertConfig(new Models\UpsertConfigRequest(
    key: 'my_config',
    aiTextConfig: new Models\AITextConfig(rules: [
        ['label' => 'SPAM', 'action' => 'flag'],
        ['label' => 'HATRED', 'severity_rules' => [['severity' => 'low', 'action' => 'flag'], ['severity' => 'high', 'action' => 'remove']]],
    ]),
    blockListConfig: new Models\BlockListConfig(rules: [new Models\BlockListRule(name: 'profanity_custom', action: 'remove')]),
    aiImageConfig: new Models\AIImageConfig(rules: [new Models\AWSRekognitionRule(label: 'Non-Explicit Nudity', action: 'flag')]),
));

// Verify and parse webhook (raw body string + X-Signature header). Throws InvalidWebhookException.
// Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
$event = $client->verifyAndParseWebhook($rawBody, $signature);
// Stateless: \GetStream\Webhook::verifyAndParseWebhook($rawBody, $signature, $apiSecret);
```

## Common Pitfalls

- **Named args, `(object)` casts, and `->getData()`**: Never pass an associative array to a request model constructor; use PHP 8 named args, cast `?object` fields (`filter`, `custom`) with `(object)[...]`, and read `$resp->getData()->...` (not array brackets).
- **Inconsistent `CID` / `ID` casing**: `BanRequest` uses `channelCID` (`CID`), whereas `BanActionRequestPayload` uses `channelCid` (`Cid`); `MuteRequest` uses `targetIds` (`Ids`), whereas `BanRequest` uses `targetUserID` (`ID`).
- **Timeout units & `.env` auto-load**: `ban`/`mute` `timeout` are in **minutes** (Rule Builder `ban_options.duration` is seconds). `ClientBuilder` loads `.env` from cwd unless `->skipEnvLoad()` is called.
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `actionType: 'custom'` (set `CustomActionRequestPayload(id: '...')`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock`, NLP labels & raw webhook body**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`. Pass the raw body string to `verifyAndParseWebhook` (gzip is handled automatically).

## Deeper Docs

```bash
d=$(getstream docs moderation/php)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)        # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
