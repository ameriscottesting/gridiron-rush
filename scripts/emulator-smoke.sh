#!/usr/bin/env bash
# Installs the real app on an emulator, starts a level and uses the back button.
set -euo pipefail
APK=$1
APP=com.gridironrush.game
mkdir -p smoke
trap 'adb logcat -d > smoke/logcat.txt; adb exec-out screencap -p > smoke/last.png' EXIT

log() { adb logcat -d -s GridironRush:V; }
count() { log | grep -c "Gridiron Rush: $1" || true; }
wait_for() { # text, how many times
  for _ in $(seq 1 30); do
    [ "$(count "$1")" -ge "$2" ] && return 0
    sleep 1
  done
  echo "Never saw '$1'"; log; return 1
}

# Taps whatever shows this text, on any screen. A second argument is a command to
# run on the phone straight after the tap.
tap_on() {
  for _ in $(seq 1 10); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    adb exec-out cat /sdcard/screen.xml > smoke/screen.xml || true
    spot=$(python3 - "$1" <<'PY'
import re, sys
for node in re.findall(r'<node [^>]*>', open('smoke/screen.xml', errors='replace').read()):
    if re.search(r'(?:text|content-desc)="[^"]*' + re.escape(sys.argv[1]), node):
        x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
        if x2 > x1 and y2 > y1:
            print((x1 + x2) // 2, (y1 + y2) // 2)
            break
PY
    )
    if [ -n "$spot" ]; then
      adb shell "input tap $spot; ${2:-true}"
      return 0
    fi
    sleep 1
  done
  echo "Could not find '$1' on the screen"; adb exec-out screencap -p > smoke/not-found.png; return 1
}

# A made-up helmet picture: a red diamond on white.
python3 - <<'PY'
import struct, zlib
def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
rows = b''.join(b'\0' + b''.join(b'\xc6\x0c\x30' if abs(x - 100) + abs(y - 100) < 80 else b'\xff\xff\xff'
                for x in range(200)) for y in range(200))
open('smoke/diamond.png', 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 200, 200, 8, 2, 0, 0, 0))
    + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))
PY
for _ in $(seq 1 20); do # shared storage is not ready right after starting up
  adb push smoke/diamond.png /sdcard/Pictures/diamond.png && break
  sleep 2
done

adb install -r "$APK"
# Otherwise Android shows a "viewing full screen" tip over the game.
adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
wait_for menu 1

read -r W H < <(adb shell wm size | tail -1 | sed -E 's/.*: ([0-9]+)x([0-9]+).*/\1 \2/')
tap_on 'New England' # opens the team picker
wait_for teams 1
sleep 2
adb exec-out screencap -p > smoke/teams.png
tap_on 'New England'
wait_for menu 2
sleep 2
adb exec-out screencap -p > smoke/menu.png

adb shell content call --uri content://media --method scan_volume --arg external_primary # shows the picture in the picker
tap_on 'Add helmet picture'
sleep 3
adb exec-out screencap -p > smoke/picker.png
tap_on 'Photo taken' # the only picture on the emulator
wait_for picture 1
sleep 2
adb exec-out screencap -p > smoke/picture.png

# Android may restart the app's screen around the moment a picture is chosen. A
# new text size causes that: once before the choice, and twice right around it.
# The picture must always be there afterwards.
for pause in 5 0 0.3; do
  tap_on 'Remove helmet picture'
  sleep 1
  menus=$(count menu)
  tap_on 'Add helmet picture'
  sleep 3
  if [ "$pause" = 5 ]; then
    adb shell settings put system font_scale 1.15
    sleep 5
    tap_on 'Photo taken'
  else
    tap_on 'Photo taken' "sleep $pause; settings put system font_scale 1.15"
  fi
  sleep 5
  adb exec-out screencap -p > "smoke/restarted-$pause.png"
  wait_for menu $((menus + 1)) # the restart
  menus=$(count menu)
  adb shell settings put system font_scale 1.0
  wait_for menu $((menus + 1))
  sleep 2
done
adb shell uiautomator dump /sdcard/screen.xml > /dev/null
adb exec-out cat /sdcard/screen.xml | grep -q 'Remove helmet picture' || { echo 'The picture was lost'; exit 1; }

tap_on 'Play level 1'
wait_for playing 1
adb shell input swipe $((W / 2)) $((H * 3 / 4)) $((W / 4)) $((H * 3 / 4)) 400
sleep 5
adb exec-out screencap -p > smoke/playing.png

adb shell input keyevent BACK
wait_for paused 1
adb shell input keyevent BACK
wait_for playing 2

adb shell pidof "$APP" > /dev/null
if adb logcat -d -s GridironRush:E | grep 'GridironRush'; then echo 'The game logged an error'; exit 1; fi
echo 'Smoke test passed'
