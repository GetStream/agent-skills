# Stream Chat - Go (Server) Quick Reference

Uses the official multi-product generated SDK `github.com/GetStream/getstream-go/v8` (replaces legacy `github.com/GetStream/stream-chat-go`, which used `*Client`, flat responses, and `STREAM_KEY`/`STREAM_SECRET`).

## Install & Imports

```bash
go get github.com/GetStream/getstream-go/v8
```

```go
import (
	"context"
	"errors"
	"time"
	"github.com/GetStream/getstream-go/v8"
)
```

## Client Init & Token Generation

Share one `*getstream.Stream` client per process. Root ops sit on `client`; product groups are `client.Chat()` and `client.Moderation()`.

```go
client, err := getstream.NewClient(apiKey, apiSecret)
// Or read STREAM_API_KEY + STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_HTTP_TIMEOUT):
client, err := getstream.NewClientFromEnvVars()

// User token with TTL duration (omitting WithExpiration creates a non-expiring token; iat is auto-set)
token, err := client.CreateToken("john", getstream.WithExpiration(24*time.Hour))
```

## Users

`UpdateUsers` upserts up to 100 users per call. User roles can only be assigned server-side.

```go
ctx := context.Background()
// Upsert users (custom attributes live under Custom)
_, err := client.UpdateUsers(ctx, &getstream.UpdateUsersRequest{
	Users: map[string]getstream.UserRequest{
		"john": {ID: "john", Name: getstream.PtrTo("John"), Role: getstream.PtrTo("admin"), Custom: map[string]any{"plan": "pro"}},
	},
})
// Partial update (set / unset specific fields or revoke tokens)
_, err = client.UpdateUsersPartial(ctx, &getstream.UpdateUsersPartialRequest{
	Users: []getstream.UpdateUserPartialRequest{
		{ID: "john", Set: map[string]any{"role": "admin", "meta.tier": 2}, Unset: []string{"old_field"}},
	},
})
// Soft delete (async, returns task ID) and restore
delResp, err := client.DeleteUsers(ctx, &getstream.DeleteUsersRequest{UserIds: []string{"john"}})
_, err = client.RestoreUsers(ctx, &getstream.RestoreUsersRequest{UserIds: []string{"john"}})
```

## Channels & Members

`client.Chat().Channel(type, id)` is a local handle (no network call). Pass `""` as ID with `Members` for a distinct channel hashed from its member list.

```go
ch := client.Chat().Channel("messaging", "general")
_, err := ch.GetOrCreate(ctx, &getstream.GetOrCreateChannelRequest{
	Data: &getstream.ChannelInput{
		CreatedByID: getstream.PtrTo("john"),
		Members:     []getstream.ChannelMemberRequest{{UserID: getstream.PtrTo("john")}, {UserID: getstream.PtrTo("jane")}},
		Custom:      map[string]any{"name": "General"},
	},
})

// Add / remove members and moderators (up to 100 per call)
_, err = ch.Update(ctx, &getstream.UpdateChannelRequest{
	AddMembers:  getstream.PtrTo([]getstream.ChannelMemberRequest{{UserID: getstream.PtrTo("thierry")}}),
	HideHistory: getstream.PtrTo(true),
})
_, err = ch.Update(ctx, &getstream.UpdateChannelRequest{
	RemoveMembers: getstream.PtrTo([]string{"tommaso"}), AddModerators: getstream.PtrTo([]string{"thierry"}),
})

// Query channels (FilterConditions sits directly on the request)
resp, err := client.Chat().QueryChannels(ctx, &getstream.QueryChannelsRequest{
	FilterConditions: getstream.PtrTo(map[string]any{"type": "messaging", "members": map[string]any{"$in": []string{"john"}}}),
	Sort:             getstream.PtrTo([]getstream.SortParamRequest{{Field: getstream.PtrTo("last_message_at"), Direction: getstream.PtrTo(-1)}}),
	Limit:            getstream.PtrTo(10),
})
channels := resp.Data.Channels
```

## Messages & Webhooks

Server-side `SendMessage` requires `UserID` inside `MessageRequest`. Webhook verification handles gzip automatically when given raw body bytes.

```go
// Send server message (set ForceModeration: getstream.PtrTo(true) to moderate)
sendResp, err := ch.SendMessage(ctx, &getstream.SendMessageRequest{
	Message: getstream.MessageRequest{
		Text: getstream.PtrTo("Hello, @jane!"), UserID: getstream.PtrTo("john"),
		MentionedUsers: []string{"jane"}, Custom: map[string]any{"priority": "high"},
	},
})
msgID := sendResp.Data.Message.ID

// Full update, partial update, and delete (soft / hard)
_, err = client.Chat().UpdateMessage(ctx, msgID, &getstream.UpdateMessageRequest{
	Message: getstream.MessageRequest{Text: getstream.PtrTo("Edited"), UserID: getstream.PtrTo("john")},
})
_, err = client.Chat().UpdateMessagePartial(ctx, msgID, &getstream.UpdateMessagePartialRequest{
	Set: getstream.PtrTo(map[string]any{"text": "Edited again"}), Unset: getstream.PtrTo([]string{"color"}), UserID: getstream.PtrTo("john"),
})
_, err = client.Chat().DeleteMessage(ctx, msgID, &getstream.DeleteMessageRequest{Hard: getstream.PtrTo(true)})

// Verify and parse webhook from raw body bytes + X-Signature header
// (also client.VerifyAndParseWebhook(r) for *http.Request; stateless: getstream.VerifyAndParseWebhookBytes(body, sig, secret))
event, err := client.VerifyAndParseWebhookBytes(rawBodyBytes, r.Header.Get("X-Signature"))
if errors.Is(err, getstream.ErrInvalidWebhook) {
	// err.Error() names the failure mode (e.g. "signature mismatch")
}
```

## Common Pitfalls

- **Response wrapper**: Every API call returns `*StreamResponse[T]`; read fields off `resp.Data` (e.g. `resp.Data.Users`), not directly on `resp`.
- **Env var rename**: `getstream-go` reads `STREAM_API_KEY` / `STREAM_API_SECRET` (plus `STREAM_BASE_URL`, `STREAM_HTTP_TIMEOUT`), not legacy `STREAM_KEY` / `STREAM_SECRET`.
- **Token TTL vs timestamp**: `CreateToken` takes a `time.Duration` via `getstream.WithExpiration(...)`, not a Unix timestamp; omitting it creates a non-expiring token.
- **Constant-time webhook verification**: Prefer `VerifyAndParseWebhookBytes` (gzip + constant-time HMAC) or `getstream.VerifyWebhookSignature`; `client.VerifyWebhook` uses `bytes.Equal`. Always pass raw unparsed bytes.
- **Async deletes & moderation**: `DeleteUsers` and `DeleteChannels` return a task ID (`client.GetTask(ctx, taskID)`). Server messages skip moderation unless `ForceModeration: getstream.PtrTo(true)`.

## Deeper Docs

```bash
d=$(getstream docs chat/go-golang)  # $d/backend.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md, $d/channel-members.md
p=$(getstream docs platform)        # $p/authentication.md, $p/users.md, $p/webhooks.md
```
