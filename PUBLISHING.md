# Publishing Capcar

GitHub Pages first, then the leaderboard, then Google Play. Each part works without the ones after it.

## 1. GitHub Pages

1. On GitHub, make a **public** repository called `capcar`.
2. Unzip the project. Open the `capcar` folder, select everything **inside** it, and drag it onto the repository's upload page. Include the `.github` folder. It holds the Android build.
3. **Settings → Pages → Deploy from a branch**, branch `main`, folder **`/docs`**.
4. After a minute or two the game is at `https://markfourman.github.io/capcar/`.

## 2. Leaderboard (Firebase, free plan)

In the [Firebase console](https://console.firebase.google.com/project/capcar-59e5a), project **capcar-59e5a**. The key is already in `docs/firebase-config.js`.

1. **Databases & Storage → Firestore** → create a database: **Standard edition**, database ID `(default)`, location `northamerica-northeast2` (Toronto), **production mode**. This is not the Realtime Database, which has a similar name. Leave that one locked and unused.
2. In Firestore, open **Rules**. Replace everything with the contents of `firestore.rules`, then **Publish**.
3. **Authentication → Sign-in method → Anonymous → Enable.**

The key only says which project to use, so it is safe in public code. The rules protect the data. GitHub may still email you that it found a Google key. For this one, you can close the alert.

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

1. In the [Play Console](https://play.google.com/console): **Create app** → name `Capcar`, package name `io.github.markfourman.capcar`, **Game**, **Free**. The package name is permanent and has to match exactly, or the upload is refused.
2. Work through the setup list. The answers are in `store/listing.md`, and the pictures are in `store/`.
3. **Test and release → Testing → Closed testing → Manage track → Testers** tab. Choose **Google Groups** and enter `crossdockarcade@googlegroups.com`. Add an email address for feedback and save.
4. On the same track, create a release, upload the `.aab`, and send it for review.
5. Once the app shows as published, copy the opt-in link from the **Testers** tab. It can take a few hours to appear and start working.
6. Send testers the message in `store/listing.md`. They have to join the group **before** they open the opt-in link.

In the [group's settings](https://groups.google.com/g/crossdockarcade), let anyone join, and set **Who can view members** to managers only so testers' email addresses stay private.

One group can serve both games, but each game counts its own testers. Everyone has to opt in to each game separately.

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
