#!/bin/bash
# key.sh <tag>: one-time key pair; only the certificate leaves the runner (branch cloud-tmp/key-<tag>)
set -euo pipefail
K="$RUNNER_TEMP/k"; mkdir -p "$K"; chmod 700 "$K"
openssl req -x509 -newkey rsa:3072 -nodes -keyout "$K/key.pem" -out "$K/cert.pem" -days 2 -subj "/CN=one-time" 2>/dev/null
T=$(mktemp -d); cd "$T"; git init -q; cp "$K/cert.pem" .
git config user.name cloud-render; git config user.email cloud-render@users.noreply.github.com
git add cert.pem; git commit -qm key
A=$(printf 'x-access-token:%s' "$GITHUB_TOKEN_" | base64 -w0)
git -c http.extraheader="AUTHORIZATION: basic $A" push -q "https://github.com/$GITHUB_REPOSITORY" HEAD:"refs/heads/cloud-tmp/key-$1"
echo "key ready"
