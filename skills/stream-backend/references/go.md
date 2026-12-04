# Go

`github.com/GetStream/stream-chat-go` to `github.com/GetStream/getstream-go`.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to Go.

**Check the current major before you edit.** Both modules carry a version suffix in the import path, and they move independently. Read the generated SDK's own `go.mod`, or the module path on pkg.go.dev, rather than copying a major out of this file.

## Names

Operation names in `operations.md` are already in Go's convention. Use them as written.

## Client

```go
client, err := getstream.NewClient(apiKey, apiSecret)
```

The three groups in `operations.md` spell out like this:

| Group | In Go | Called as |
|---|---|---|
| Root | `*Client`, embedded in `*Stream` | `client.UpdateUsers(...)`, no accessor |
| Chat | `client.Chat()` returns `*ChatClient` | `client.Chat().QueryChannels(...)` |
| Moderation | `client.Moderation()` returns `*ModerationClient` | `client.Moderation().Ban(...)` |

`client.Video()` and `client.Feeds()` exist and are not migration targets.

The root group is easy to miss because there is no accessor to type: `*Stream` embeds `*Client`, so those operations look like they are on the client itself. Users, blocking, blocklists, devices, push providers, app settings, permissions, roles, uploads, imports and `GetTask` all live there.

Channel operations go through `client.Chat().Channel(channelType, channelID)`, which returns a `*Channels` object rather than a response. On that object the method names drop the `Channel` noun, so `TruncateChannel` is `ch.Truncate` and `DeleteChannel` is `ch.Delete`. `UpdateChannelPartial` and `UpdateMemberPartial` keep their full names. Every one of these also exists on `*ChatClient` with the full name and `(ctx, channelType, id, request)`, so both spellings compile and only one has the arity you want.

When a symbol is not where you expect, grep the SDK for `) MethodName(` before concluding it is missing.

`NewClientFromEnvVars` exists on both sides and reads different variables: `STREAM_KEY`, `STREAM_SECRET`, `STREAM_CHAT_URL` and `STREAM_CHAT_TIMEOUT` become `STREAM_API_KEY`, `STREAM_API_SECRET`, `STREAM_BASE_URL` and `STREAM_HTTP_TIMEOUT`. The code compiles unchanged and the constructor returns an error in an environment that sets only the legacy names. Every generated constructor also reads `STREAM_BASE_URL` and `STREAM_HTTP_TIMEOUT`.

The client settings are options on `NewClient`: `WithBaseUrl`, `WithTimeout`, `WithConnectTimeout`, `WithIdleTimeout`, `WithMaxConnsPerHost`, `WithHTTPClient`, `WithLogger`. Set each to the legacy value, per Client configuration in `operations.md`.

## Types

| Legacy | Generated |
|---|---|
| `*Client` | `*Stream` |
| `*Channel` | `*Channels` |

Rewriting the calls is not enough. A client held in a struct field, a function parameter or a variable declaration keeps its legacy type, and every migrated call on it fails to compile. This is the most common reason a Go migration looks finished and does not build.

Types such as the user, message, reaction and device types split into request and response variants. Pick per use, per the decision rule in [`operations.md`](operations.md).

## Requests

Operations take a typed request struct rather than positional arguments and option functions:

```go
resp, err := client.Chat().Channel("messaging", "general").Truncate(ctx, &getstream.TruncateChannelRequest{
    HardDelete: getstream.PtrTo(true),
})
```

Optional scalar fields are pointers. A helper for taking the address of a literal is the usual way to set them. Maps and slices are plain, `Set` and `Unset` on partial updates included.

**Whether the resource id is an argument or a request field is per operation.** `GetBlockList(ctx, name, request)` takes it positionally while `DeleteDevice(ctx, request)` carries it as `request.ID`, and both are root-group operations. There is no rule to apply, so read the signature rather than following the neighbouring call.

`CreateToken` keeps its name and changes its second argument: an absolute expiry timestamp becomes a duration option, `getstream.WithExpiration(time.Hour)`, and the helper sets `iat` itself. Compare the claims with the legacy token before using it.

`VerifyWebhook` on the client compares signatures with `bytes.Equal`. Use the package function `VerifyWebhookSignature`, which compares in constant time.

## Responses

Every operation returns `*StreamResponse[T]`. The payload sits under `Data`, alongside rate limit information:

```go
resp, err := client.QueryUsers(ctx, req)
users := resp.Data.Users
```

Any field read directly off a legacy response moves one level down. The channel object is the exception: `client.Chat().Channel(...)` returns the object itself, not a response wrapper.

## Verify

```bash
go build ./... && go vet ./...
```

A clean build is real evidence in Go: wrong types, wrong arity and wrong field names all fail here. Run the customer's tests afterwards, and say in the report that the build passed and what it does not prove, which is anything about runtime behavior.
