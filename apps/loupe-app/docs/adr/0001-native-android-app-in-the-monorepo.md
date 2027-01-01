# 1. Loupe app is a native Android app, installed as an APK

Date: 2027-01-01. Decided by the agent that wrote the v1 spec; the Owner can change it.

Loupe app is written in Kotlin with Jetpack Compose, in `apps/loupe-app`. It is a Gradle project, not an npm workspace, and it is not in any store: the Owner installs the APK. It needs what a web page cannot do: read the phone gallery with location data, write to an SMB share, and delete files.

## Considered options

- **A page served by Loupe**: it cannot reach the NAS or delete photos, and it stops when the PC is off.
- **A cross-platform framework**: there is one phone to support, and the hard parts (gallery, delete, SMB) are native anyway.
