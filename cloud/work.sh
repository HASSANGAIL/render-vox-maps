#!/bin/bash
# work.sh <tag>: wait for the encrypted job, run it, push the encrypted result. Nothing of the job is printed.
set -uo pipefail
K="$RUNNER_TEMP/k"; U="https://github.com/$GITHUB_REPOSITORY"; A=$(printf 'x-access-token:%s' "$GITHUB_TOKEN_" | base64 -w0); H="http.extraheader=AUTHORIZATION: basic $A"
I=$(mktemp -d); cd "$I"; git init -q
for i in $(seq 1 120); do git -c "$H" fetch -q --depth 1 "$U" "refs/heads/cloud-tmp/in-$1" 2>/dev/null && break; sleep 5; done
git checkout -q FETCH_HEAD || { echo "no job came"; exit 1; }
cat job.* | openssl cms -decrypt -binary -inform DER -inkey "$K/key.pem" -recip "$K/cert.pem" -out "$RUNNER_TEMP/job.tar" || { echo "job unreadable"; exit 1; }
cd "$GITHUB_WORKSPACE"; tar xf "$RUNNER_TEMP/job.tar"; mkdir -p "$RUNNER_TEMP/out"
S0=$(date +%s); OUT="$RUNNER_TEMP/out" bash cloud/job.sh > "$RUNNER_TEMP/out/log.txt" 2>&1; C=$?; echo "exit $C after $(( $(date +%s) - S0 )) s"
R=$(mktemp -d); cd "$R"; git init -q; git config user.name cloud-render; git config user.email cloud-render@users.noreply.github.com
tar cf - -C "$RUNNER_TEMP/out" . | openssl cms -encrypt -binary -stream -aes-256-gcm -outform DER "$GITHUB_WORKSPACE/cloud/client.pem" | split -b 40M -d - out.
git add .; git commit -qm out; git -c "$H" -c http.postBuffer=200000000 push -q "$U" HEAD:"refs/heads/cloud-tmp/out-$1" && echo "result sent"
rm -rf "$K"; exit $C
