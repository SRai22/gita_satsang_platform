# Privacy and security

## Private journal

The journal editor is the only app screen wired to the native journal store. Save and confirmed delete update an encrypted document on the device. The learning export and evidence packet read from the separate learning store. The journal has no connection to AI context, telemetry, sync, or automatic export. Individual entries can be deleted in the editor. User-controlled journal export is deferred.

| Risk | Control |
| --- | --- |
| Someone copies or alters the on-disk file | The native store uses AES-256-GCM. Android keeps the key in Android Keystore. iOS keeps its key in Keychain with device-only, unlocked accessibility. A missing key or failed authentication blocks access and replacement. [Android Keystore](https://developer.android.com/privacy-and-security/keystore) · [Apple Keychain accessibility](https://developer.apple.com/documentation/security/ksecattraccessiblewhenunlockedthisdeviceonly) |
| Journal files enter OS backups or phone transfer | Android puts the ciphertext in `getNoBackupFilesDir()`. iOS marks the journal's Application Support directory excluded from backup before writing. The device-held keys are separate from the document. [Android Auto Backup](https://developer.android.com/identity/data/autobackup) · [Apple backup exclusions](https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup) |
| An interrupted save or damaged document replaces earlier entries | The native store uses atomic file replacement. It authenticates an existing file before replacement. The editor waits for a successful write before updating the list or dismissing a draft. |
| Reflection text enters shared app flows | The editor owns its draft and loaded entries. The journal engine has no network, export, or evidence dependency. The learning export enumerates bookmarks and reading history, and the evidence packet takes permitted study activity. The regression tests check both paths. |

The journal relies on the device and app process being trusted. An unlocked app, a compromised device, an untrusted keyboard, or a screen capture can expose text while it is being viewed or entered. This preview uses device access controls without a separate journal PIN. Verify file placement, backup behavior, and access on physical Android and Apple devices before pilot release.

## Learning, media, and community

Learning context only contains permitted activity and preferences; local storage can be cleared. No diagnosis, personality or spiritual inference. No implicit cloud LLM. Use secure token storage for auth; no service role secrets in client. Enforce RLS on all tenant tables and test adversarial cross-tenant access, including media URLs and storage. Never log meeting URLs/passcodes. HTTPS validated provider URLs only; no arbitrary redirects fetched server-side. Local prototype stores manually entered links using SQLite key-value storage; production must protect private meeting credentials and exclude them from logs/backup. No meeting capture without informed authorization. Handle revocation, deletion and access audit with minimal retention. Review privacy disclosures and app store requirements before release.
