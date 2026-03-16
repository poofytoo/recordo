# Code signing and notarization (macOS)

To distribute Recordo so users don’t see “damaged” or “unidentified developer” warnings, you need to **code sign** the app and **notarize** it with Apple.

## Prerequisites

- **Apple Developer account** (paid; [developer.apple.com](https://developer.apple.com))
- **Developer ID Application certificate** for code signing
- **App-specific password** for notarization (not your Apple ID password)

---

## 1. Create a Developer ID Application certificate

1. Open **Keychain Access** (or use [Apple Developer → Certificates](https://developer.apple.com/account/resources/certificates/list)).
2. In the Apple Developer portal: **Certificates, Identifiers & Profiles → Certificates**.
3. Click **+** to add a certificate.
4. Under **Software**, choose **Developer ID Application** and continue.
5. Create a **Certificate Signing Request (CSR)** on your Mac:
   - Keychain Access → **Keychain Access → Certificate Assistant → Request a Certificate From a Certificate Authority**
   - Email: your Apple ID email; Common Name: e.g. “Your Name”; **Saved to disk**.
6. Upload the CSR in the Developer portal and download the **Developer ID Application** certificate.
7. Double‑click the `.cer` to add it to your **login** keychain.

Your signing identity will be something like: **Developer ID Application: Your Name (TEAM_ID)**.

---

## 2. Create an app-specific password (for notarization)

1. Go to [appleid.apple.com](https://appleid.apple.com) → **Sign-In and Security → App-Specific Passwords**.
2. Click **+** and name it (e.g. “Recordo notarization”).
3. Copy the generated password (you won’t see it again).

---

## 3. Set environment variables for the build

Use these when running `electron-builder` (e.g. in a script or your shell). **Do not commit secrets to git.**

**Option A – Sign with identity from Keychain (recommended)**

```bash
export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"
export APPLE_ID="your@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="TEAM_ID"
```

Replace:
- `Your Name (TEAM_ID)` with the exact name of your **Developer ID Application** cert in Keychain.
- `your@email.com` with your Apple ID.
- `xxxx-xxxx-xxxx-xxxx` with the app-specific password.
- `TEAM_ID` with your 10-character Team ID from [Apple Developer → Membership](https://developer.apple.com/account#MembershipDetailsCard).

**Option B – Sign with a .p12 file**

If you exported your certificate as a `.p12`:

```bash
export CSC_LINK="/path/to/DeveloperIDApplication.p12"
export CSC_KEY_PASSWORD="p12_password"
export APPLE_ID="your@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="TEAM_ID"
```

---

## 4. Build a signed and notarized app

From the project root, with the env vars set:

```bash
npm run build
export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"
export APPLE_ID="your@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="TEAM_ID"
npx electron-builder --mac
```

Or use a one-liner (still set the vars in your environment or a `.env` that you don’t commit):

```bash
CSC_NAME="Developer ID Application: Your Name (TEAM_ID)" \
APPLE_ID="your@email.com" \
APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx" \
APPLE_TEAM_ID="TEAM_ID" \
npm run dist:mac
```

Output is under **`release/`** (per `electron-builder.yml`), e.g.:

- `release/Recordo-1.0.0.dmg` (signed and notarized)

---

## 5. Verify

- **Code signing:**  
  `codesign -dv --verbose=4 release/mac-arm64/Recordo.app`  
  You should see your Developer ID and no errors.

- **Notarization:**  
  `spctl -a -vvv -t install release/mac-arm64/Recordo.app`  
  You should see `accepted` and `source=Notarized Developer ID`.

---

## Troubleshooting

| Issue | What to do |
|-------|------------|
| “No identity found” | Install the Developer ID Application cert in the **login** keychain and set `CSC_NAME` to its exact name. |
| Notarization “Invalid signing” | Ensure `hardenedRuntime: true` in `electron-builder.yml` and that you’re signing with a **Developer ID Application** cert. |
| Notarization timeout / auth | Double-check `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`. Use an app-specific password, not your Apple ID password. |
| “Damaged” on another Mac | Notarization can take a few minutes to propagate; wait and try again, or re-download the DMG. |

For more detail, see [electron-builder code signing](https://www.electron.build/code-signing) and [Apple notarization](https://developer.apple.com/documentation/security/notarizing_macos_software_before_distribution).
