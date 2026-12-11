# Stream Chat - Angular Quick Reference

Prebuilt Angular UI components and RxJS services (`stream-chat-angular` v8 Latest) built on `stream-chat` v10.

## Install & Setup

Supports Angular 17-22 and Node >= 22.18. Match `ngx-float-ui` to your Angular major (`@22`, `@21`, `@20`, `@19`, `@18`, `@17`; Angular 17 also pins `@ngx-translate/core@17`):

```bash
# Example for Angular 20 (adjust ngx-float-ui@<major> to match your Angular version)
npm install stream-chat-angular stream-chat @ngx-translate/core ngx-float-ui@20
```

Import the default stylesheet in `src/styles.scss` (or CSS equivalent `stream-chat-angular/src/assets/styles/css/index.css`):

```scss
@import "stream-chat-angular/src/assets/styles/scss/index.scss";
```

Provide `ngx-translate` at the application root (`app.config.ts`) and import `StreamChatModule` plus either `StreamAutocompleteTextareaModule` (mentions + slash commands) or `StreamTextareaModule` (smaller bundle):

```ts
// app.config.ts
import { ApplicationConfig } from "@angular/core";
import { provideTranslateService } from "@ngx-translate/core";

export const appConfig: ApplicationConfig = {
  providers: [provideTranslateService({ fallbackLang: "en" })],
};
```

## Client Init & Connect User

Inject `ChatClientService`, `ChannelService`, and `StreamI18nService`. Call `streamI18nService.setTranslation()` in the component constructor and `chatService.init(...)` once at app init:

```ts
import { Component, OnDestroy, OnInit } from "@angular/core";
import {
  ChannelService, ChatClientService, StreamAutocompleteTextareaModule,
  StreamChatModule, StreamI18nService, ThemeService,
} from "stream-chat-angular";
import type { SortParamRequest } from "stream-chat";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [StreamChatModule, StreamAutocompleteTextareaModule],
  templateUrl: "./app.component.html",
})
export class AppComponent implements OnInit, OnDestroy {
  constructor(
    private chatService: ChatClientService,
    private channelService: ChannelService,
    private streamI18nService: StreamI18nService,
    private themeService: ThemeService,
  ) {
    this.streamI18nService.setTranslation(); // Required before UI renders
    this.themeService.theme$.next("light");  // "light" | "dark"
  }

  async ngOnInit() {
    const tokenProvider = async () => (await (await fetch("/api/stream-token")).json()).token as string;
    await this.chatService.init("YOUR_API_KEY", { id: "user-1", name: "Jane Doe" }, tokenProvider);
    const sort: SortParamRequest[] = [{ field: "last_message_at", direction: -1 }];
    await this.channelService.init({ type: "messaging", members: { $in: ["user-1"] } }, sort);
  }

  async ngOnDestroy() {
    this.channelService.reset();
    await this.chatService.disconnectUser();
  }
}
```

## Drop-In UI

Compose the built-in Angular elements in `app.component.html` inside a flex `#root` container (`height: 100%`):

```html
<div id="root" style="display: flex; height: 100%;">
  <stream-channel-list style="width: 30%;"></stream-channel-list>
  <stream-channel style="width: 100%;">
    <stream-channel-header></stream-channel-header>
    <stream-message-list></stream-message-list>
    <stream-notification-list></stream-notification-list>
    <stream-message-input></stream-message-input>
    <stream-thread class="thread" name="thread">
      <stream-message-list mode="thread"></stream-message-list>
      <stream-message-input mode="thread"></stream-message-input>
    </stream-thread>
  </stream-channel>
</div>
```

Customize templates via `CustomTemplatesService` (`messageTemplate$`, `channelPreviewTemplate$`, etc.) and CSS variables under `.str-chat`.

## Channels, Messages & Events

```ts
// Watch a channel and set it active (must watch before setAsActiveChannel)
const channel = this.chatService.chatClient.channel("messaging", "general", {
  members: [{ user_id: "user-1" }], custom: { name: "General" },
});
await channel.watch();
this.channelService.setAsActiveChannel(channel);

// Send message via ChannelService (optimistic UI; attachments require custom: {})
await this.channelService.sendMessage(
  "Hello Angular!", [{ type: "image", image_url: "https://example.com/a.png", custom: {} }],
  [], undefined, undefined, { priority: "high" }, // mentionedUsers, parentId, quotedId, customData
);

// Subscribe to events: MUST reenter NgZone for UI updates (connectionState$ is already zone-safe)
this.chatService.events$.subscribe(({ event }) => {
  if (event.type === "notification.message_new") this.ngZone.run(() => { /* update state */ });
});
this.chatService.connectionState$.subscribe((state) => console.log(state)); // "online" | "offline"
```

Read reactive state from `ChannelService` Observables (`channels$`, `activeChannel$`, `activeChannelMessages$`, `activeThreadMessages$`).

## Common Pitfalls

- **Missing `NgZone.run()` on events**: the WebSocket runs outside Angular's zone for performance. Wrap callbacks from `chatService.events$`, `channel.on(...)`, or `stream-chat` state stores in `ngZone.run(() => ...)` or the view will not update.
- **Missing translation setup**: without `provideTranslateService()` at app root and `streamI18nService.setTranslation()` in the constructor, UI labels render raw `"streamChat..."` keys.
- **v8 / `stream-chat` v10 breaking shapes**: `sort` must be an array (`[{ field: "last_message_at", direction: -1 }]`), custom channel filters need the `"custom."` prefix, custom fields live under `.custom` (e.g. `channel.data?.custom?.name`), attachments require `custom: {}`, and message timestamps are `TimestampNS` (convert with `nsToDate()` before Angular's `date` pipe).
- **`setAsActiveChannel` on unwatched channel**: call `await channel.watch()` first; channels from `channelService.channels$` are already watched.
- **Logout cleanup**: call `channelService.reset()` alongside `await chatService.disconnectUser()` so stale channels/messages do not leak across sessions.
- **AI assistants / bots**: build AI chat features on Stream Agents (`@stream-io/stream-agents`), not by hacking Chat channels.

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/angular)    # Latest Angular UI SDK (v8); or chat-sdk/angular/v7
c=$(getstream docs chat/javascript)     # Underlying stream-chat v10 JS client API
```
