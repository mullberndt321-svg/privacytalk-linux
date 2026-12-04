# PrivacyTalk Desktop (Linux und Windows)

Electron-Hülle, die **https://privacytalk.pages.dev** in einem eigenen Fenster öffnet.
Ergebnis: **`PrivacyTalk.AppImage`** (Linux) und **`PrivacyTalk.exe`** (Windows-Installer).

Die App enthält keine Kopie des Messengers. Was du auf der Website änderst, sehen Linux-Nutzer sofort,
ohne neuen Build. Ohne Internet zeigt die App eine Hinweis-Seite mit „Erneut versuchen“ (`app/offline.html`).

## Bauen

**Windows:** auf GitHub unter *Actions* → *Build Windows installer* → *Run workflow*. Die Datei `PrivacyTalk.exe` steht danach unter *Artifacts* (Windows lässt sich nicht auf Linux bauen).

**Linux:**

**Option A – auf einem Linux-Rechner** (Node.js 20+ und Internet nötig):

    ./build.sh

**Option B – ohne Linux, über GitHub:** Ordner (mit dem versteckten Ordner `.github`) in ein GitHub-Repo hochladen →
Reiter *Actions* → *Build Linux AppImage* → *Run workflow*. Die fertige Datei steht danach unter *Artifacts*.

## Testen ohne Bauen

    npm install
    npm start

## Veröffentlichen

`PrivacyTalk.AppImage` nach `/download/PrivacyTalk.AppImage` auf privacytalk.pages.dev legen.

## Wenn die App bei jemandem nicht startet

- **FUSE fehlt** (Ubuntu 22.04+): `sudo apt install libfuse2` oder
  `./PrivacyTalk.AppImage --appimage-extract-and-run`
- **Sandbox-Fehler** (z. B. Ubuntu 24.04): `./PrivacyTalk.AppImage --no-sandbox`

## Was die Hülle macht

- Mikrofon, Kamera, Bildschirmfreigabe, Benachrichtigungen und Zwischenablage sind nur für privacytalk.pages.dev erlaubt
- Links zu anderen Seiten öffnen im Standardbrowser
- nur eine Instanz gleichzeitig
- Daten (Login, Einstellungen) bleiben in `~/.config/PrivacyTalk`

## Wann neu bauen?

Nur wenn sich die Hülle ändert (`main.js`, Icon in `build/icon.png`, Version). Die Website selbst braucht keinen Build.
