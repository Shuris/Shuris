#!/usr/bin/env bash
# dist/index.html -> dist/redstone-lab.apk (assinado). Não precisa do Android SDK.
# Requer: aapt zipalign apksigner dalvik-exchange (apt), JDK 11+, python3 com Pillow, curl.
# Variáveis (também lidas de android/local.env, fora do git):
#   KEYSTORE      keystore de assinatura; a senha fica em $KEYSTORE.pass. Criada se não existir. GUARDE-A: sem ela não há atualização por cima.
#   VERSION_CODE  inteiro crescente (padrão 1)      VERSION_NAME  (padrão 1.0.0)
#   HTML, OUT     entrada e saída                   LAMP_TEXTURE  redstone_lamp_on.png do jogo, para o ícone
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); root=$(dirname "$here")
env_code=${VERSION_CODE:-}; env_name=${VERSION_NAME:-}; env_ks=${KEYSTORE:-}; env_tex=${LAMP_TEXTURE:-}
[ -f "$here/local.env" ] && . "$here/local.env"
VERSION_CODE=${env_code:-${VERSION_CODE:-1}}; VERSION_NAME=${env_name:-${VERSION_NAME:-1.0.0}}
KEYSTORE=${env_ks:-${KEYSTORE:-$HOME/.redstone-lab/release.keystore}}; LAMP_TEXTURE=${env_tex:-${LAMP_TEXTURE:-$root/assets-mc/redstone_lamp_on.png}}
HTML=${HTML:-$root/dist/index.html}; OUT=${OUT:-$root/dist/redstone-lab.apk}
MIN=24
unset JAVA_TOOL_OPTIONS || true

[ -s "$HTML" ] || { echo "Falta $HTML: gere o app antes." >&2; exit 1; }

jar=$here/.cache/android-34.jar
sha=6be2218c6a53fe3c57bc22ebdc723edcb7270a8a6f187545708aa5c0ed813977
if ! echo "$sha  $jar" | sha256sum -c --status 2>/dev/null; then
  mkdir -p "$here/.cache"
  v=14-robolectric-10818077
  curl -fL --retry 3 -o "$jar.part" "https://repo1.maven.org/maven2/org/robolectric/android-all/$v/android-all-$v.jar"
  echo "$sha  $jar.part" | sha256sum -c --quiet
  mv "$jar.part" "$jar"
fi

b=$here/.build; rm -rf "$b" "$here/.gen"; mkdir -p "$b"/{assets,java,classes,dex} "$here/.gen/res" "$(dirname "$OUT")"
python3 "$here/make-icons.py" "$here/.gen/res" "$LAMP_TEXTURE"
cp "$HTML" "$b/assets/index.html"

aapt package -f -m --auto-add-overlay -M "$here/AndroidManifest.xml" -S "$here/res" -S "$here/.gen/res" -A "$b/assets" -I "$jar" \
  -J "$b/java" -0 arsc --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" -F "$b/base.apk"
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$jar" -d "$b/classes" "$here"/src/app/redstonelab/*.java
dalvik-exchange --dex --min-sdk-version=$MIN --output="$b/dex/classes.dex" "$b/classes"
(cd "$b/dex" && aapt add "$b/base.apk" classes.dex >/dev/null)
zipalign -f -p 4 "$b/base.apk" "$b/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  # com outra chave o APK não instala por cima do que já está no celular
  [ ! -f "$here/cert.sha256" ] || [ -n "${NEW_KEY:-}" ] || { echo "ERRO: não achei a chave $KEYSTORE. Recupere-a (ou use NEW_KEY=1, sabendo que será preciso desinstalar o app)." >&2; exit 1; }
  mkdir -p "$(dirname "$KEYSTORE")"
  (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KEYSTORE.pass"
   keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -storepass:file "$KEYSTORE.pass" -alias app \
     -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Redstone Lab")
  echo "AVISO: keystore nova criada em $KEYSTORE (senha em $KEYSTORE.pass). Guarde as duas." >&2
fi
rm -f "$OUT"
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYSTORE.pass" --ks-key-alias app --min-sdk-version $MIN \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$OUT" "$b/aligned.apk"
zipalign -c -p 4 "$OUT"
cert=$(apksigner verify --print-certs --min-sdk-version $MIN "$OUT" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
if [ -n "${NEW_KEY:-}" ] || [ ! -f "$here/cert.sha256" ]; then echo "$cert" > "$here/cert.sha256"; fi
[ "$cert" = "$(cat "$here/cert.sha256")" ] || { rm -f "$OUT"; echo "ERRO: assinado com outra chave ($cert). Não instalaria por cima." >&2; exit 1; }
echo "$OUT ($(du -h "$OUT" | cut -f1), v$VERSION_NAME / $VERSION_CODE)"
