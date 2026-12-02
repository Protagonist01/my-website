# Beautiful MD evidence

The browser app is at the repository root. `workspace-addon/` contains the Apps Script integration and `extension/` contains the Chrome variant. The reviewed worktree includes local changes. The release checklist records a private Workspace installation and checks across Docs, Sheets, Slides and Gmail.

- Source and design evidence in `README.md`, `RELEASE_CHECKLIST.md`, `index.html`, `js/app.js`, `js/library.js`, `js/preflight.js`, `js/packages.js`, `js/export.js`, `js/word.js` and `workspace-addon/README.md`.
- Dependency and host evidence in `package.json`, `workspace-addon/appsscript.json` and `extension/src/manifest.json`.
- The user supplied a public web URL. The Workspace and Chrome variants remain development surfaces. The source review did not establish deployment parity.

## System architecture

```mermaid
flowchart LR
    Editor["Browser editor"] --> Render["Markdown parser and styled renderer"]
    Editor --> Library[(IndexedDB document library)]
    Render --> Export["Print, PDF, PNG and Word exports"]
    AddOn["Workspace sidebar via Apps Script"] --> Native["Docs, Sheets, Slides and Gmail actions"]
    AddOn --> Editor
```

## Document flow

```mermaid
flowchart LR
    Input["Paste, folder, ZIP or Docs HTML"] --> Parse["Parse and sanitize"]
    Parse --> Style["Render typography, charts and diagrams"]
    Style --> Check["Preflight links, assets and formatting"]
    Check --> Output["Save or export"]
```

## Browser storage

IndexedDB uses a shared document identifier across three stores. The links below are application-managed.

```mermaid
flowchart LR
    Docs["documents · title, contents, version history"] ---|document ID| Drafts["drafts · revision and edits"]
    Docs ---|document ID| Attachments["attachments · paths and image bytes"]
    Settings["localStorage · display and print preferences"]
```

## Media

The featured image and sample export reuse reviewed project assets. The gallery also includes a fresh Playwright screenshot and silent recording of the built-in charts example, captured from the already-running loopback app in a clean browser context.

The case study's demo video is the project's full narrated demo (1:38, with sound), re-encoded to H.264 at 1080p with English captions converted from its subtitle file. It replaces the silent charts clip on the case page and was reviewed before publishing. It shows the web app with the built-in sample, paper themes, charts and export options, the Google Workspace add-on writing to test documents, and the Chrome extension opening a Markdown selection. The extension appears only in the video; this sync has not reviewed its source.
