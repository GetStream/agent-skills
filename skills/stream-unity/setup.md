# Stream Unity - setup flow router

Chat and Video install completely differently. Open **only** the product setup file you need:

- **Chat (`.unitypackage`, `IStreamChatClient`, `ITokenProvider`):** [`setup-chat.md`](setup-chat.md)
- **Video (UPM git URL, `IStreamVideoClient`, `JoinCallAsync`):** [`setup-video.md`](setup-video.md)

## Shared project probe (run once when integrating into an existing Unity project)

```bash
bash -c 'echo "=== UNITY VERSION ==="; cat ProjectSettings/ProjectVersion.txt 2>/dev/null || echo NOT_A_UNITY_PROJECT; \
echo "=== UPM MANIFEST ==="; cat Packages/manifest.json 2>/dev/null; \
echo "=== CHAT SDK ==="; find Assets -maxdepth 4 -type d -name "StreamChat" 2>/dev/null; \
echo "=== VIDEO SDK ==="; grep -n "io.getstream.video" Packages/manifest.json 2>/dev/null; \
echo "=== NEWTONSOFT / WEBRTC ==="; grep -nE "newtonsoft|com\.unity\.webrtc" Packages/manifest.json 2>/dev/null; find Assets -name "Newtonsoft.Json.dll" 2>/dev/null; \
echo "=== USER ASMDEFS ==="; find Assets -name "*.asmdef" -not -path "*StreamChat*" 2>/dev/null | head -10; \
echo "=== UI SYSTEM ==="; grep -rln "UnityEngine.UIElements\|UIDocument" Assets --include=*.cs 2>/dev/null | head -3'
```

- Missing `ProjectSettings/ProjectVersion.txt` when scaffolding a whole project -> tell the user to create it in Unity Hub first (if only specific scripts/`Packages/manifest.json` were requested, write those directly).
- Existing Newtonsoft + Chat -> remove one duplicate copy before importing.
- Existing `com.unity.webrtc` + Video -> resolve conflict with the SDK's `io.stream.unity.webrtc` fork first.
- Custom `.asmdef` -> add `StreamChat.Core` / `StreamVideo.Core` to `references`.
