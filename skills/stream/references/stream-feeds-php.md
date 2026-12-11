# Stream Activity Feeds (v3) - PHP (Server) Quick Reference

Server-side PHP quick reference for Stream Activity Feeds v3 via the unified `getstream/getstream-php` SDK (`FeedsV3Client`, PHP 8.1+; replaces legacy v2 `get-stream/stream`).

## Install & Imports

```bash
composer require getstream/getstream-php
```

```php
<?php
use GetStream\ClientBuilder;
use GetStream\GeneratedModels as Models;
```

## Client Init & User Token Generation

```php
// Reads STREAM_API_KEY and STREAM_API_SECRET (auto-loads .env unless ->skipEnvLoad() is called)
$builder = ClientBuilder::fromEnv();
// Explicit credentials:
// $builder = (new ClientBuilder())->apiKey($apiKey)->apiSecret($apiSecret)->skipEnvLoad();

$client = $builder->build();             // Root client: users, tokens, tasks
$feeds = $builder->buildFeedsClient();   // FeedsV3Client

// Mint a user JWT for client-side SDKs (pass named expiration: because 2nd param is $claims)
$token = $client->createUserToken('john', expiration: 3600);
```

## Feeds & Activities

```php
// Create or fetch a feed (userID is required server-side; auto-creates user if missing)
$feed = $feeds->feed('user', 'john');
$firstPage = $feed->getOrCreateFeed(new Models\GetOrCreateFeedRequest(
    userID: 'john',
    limit: 10,
    data: new Models\FeedInput(name: "John's Feed", visibility: 'public'),
));
// Responses return StreamResponse; read camelCase properties off ->getData() (never [] brackets)
$activities = $firstPage->getData()->activities;
if ($firstPage->getData()->next !== null) {
    $secondPage = $feed->getOrCreateFeed(new Models\GetOrCreateFeedRequest(
        userID: 'john',
        limit: 10,
        next: $firstPage->getData()->next,
    ));
}

// Add an activity to one or more feeds (cast associative arrays to (object) for ?object fields)
$addResp = $feeds->addActivity(new Models\AddActivityRequest(
    type: 'post',
    feeds: ['user:john'],
    text: 'Hello world',
    userID: 'john',
    custom: (object)['color' => 'blue'],
));
$activityId = $addResp->getData()->activity->id;

// Search activities globally (for exploration, not regular feed reads)
$queryResp = $feeds->queryActivities(new Models\QueryActivitiesRequest(
    limit: 10,
    filter: (object)['activity_type' => 'post'],
    sort: [['field' => 'created_at', 'direction' => -1]],
));

// Full replace (updateActivity), partial patch (updateActivityPartial), and delete
$feeds->updateActivity($activityId, new Models\UpdateActivityRequest(
    text: 'Replaced text',
    userID: 'john',
));
$feeds->updateActivityPartial($activityId, new Models\UpdateActivityPartialRequest(
    userID: 'john',
    set: (object)['text' => 'Edited text'],
    unset: ['custom.color'],
));
$feeds->deleteActivity($activityId, false); // 2nd arg: hardDelete
```

## Follows, Reactions & Comments

```php
// Follow and unfollow feeds (source follows target); use getOrCreateFollows for idempotent batch
$feeds->follow(new Models\FollowRequest(source: 'timeline:john', target: 'user:tom'));
$feeds->getOrCreateFollows(new Models\FollowBatchRequest(
    follows: [new Models\FollowRequest(source: 'timeline:john', target: 'user:tom')],
));
$feeds->unfollow('timeline:john', 'user:tom');

// Query follow relationships with cursor pagination
$followsResp = $feeds->queryFollows(new Models\QueryFollowsRequest(
    filter: (object)['source_feed' => 'timeline:john'],
    limit: 20,
));
$follows = $followsResp->getData()->follows;

// Reactions use AddReactionRequest for activities (AddCommentReactionRequest for comments)
$feeds->addActivityReaction($activityId, new Models\AddReactionRequest(
    type: 'like',
    userID: 'john',
    enforceUnique: true,
    custom: (object)['emoji' => 'heart'],
));
$feeds->deleteActivityReaction($activityId, 'like', userID: 'john');

// Comments are first-class entities in v3 (pass parentID to reply to an existing comment)
$commentResp = $feeds->addComment(new Models\AddCommentRequest(
    comment: 'Great post!',
    objectID: $activityId,
    objectType: 'activity',
    userID: 'john',
));
$commentsResp = $feeds->getComments($activityId, 'activity', depth: 3, sort: 'best', limit: 10);
$comments = $commentsResp->getData()->comments;
```

## Common Pitfalls

- **Unified v3 SDK & split clients**: Use `getstream/getstream-php`, not legacy v2 `get-stream/stream`. Build both `$builder->build()` (tokens, users, tasks) and `$builder->buildFeedsClient()` from `ClientBuilder`.
- **Object casts & camelCase response access**: `?object` request fields (`custom`, `filter`, `set`) require `(object)[...]` casts in PHP 8.1+. Response payloads are objects accessed via `$resp->getData()->activities` (camelCase properties like `->ownReactions`, never array brackets `[]`).
- **`createUserToken` argument order & model names**: The 2nd positional param of `createUserToken` is `$claims`, so always pass `expiration: 3600` by name. Activity reactions take `AddReactionRequest` (comments take `AddCommentReactionRequest`); batch follows take `FollowBatchRequest`.
- **Server-side `userID` & non-user feeds**: Server-side reads/writes require `userID`. Non-user feed IDs (e.g. `stock:apple`) fail on `addActivity` unless created via `getOrCreateFeed` first or `createSystemFeeds: true` is set.
- **Full replace vs partial update & `.env` loading**: `updateActivity` replaces all mutable fields (use `updateActivityPartial` to patch). `ClientBuilder::fromEnv()` auto-loads `.env` files unless `->skipEnvLoad()` is called.
- **Feed groups & cursor pagination**: Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`createFeedGroup`, max 100) take up to 30s to propagate. Paginate with `next` / `prev` cursors (not v2 `id_lt`).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/php)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)            # $p/authentication.md, $p/users.md, $p/webhooks.md
```
