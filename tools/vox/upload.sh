#!/usr/bin/env bash
# Body of upload-private.yml. RUN = render run id, IDS = video ids. DRY=1 checks everything and uploads nothing.
# WORDS_CHANGED=true: the title or caption was changed after the render, on purpose.
# The file must be the very file that was rendered: its sha256 is written at the render and compared here.
set -uo pipefail
[ "${DRY:-0}" = 1 ] || { [ -n "${N8N_UPLOAD_URL:-}" ] && [ -n "${N8N_UPLOAD_TOKEN:-}" ]; } || { echo "secrets N8N_UPLOAD_URL / N8N_UPLOAD_TOKEN missing"; exit 1; }
[[ "$RUN" =~ ^[0-9]+$ ]] || { echo "bad run id"; exit 1; }
SUM="${GITHUB_STEP_SUMMARY:-/dev/null}"; W="$(mktemp -d)"; ok=0; bad=0
fetch() { # <artifact name> <folder>
  local aid; aid="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN/artifacts?name=$1&per_page=100" --jq '[.artifacts[] | select(.expired|not)][0].id // empty')"; [[ "$aid" =~ ^[0-9]+$ ]] || return 1
  mkdir -p "$2" && gh api "repos/$GITHUB_REPOSITORY/actions/artifacts/$aid/zip" > "$2.zip" && unzip -q "$2.zip" -d "$2"
}
for id in $IDS; do
  [[ "$id" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "bad id"; bad=$((bad+1)); continue; }
  fetch "check-$id" "$W/$id-check" || { echo "STOP $id: no check-$id in run $RUN"; bad=$((bad+1)); continue; }
  post="$(python3 -I tools/vox/uploadgate.py "$id" "$W/$id-check" $([ "${WORDS_CHANGED:-}" = true ] && echo --words-changed))" || { bad=$((bad+1)); continue; }
  fetch "$id" "$W/$id" || { echo "STOP $id: no full file in run $RUN (kept 30 days)"; bad=$((bad+1)); continue; }
  f="$(ls "$W/$id"/*.mp4 | head -1)"; sha="$(sha256sum "$f" | cut -d' ' -f1)"; title="$(jq -r .title <<<"$post")"
  [ -n "$sha" ] && [ "$sha" = "$(jq -r .sha256 <<<"$post")" ] || { echo "STOP $id: not the file that was rendered"; bad=$((bad+1)); continue; }
  if [ "${DRY:-0}" = 1 ]; then echo "WOULD UPLOAD $id: $title ($sha)"; ok=$((ok+1)); continue; fi
  code=$(curl -sS -o resp.json -w '%{http_code}' --max-time 900 -X POST "$N8N_UPLOAD_URL" -H "Authorization: Bearer $N8N_UPLOAD_TOKEN" \
    --form-string "title=$title" --form-string "privacy=private" --form-string "description=$(jq -r .description <<<"$post")" \
    -F "video=@$f;type=video/mp4") || code=000
  if [[ "$code" =~ ^2 ]] && vid=$(jq -re '.id' resp.json); then
    echo "UPLOADED $id https://youtu.be/$vid"; echo "| $title | https://youtu.be/$vid | run $RUN | sha256 $sha |" >> "$SUM"; ok=$((ok+1))
  else echo "FAILED $id (n8n answered $code)"; head -c 300 resp.json 2>/dev/null; echo; bad=$((bad+1)); fi
done
echo "UPLOAD DONE ok=$ok stopped=$bad"; [ "$bad" -eq 0 ] && [ "$ok" -gt 0 ]
