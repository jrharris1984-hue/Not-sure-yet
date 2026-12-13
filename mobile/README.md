# Ultra Studio Android companion

This build uses Capacitor and connects to the Ultra Studio web app over Tailscale. The default endpoint is `http://100.89.192.127:3013/create`.

Build from the repository root:

```powershell
scripts\build-android.ps1
```

The debug APK is written to `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.
The PC running Ultra Studio must be reachable through Tailscale, and its frontend port 3013 must be running.
