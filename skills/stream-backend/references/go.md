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

Operations are grouped by product on the client:

| Accessor | Returns |
|---|---|
| `client.Chat()` | `*ChatClient` |
| `client.Moderation()` | `*ModerationClient` |
| `client.Video()`, `client.Feeds()` | Not migration targets |

A bare operation name in `operations.md` sits on the root client. Channel operations go through `client.Chat().Channel(channelType, channelID)`, which returns a `*Channels` object rather than a response.

`NewClientFromEnvVars` exists on both sides and reads different variables: `STREAM_KEY` and `STREAM_SECRET` become `STREAM_API_KEY` and `STREAM_API_SECRET`. The code compiles unchanged and the client comes up unconfigured.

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
resp, err := client.Chat().Channel("messaging", "general").Truncate(ctx, getstream.TruncateChannelRequest{
    HardDelete: getstream.PtrTo(true),
})
```

Optional fields are pointers. A helper for taking the address of a literal is the usual way to set them.

`CreateToken` keeps its name and changes its second argument: an absolute expiry timestamp becomes a duration option, `getstream.WithExpiration(time.Hour)`.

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
