# Stream Chat - Unreal Engine Quick Reference

Beta C++ and Blueprint Unreal Engine plugin (`StreamChat` + preview UMG `StreamChatUi` widgets) for UE 5.7 and 5.8.

## Install & Setup

Engine support: **UE 5.7 and 5.8 only** (v2.0.0; v1.3.0 covers 4.27/5.0/5.1; 5.2-5.6 have no release). Distributed as source-only zips per engine version on GitHub Releases (`GetStream/stream-chat-unreal`):

```bash
gh release download v2.0.0 --repo GetStream/stream-chat-unreal --pattern "StreamChat-5.7.zip" --dir /tmp
unzip -q /tmp/StreamChat-5.7.zip -d /tmp/streamchat
mkdir -p Plugins && cp -R /tmp/streamchat/StreamChat Plugins/ # folder MUST stay named StreamChat
```

Add only these modules in `<Project>.Build.cs` (do not depend on internal `StreamChatApi`/`StreamChatDto` modules):

```csharp
PrivateDependencyModuleNames.AddRange(new[] { "StreamChat", "StreamChatUi", "UMG" });
```

**Mandatory packaging config** (without `n.VerifyPeer=True`, every packaged build fails TLS with `unable to get local issuer certificate`; without cook dirs, path-loaded `WBP_*` widgets vanish in packaged builds):

```ini
; Config/DefaultEngine.ini
[/Script/Engine.NetworkSettings]
n.VerifyPeer=True
[/Script/StreamChat.StreamChatClientComponent]
ApiKey=your_api_key

; Config/DefaultGame.ini
[/Script/UnrealEd.ProjectPackagingSettings]
+DirectoriesToAlwaysCook=(Path="/StreamChat/UI")
+DirectoriesToAlwaysCook=(Path="/StreamChat/Font")
```

## Client Init & Connect User

Attach `UStreamChatClientComponent` to a client-only actor such as `AHUD` (never a replicated actor). **`ApiKey` MUST be set before `Super::BeginPlay()`** (via constructor, `DefaultEngine.ini`, or above `Super::BeginPlay()`), and always call `DisconnectUser()` in `EndPlay`:

```cpp
// MyHud.cpp
#include "MyHud.h"
#include "Channel/ChatChannel.h"
#include "User/OwnUser.h"
#include "User/User.h"

AMyHud::AMyHud() { Client = CreateDefaultSubobject<UStreamChatClientComponent>(TEXT("Client")); }

void AMyHud::BeginPlay()
{
    Client->ApiKey = ApiKey; // MUST precede Super::BeginPlay() so REST client captures the key
    Super::BeginPlay();

    // Production: pass MakeUnique<FMyBackendTokenProvider>() (ITokenProvider) instead of static token
    Client->ConnectUser(FUser{UserId}, UserToken,
        [WeakThis = TWeakObjectPtr<AMyHud>(this)](const FOwnUser& OwnUser)
        {
            if (!WeakThis.IsValid()) return; // callbacks run on game thread; always check WeakThis
            const FFilter Filter = FFilter::In(TEXT("members"), {OwnUser.User->Id});
            WeakThis->Client->QueryChannels(Filter,
                {{EChannelSortField::LastMessageAt, ESortDirection::Descending}},
                EChannelFlags::State | EChannelFlags::Watch, {},
                [WeakThis](const TArray<UChatChannel*>&) { if (WeakThis.IsValid()) WeakThis->ShowChatUi(); });
        });
}

void AMyHud::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Client) Client->DisconnectUser(); // required so PIE/level exit closes the socket immediately
    Super::EndPlay(Reason);
}
```

## Drop-In UI

Preview UMG widgets live under `/StreamChat/UI/` (`WBP_TeamChat_Mobile`, `WBP_TeamChat`, `WBP_InGameChat`, `Channel/WBP_Channel`, `TeamChat/WBP_ChannelList`). Never instantiate C++ widget classes directly -- load the Blueprint `_C` class and call **`Setup()` BEFORE `AddToViewport()`**:

