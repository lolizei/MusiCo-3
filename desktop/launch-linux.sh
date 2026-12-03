#!/bin/sh
# Steam's Linux overlay can crash Electron's sandboxed zygote before a window
# appears. Remove only that injected library; retain other preloads and Steam's
# SDK/account environment. Chromium's sandbox remains enabled.
set -f
original_ifs=$IFS
IFS=': 	
'
filtered_preload=
for library in ${LD_PRELOAD-}; do
  case "$library" in
    */gameoverlayrenderer.so|gameoverlayrenderer.so) ;;
    *) filtered_preload=${filtered_preload:+$filtered_preload:}$library ;;
  esac
done
IFS=$original_ifs
if [ -n "$filtered_preload" ]; then
  export LD_PRELOAD="$filtered_preload"
else
  unset LD_PRELOAD
fi
app_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd) || exit 1
exec "$app_directory/musico-3" "$@"
