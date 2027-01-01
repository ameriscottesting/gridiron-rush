#!/usr/bin/env bash
# Installs the real app on an emulator, starts a level and uses the back button.
set -euo pipefail
APK=$1
APP=com.squadsurge.game
mkdir -p smoke
trap 'adb logcat -d > smoke/logcat.txt' EXIT

log() { adb logcat -d -s SquadSurge:V; }
count() { log | grep -c "Squad Surge: $1" || true; }
wait_for() { # text, how many times
  for _ in $(seq 1 30); do
    [ "$(count "$1")" -ge "$2" ] && return 0
    sleep 1
  done
  echo "Never saw '$1'"; log; return 1
}

adb install -r "$APK"
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
wait_for menu 1
sleep 2
adb exec-out screencap -p > smoke/menu.png

read -r W H < <(adb shell wm size | tail -1 | sed -E 's/.*: ([0-9]+)x([0-9]+).*/\1 \2/')
for percent in 42 45 39 48 36 51 33; do # the Play button sits near the middle
  [ "$(count playing)" -ge 1 ] && break
  adb shell input tap $((W / 2)) $((H * percent / 100))
  sleep 1
done
wait_for playing 1
adb shell input swipe $((W / 2)) $((H * 3 / 4)) $((W / 4)) $((H * 3 / 4)) 400
sleep 5
adb exec-out screencap -p > smoke/playing.png

adb shell input keyevent BACK
wait_for paused 1
adb shell input keyevent BACK
wait_for playing 2

adb shell pidof "$APP" > /dev/null
if adb logcat -d -s SquadSurge:E | grep 'SquadSurge'; then echo 'The game logged an error'; exit 1; fi
echo 'Smoke test passed'
