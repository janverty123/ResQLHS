# ResQLHS

ResQLHS is an Android research prototype for school alerts and safety check-ins at Lagro High School. It includes an offline campus map and can queue a check-in until the student reconnects.

## Download

Open the [latest release](https://github.com/janverty123/ResQLHS/releases/latest) on your Android phone, sign in to GitHub with repository access, and download **ResQLHS-Android-Demo.apk** under **Assets**. Open the APK to install it.

The [latest APK link](https://github.com/janverty123/ResQLHS/releases/latest/download/ResQLHS-Android-Demo.apk) points to the most recently published build.

## Development

`app/` contains the Expo app for students and staff. `shared/` holds the campus geometry and safety content, and `tests/fixtures/` holds simulated event data.

```powershell
Set-Location app
npm ci
npm test
node src/map/check-map.js
```

Use an Android build with the bundled native location module to test GPS and Wi-Fi floor estimates.

## Publish an Android update

Build and verify the Android APK from the source commit you intend to release. Keep the same application ID and signing key for in-place updates, and increase the Android version code for a new release. Save the verified APK as `exports/ResQLHS-Android-Demo.apk`.

Push the source commit to `origin`. From the repository root, run the following command with the next version and its release notes.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\Publish-AndroidRelease.ps1 -Tag v1.0.1 -NotesFile .\release-notes.local.md
```

Each published version keeps its own release page. The latest APK link stays the same.
