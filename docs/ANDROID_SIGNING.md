# Android signing key (do this once)

Android installs an update only if it is signed with the same key as the installed app. Until December 2026 every
build made a new throw-away key, so updates failed with "App not installed". The build now publishes an APK only when
the permanent key below is set up; without it, it only checks that the app compiles.

**The key cannot be replaced. If it or its password is lost, no installed app can ever be updated.**

## The short way

```bash
bash scripts/android/create_signing_key.sh
```

It asks for a password you choose, makes the key in `~/Mridak-signing`, updates `assetlinks.json`, copies the key text
and tells you the two values to paste on GitHub. It needs nothing installed. Then back up the folder and the
password, and ask for the Android build to be run again.

## The same by hand (needs Java)

1. Make the key on your own computer, outside this project. It asks for a password: choose a new, long one.

   ```bash
   keytool -genkeypair -v -keystore ~/mridak-release.jks -alias krishi_b2c_key -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Save `mridak-release.jks` and the password in two safe places (for example a password manager and a USB drive).
3. Copy the key as text:

   ```bash
   base64 -i ~/mridak-release.jks | pbcopy
   ```

4. On GitHub open the KrishiSeva repository: Settings, Secrets and variables, Actions, New repository secret. Add:
   - `ANDROID_KEYSTORE_BASE64`: paste what step 3 copied
   - `ANDROID_KEYSTORE_PASSWORD`: the password from step 1
5. Show the key's public fingerprint and put it in `web_simulator/.well-known/assetlinks.json` (it is not secret):

   ```bash
   keytool -list -v -keystore ~/mridak-release.jks -alias krishi_b2c_key | grep SHA256:
   ```

6. Run the Android workflow again (Actions, Build, Run workflow).

People who installed an earlier APK must uninstall it once. After that, updates install normally.
