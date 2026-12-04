#!/usr/bin/env bash
# Накладывает живую озвучку автора из assets/voiceover/<name>.(m4a|mp3|wav)
# поверх готовых видео в assets/video/<name>.mp4 с очисткой гула,
# нормализацией громкости (-16 LUFS) и мягким сохранением тёплого эмбиента.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VOICE_DIR="$ROOT_DIR/assets/voiceover"
VIDEO_DIR="$ROOT_DIR/assets/video"

NAMES=(intro day1 day3 day5 day7 panic-hooch)
FOUND=0

for name in "${NAMES[@]}"; do
  voice_file=""
  for ext in m4a mp3 wav aac ogg; do
    if [[ -f "$VOICE_DIR/$name.$ext" ]]; then
      voice_file="$VOICE_DIR/$name.$ext"
      break
    fi
  done

  if [[ -z "$voice_file" ]]; then
    continue
  fi

  video_file="$VIDEO_DIR/$name.mp4"
  if [[ ! -f "$video_file" ]]; then
    echo "Пропуск $name: не найден $video_file"
    continue
  fi

  FOUND=1
  tmp_out="$VIDEO_DIR/${name}.muxed.mp4"
  echo "Накладываю голос $voice_file -> $video_file ..."

  ffmpeg -y -hide_banner -loglevel error \
    -i "$video_file" \
    -i "$voice_file" \
    -filter_complex \
      "[0:a]volume=0.28[bg]; \
       [1:a]highpass=f=80,lowpass=f=12000,loudnorm=I=-16:TP=-1.5:LRA=11[vo]; \
       [bg][vo]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[aout]" \
    -map 0:v -map "[aout]" \
    -c:v copy -c:a aac -b:a 128k -ar 44100 \
    -movflags +faststart \
    "$tmp_out"

  mv "$tmp_out" "$video_file"
  echo "Готово: $video_file"
done

if [[ "$FOUND" -eq 0 ]]; then
  echo "В папке assets/voiceover/ пока нет файлов озвучки."
  echo "Запишите голосовые (intro.m4a, day1.m4a, day3.m4a, day5.m4a, day7.m4a, panic-hooch.m4a) по сценариям из docs/production-pack.md и запустите скрипт снова."
fi
