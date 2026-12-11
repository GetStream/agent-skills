# Stream Video - ESP32 Quick Reference

Embedded C SDK for ESP32-S3 (ESP-IDF v5.4+) that captures camera + mic and publishes WebRTC H.264/Opus into Stream Video calls.

## Install & Setup

Prerequisites: **ESP-IDF v5.4+** and an **ESP32-S3** board (tested on ESP32-S3 WROOM and XIAO ESP32-S3 Sense with OV2640/OV3660).

Add `stream-video` to your project's `idf_component.yml`:

```yaml
dependencies:
  stream-video:
    git: "https://github.com/GetStream/stream-video-esp32.git"
    path: "components/stream-video"
    version: "v0.1.0"
```

Add `stream-video` to `REQUIRES` in your main component's `CMakeLists.txt`. WebRTC (`esp_peer`), capture (`esp_capture`), H.264/Opus codecs, WebSocket, cJSON, and nanopb are pulled in automatically.

Build and configure target + hardware pin map:

```bash
idf.py set-target esp32s3
idf.py menuconfig   # Component config -> Stream Video SDK -> Camera board pin map (and WiFi under Example)
idf.py build flash monitor
```

## Client Init & Auth

The SDK does **not** fetch tokens. Initialize the SDK once after WiFi is connected with `stream_video_init()`, fetch `{ userId, apiKey, token }` from your backend into `stream_video_auth_data_t`, and tear down with `stream_video_deinit()`.

```c
#include "stream_video.h"
#include "stream_video_auth.h"

/* stream_video_auth_data_t fields:
 *   char user_id[128];
 *   char api_key[256];
 *   char token[512];   // server-minted JWT
 */
stream_video_error_t err = stream_video_init();
if (err != STREAM_VIDEO_ERR_OK) {
    ESP_LOGE("app", "Init failed: %s", stream_video_error_to_string(err));
    return;
}

stream_video_auth_data_t auth_data = {0};
// Populate auth_data from your backend (or app_request_auth_data() from the minimal example)
```

## Creating & Joining Calls

`stream_video_join_call()` handles coordinator connect, REST join, SFU WebSocket, and automatic media publishing in one call. Call types: `"default"`, `"livestream"`, etc.

```c
static void on_join_result(const stream_video_join_result_t *res, void *user_data) {
    if (res->success) {
        ESP_LOGI("app", "Joined call");
    } else {
        ESP_LOGE("app", "Join failed: %s", res->error_message);
    }
}

stream_video_join_call_params_t params = {
    .auth_data  = &auth_data,
    .call_type  = "default",
    .call_id    = "call123",   // or NULL with create = true to generate a new call
    .create     = true,
    .location   = NULL,        // auto edge selection
    .result_cb  = on_join_result,
    .user_data  = NULL,
    .mute_audio = false,
    .mute_video = false,
};

stream_video_client_handle_t client = NULL;
err = stream_video_join_call(&params, &client);

// Leave and clean up when done:
stream_video_leave_call(client);
stream_video_deinit();
```

## Call UI & Media Controls

The ESP32 SDK is headless (publisher-focused, no UI layer). Publishing starts automatically after the SFU join response -- there is no separate start/stop publish API.

- **Per-call mute at join**: set `.mute_audio = true` or `.mute_video = true` in `stream_video_join_call_params_t`.
- **Video/audio tuning via `idf.py menuconfig`** (`Component config -> Stream Video SDK` or `sdkconfig.defaults`):
  - Video: `STREAM_VIDEO_WIDTH` (default `640`), `STREAM_VIDEO_HEIGHT` (`480`), `STREAM_VIDEO_FPS` (`15`), `STREAM_VIDEO_BITRATE` (`800000` bps), camera pixel format (`YUV422` default for OV sensors).
  - Audio: `STREAM_AUDIO_ENABLE` (`y`), `STREAM_AUDIO_SAMPLE_RATE` (`16000` Hz), `STREAM_AUDIO_CHANNELS` (`2`), `STREAM_AUDIO_BITRATE` (`32000` bps), `STREAM_AUDIO_INPUT_GAIN` (`30` dB), `STREAM_AUDIO_AGC_ENABLE` (`y`).
- **Error codes**: `STREAM_VIDEO_ERR_OK`, `INVALID_ARG`, `NO_MEM`, `INVALID_STATE`, `NETWORK`, `TIMEOUT`, `FAIL` (stringify with `stream_video_error_to_string(err)`).

## Ringing / Livestream Basics

Ringing and backstage `goLive()` APIs are **not** exposed on the ESP32 C SDK (v0.1.0). To publish into a livestream or always-on device link, join an existing call (or create one on `"default"` / `"livestream"`) with `.call_type` and `.call_id`, and manage backstage/goLive from a companion app or server SDK.

## Common Pitfalls

- **Wrong camera pin map**: select your exact board under `Component config -> Stream Video SDK -> Camera board pin map` (ESP32-S3 WROOM vs XIAO ESP32-S3 Sense) or camera init fails at boot.
- **Default STUN-only ICE setting**: `STREAM_VIDEO_STUN_ONLY` defaults to `y` and `STREAM_VIDEO_STUN_OVERRIDE` defaults to Google STUN; for production behind strict NATs, clear `STREAM_VIDEO_STUN_OVERRIDE` to use SFU ICE servers and adjust `STREAM_VIDEO_STUN_ONLY` / `STREAM_VIDEO_ALLOW_TCP_TURN`.
- **Task stack overflows**: H.264 encoding and join tasks default to `STREAM_VIDEO_VENC_TASK_STACK=131072` and `STREAM_VIDEO_JOIN_TASK_STACK=12288`; increase in menuconfig if you hit stack overflow panics.
- **No built-in token fetch**: `params.auth_data` must be populated with valid `user_id`, `api_key`, and `token` before calling `stream_video_join_call()`.
- **Calling `stream_video_join_call` before `stream_video_init` or WiFi**: always bring up WiFi and call `stream_video_init()` first.

## Deeper Docs

```bash
d=$(getstream docs video/esp32)
cat "$d/INDEX.md"
```
