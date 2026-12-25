#!/usr/bin/env bash
# deliver.sh site|youtube <master.mp4> <out.mp4> [audio file]
# site    : 1080x1920 H.264 for the review site and the critic, as many bits as fit in 95 MB (GitHub refuses 100), never over 16 Mb/s
# youtube : 2160x3840 H.264 for the upload, so YouTube gives the film its larger streams. Made from the master just before the
#           upload and never stored. A 4K master keeps its picture bit for bit; a 1080 master is enlarged with lanczos.
# Sound: -14 LUFS (limits -15.7 to -13.5, as in critic-strict.md), true peak at or under -1.0 dBTP, both measured on the finished AAC, because the encoder itself
# lifts peaks. Too high a peak: the level goes down and the sound is encoded again. Stops with an error when it cannot meet both.
# The master itself is never changed. Prints size, bitrate and loudness only.
set -euo pipefail
KIND=$1; M=$2; OUT=$3; A=${4:-$2}
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$M")
LN='loudnorm=I=-14:TP=-1.5:LRA=11'
J=$(ffmpeg -hide_banner -nostats -i "$A" -vn -af "$LN:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
v() { sed -n "s/.*\"$1\" *: *\"\([^\"]*\)\".*/\1/p" <<<"$J"; }
AF="$LN:measured_I=$(v input_i):measured_TP=$(v input_tp):measured_LRA=$(v input_lra):measured_thresh=$(v input_thresh):offset=$(v target_offset):linear=true,aresample=48000"
[ -n "$(v input_i)" ] && [ "$(v input_i)" != "-inf" ] || { echo "no usable sound in $A" >&2; exit 1; }
case $KIND in site) AB=192k ;; youtube) AB=384k ;; *) echo "site or youtube" >&2; exit 2 ;; esac
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
level() { ffmpeg -hide_banner -nostats -i "$1" -vn -af ebur128=peak=true -f null - 2>&1 | awk '/Summary:/{z=1} z&&/ I:/{i=$2} z&&/Peak:/{p=$2} END{print i, p}'; }
ok() { python3 -c "import sys; i,p=map(float,sys.argv[1:]); sys.exit(not (p<=-1.0 and -15.7<=i<=-13.5))" $1; }
G=0; DONE=
for try in 1 2 3 4 5 6; do
  ffmpeg -v error -y -i "$A" -map 0:a:0 -vn -af "$AF,volume=${G}dB" -c:a aac -b:a $AB -ac 2 -t "$D" "$T/a.m4a"
  L=$(level "$T/a.m4a"); echo "sound try $try: gain $G dB, LUFS and peak: $L"
  if ok "$L"; then DONE=1; break; fi
  G=$(python3 -c "import sys; g,i,p=map(float,sys.argv[1:]); print(round(g-max(0.1,p+1.1,i+14 if i>-13.5 else 0),2))" $G $L)
done
[ -n "$DONE" ] || { echo "sound cannot reach -15.7..-13.5 LUFS with a peak of -1.0 dBTP: fix the mix" >&2; exit 1; }
COL='-pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv'
IN="scale=in_color_matrix=bt709:out_color_matrix=bt709:in_range=tv:out_range=tv:flags=lanczos+accurate_rnd"
COM=(-profile:v high -bf 2 -g 30 -flags +cgop $COL)
case $KIND in
  site)
    BR=$(python3 -c "print(int(min(16e6, 92e6*8/$D - 200e3)))")
    ffmpeg -v error -y -i "$M" -i "$T/a.m4a" -map 0:v:0 -map 1:a:0 -vf "$IN:w=1080:h=1920" -c:v libx264 -preset fast -b:v "$BR" -maxrate $((BR*3/2)) -bufsize $((BR*2)) "${COM[@]}" \
      -c:a copy -movflags +faststart "$OUT" ;;
  youtube)
    if [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,height,pix_fmt,color_space -of csv=p=0 "$M")" = "h264,3840,yuv420p,bt709" ]; then
      V=(-c:v copy) # the picture of a 4K master is uploaded as it was rendered: no second encode
    else V=(-vf "$IN:w=2160:h=3840" -c:v libx264 -preset fast -crf 17 "${COM[@]}"); fi
    ffmpeg -v error -y -i "$M" -i "$T/a.m4a" -map 0:v:0 -map 1:a:0 "${V[@]}" -c:a copy -movflags +faststart "$OUT" ;;
esac
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,color_space,bit_rate:format=duration,size -of default=nw=1 "$OUT"
L=$(level "$OUT"); echo "finished file, LUFS and true peak: $L"
ok "$L" || { echo "FAILED: the finished file is over the sound limits" >&2; exit 1; }
