# Publishing Capcar

GitHub Pages first, then the leaderboard, then Google Play. Each part works without the ones after it.

## 1. GitHub Pages

1. On GitHub, make a **public** repository called `capcar`.
2. Upload everything in this folder, including the `.github` folder. It holds the Android build.
3. **Settings → Pages → Deploy from a branch**, branch `main`, folder **`/docs`**.
4. After a minute or two the game is at `https://markfourman.github.io/capcar/`.

## 2. Leaderboard (Firebase, free plan)

In the [Firebase console](https://console.firebase.google.com/project/capcar-59e5a), project **capcar-59e5a**.

1. Build → Authentication → Sign-in method → **Anonymous** → Enable.
2. Build → Firestore Database → Create database → location `northamerica-northeast2` (Toronto) → **production mode**.
3. Firestore Database → Rules. Replace everything with the contents of `firestore.rules`, then **Publish**. **If you published the rules from an earlier version, do this again.** The Hardcore tracks and the cars changed.
4. Project settings (the gear) → General → Your apps → **Web** → register it as "Capcar" and copy the `apiKey`.
5. On GitHub, open `docs/firebase-config.js`, tap the pencil, paste the key between the quotes, and commit.

The key only says which project to use, so it is safe in public code. The rules protect the data. Do this step **before** building for Google Play, because the app carries a copy of that file.

To remove a bad tag: Firestore Database → Data → `boards` → the track → `scores` → delete the row.

## 3. Google Play

### Try it on your own phone

GitHub → **Actions → Android build → Run workflow**. When it finishes, download **capcar-test**, unzip it and open the `.apk` on your phone.

### Make your signing key (once)

Google only accepts updates signed with your key. This makes one in your browser, with nothing to install.

1. Open [Google Cloud Shell](https://shell.cloud.google.com) and paste this. It asks you to choose a password (6 characters or more). For the name questions, press Enter, then type `yes`.

   ```
   keytool -genkeypair -keystore upload-key.p12 -storetype PKCS12 -alias capcar -keyalg RSA -keysize 2048 -validity 10000 && base64 -w0 upload-key.p12 > upload-key.txt && cloudshell download upload-key.p12 && cloudshell download upload-key.txt
   ```

2. Keep both downloads and the password somewhere safe. **Never put them in the repository.**
3. On GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Add two:
   - `UPLOAD_KEY`: everything inside `upload-key.txt`
   - `UPLOAD_KEY_PASSWORD`: the password
4. Run **Android build** again. This time there is a second download, **capcar-play**. The `.aab` inside is what you upload.

### Start the closed test

1. In the [Play Console](https://play.google.com/console): **Create app** → name `Capcar`, **Game**, **Free**.
2. Work through the setup list. The answers are in `store/listing.md`, and the pictures are in `store/`.
3. **Test and release → Testing → Closed testing** → create a track. Add your testers' Google account emails, upload the `.aab`, and send it for review.
4. Once Google approves it, send testers the opt-in link. Each one must open it, tap **Become a tester**, and install. There is a message to send them in `store/listing.md`.

Personal accounts opened after November 13, 2023 need at least 12 testers opted in for 14 days in a row before they can apply to go public (Google, n.d.-a). The days count from when the twelfth person joins, so ask a few extra in case someone drops out.

New apps must target Android 16, API level 36 (Google, n.d.-b). The build here does.

### Updates

Raise `version` in `package.json`, run **Android build**, and upload the new `.aab`. The build number goes up by itself.

## Names

- **CapCar is already the name of a French used-car marketplace with its own app** (CB Insights, n.d.). Search Google Play and the [Canadian trademarks database](https://www.ic.gc.ca/app/opic-cipo/trdmrks/srch/home) before you pay any fees. To change the name later, edit `src/index.html`, `capacitor.config.json` and `docs/manifest.webmanifest`.
- **The vehicles have joke names and no logos.** That lowers the risk of a complaint from a car maker or the TTC. It does not remove it. The names are at the top of `src/look/carModel.js` (`VEHICLES`) if you need to change one.

This is general information, not legal advice.

## References

CB Insights. (n.d.). *CapCar*. Retrieved December 23, 2026, from https://www.cbinsights.com/company/kyump

Google. (n.d.-a). *App testing requirements for new personal developer accounts*. Play Console Help. Retrieved December 23, 2026, from https://support.google.com/googleplay/android-developer/answer/14151465

Google. (n.d.-b). *Target API level requirements for Google Play apps*. Play Console Help. Retrieved December 23, 2026, from https://support.google.com/googleplay/android-developer/answer/11926878