```cpp
#include "Team/TeamChatMobileWidget.h"

void AMyHud::ShowChatUi()
{
    const TCHAR* Path = TEXT("/StreamChat/UI/TeamChat/WBP_TeamChat_Mobile.WBP_TeamChat_Mobile_C");
    UClass* WidgetClass = LoadClass<UTeamChatMobileWidget>(nullptr, Path);
    if (!WidgetClass) return; // check DirectoriesToAlwaysCook if null in packaged builds

    UTeamChatMobileWidget* Widget = CreateWidget<UTeamChatMobileWidget>(GetOwningPlayerController(), WidgetClass);
    Widget->Setup(Client); // MUST run before AddToViewport(), else channel list stays empty forever
    Widget->AddToViewport();
}
```

Order is strict: `ConnectUser` -> (optional `WatchChannel`) -> `QueryChannels` -> `CreateWidget` -> `Setup(Client)` -> `AddToViewport()`. Customize via `UThemeDataAsset` (`Themes/LightTheme`, `DarkTheme`, `GamingTheme`).

## Channels, Messages & Events

```cpp
// Watch (get-or-create + subscribe) a channel
FChannelProperties Props = FChannelProperties::WithType(TEXT("messaging"));
Props.SetId(TEXT("general"));
Props.ExtraData.SetString(TEXT("name"), TEXT("General"));
Client->WatchChannel(Props, [WeakThis = TWeakObjectPtr<AMyHud>(this)](UChatChannel* Channel)
{
    if (!WeakThis.IsValid() || !Channel) return;

    // Upload image bytes first, then send message with attachment and ExtraData
    Channel->UploadImage(TEXT("shot.png"), ImageBytes, [Channel](const FAttachment& Att)
    {
        FMessage Msg{TEXT("Check this out")};
        Msg.Attachments.Add(Att);
        Msg.ExtraData.SetNumber(TEXT("priority"), 1);
        Channel->SendMessage(Msg);
    });

    // Typed event subscription (C++ only; all-events listener is not supported)
    Channel->On<FMessageDeletedEvent>([](const FMessageDeletedEvent& Event)
    {
        UE_LOG(LogTemp, Log, TEXT("Deleted: %s"), *Event.Message.Id);
    });
});
```

Threads: `Channel->SendReply(FMessage{TEXT("Reply")}, ParentMessage)` and `Channel->QueryReplies(ParentMessage, 20)`. In Blueprint-only projects, chain the latent nodes `Connect User` -> `Query Channels` -> `Setup` -> `Add to Viewport` (`QueryAdditional*`, `ITokenProvider`, and `On<T>` are C++ only).

## Common Pitfalls

- **Setting `ApiKey` after `Super::BeginPlay()`**: `ConnectUser` still succeeds over WebSocket, while every REST call 401s with `api_key=` empty in the URL.
- **Instantiating C++ widgets or calling `Setup()` after `AddToViewport()`**: both fail silently with an empty widget and no error; load the `WBP_*_C` Blueprint class and always call `Setup()` first, after `QueryChannels` populates the client.
- **Missing `n.VerifyPeer=True` or `DirectoriesToAlwaysCook`**: works in the editor, fails TLS or missing widget class in packaged builds.
- **Raw `this` in async callbacks**: callbacks land on the game thread but actors may already be destroyed; always capture `TWeakObjectPtr` and check `IsValid()`.
- **Missing `EChannelFlags::Watch` or `DisconnectUser()`**: omitting `Watch` drops all live messages; omitting `DisconnectUser()` in `EndPlay` leaks PIE connections.
- **Scope & AI**: Chat only (no Unreal Video or Feeds SDK), beta plugin (no offline persistence, polls, drafts, or mentions yet), and never embed API secrets or LLM keys in game clients (use Stream Agents via backend).

## Deeper Docs

```bash
d=$(getstream docs chat/unreal)         # Unreal C++/BP Chat SDK docs (check headers for C++ signatures)
```
