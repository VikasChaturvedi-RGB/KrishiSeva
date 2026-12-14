#!/bin/bash
# Makes the permanent Android signing key on YOUR computer. Run once:
#   bash scripts/android/create_signing_key.sh
# You choose the password (it is typed here, never shown, never sent anywhere).
# The key stays in ~/Mridak-signing and is never added to git.
set -euo pipefail
cd "$(dirname "$0")/../.."
DIR="$HOME/Mridak-signing"; KEY="$DIR/mridak-release.p12"; ALIAS="krishi_b2c_key"
if [ -e "$KEY" ]; then echo "A key already exists at $KEY. It was not changed: replacing it would block app updates for everyone."; exit 1; fi
read -r -s -p "Choose a password (at least 12 characters): " P1; echo
read -r -s -p "Type it again: " P2; echo
[ "$P1" = "$P2" ] || { echo "The two passwords differ. Nothing was created."; exit 1; }
[ "${#P1}" -ge 12 ] || { echo "Too short. Nothing was created."; exit 1; }
mkdir -p "$DIR"; chmod 700 "$DIR"
export MRIDAK_KS_PASS="$P1"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
/usr/bin/openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -nodes -subj "/CN=Mridak/O=Mridak/C=IN" \
  -keyout "$TMP/k.pem" -out "$TMP/c.pem" >/dev/null 2>&1
/usr/bin/openssl pkcs12 -export -name "$ALIAS" -inkey "$TMP/k.pem" -in "$TMP/c.pem" -out "$KEY" -passout env:MRIDAK_KS_PASS
chmod 600 "$KEY"
# Read the key back with the password, so a broken file is noticed now and not in a year
FP=$(/usr/bin/openssl pkcs12 -in "$KEY" -nokeys -passin env:MRIDAK_KS_PASS 2>/dev/null | /usr/bin/openssl x509 -noout -fingerprint -sha256 | sed 's/.*=//')
unset MRIDAK_KS_PASS P1 P2
[ -n "$FP" ] || { echo "Could not read the new key back. Please tell Claude."; exit 1; }
# The fingerprint is public: it lets Android trust links to mridak.com
python3 - "$FP" <<'PY'
import json, sys
p = 'web_simulator/.well-known/assetlinks.json'
d = json.load(open(p)); d[0]['target']['sha256_cert_fingerprints'] = [sys.argv[1]]
open(p, 'w').write(json.dumps(d, indent=2) + '\n')
PY
base64 -i "$KEY" | tr -d '\n' | pbcopy
cat <<TXT

Done. The key is in $KEY
1. Open https://github.com/VikasChaturvedi-RGB/KrishiSeva/settings/secrets/actions/new
   Name: ANDROID_KEYSTORE_BASE64      Secret: press Cmd+V (already copied)      Add secret
2. Add one more:  Name: ANDROID_KEYSTORE_PASSWORD      Secret: the password you just chose
3. Copy the folder $DIR to a second safe place and save the password in a password manager.
   If either is lost, the app can never be updated again.
TXT
