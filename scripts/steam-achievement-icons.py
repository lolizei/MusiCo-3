"""Generate original 256px terminal-style achievement icons; no external artwork."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
output = root / 'steam/achievements/icons'
output.mkdir(parents=True, exist_ok=True)
definitions = json.loads((root / 'desktop/achievement-definitions.json').read_text())
font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
large = ImageFont.truetype(font_path, 58)
small = ImageFont.truetype(font_path, 19)
labels = ['LOOK', 'BUDDY', 'HELP', 'SONG', 'RECORD', 'EXPORT', 'PIANO', 'MATH', 'SOUNDS 3', 'SOUNDS 5', 'SOUNDS 9', 'SNIPS 5', 'SNIPS 20', 'HOUR 1', 'HOURS 10', 'HOURS 50']
sheet = Image.new('RGB', (1024, 1024), '#090b12')
for i, badge in enumerate(definitions[:16]):
    for locked in (False, True):
        im = Image.new('RGB', (256, 256), '#090b12')
        draw = ImageDraw.Draw(im)
        accent = '#8a8f99' if locked else ['#8bf5bd', '#bf9bff', '#6ddcff', '#ffd27b'][i % 4]
        draw.rounded_rectangle((12, 12, 244, 244), radius=12, outline=accent, width=4)
        draw.line((12, 44, 244, 44), fill=accent, width=2)
        for x in (27, 39, 51): draw.ellipse((x, 26, x+5, 31), fill=accent)
        draw.text((128, 99), f'{i+1:02}', font=large, fill=accent, anchor='mm')
        # Distinct original wave motif for each badge, with no reused image input.
        points = [(32 + n * 12, 157 + (1 if n % 2 else -1) * (8 + (i+n) % 4 * 6)) for n in range(17)]
        draw.line(points, fill=accent, width=4)
        draw.text((128, 207), labels[i], font=small, fill=accent, anchor='mm')
        target = output / f'{badge["id"]}{"-locked" if locked else ""}.jpg'
        im.save(target, quality=95)
        if not locked: sheet.paste(im, ((i % 4) * 256, (i // 4) * 256))
sheet.save(output.parent / 'icon-review.jpg', quality=95)
print(f'Generated {min(16,len(definitions))*2} original legacy icons in {output}')
# The new mascot artwork has its own canonical-asset renderer.
if any(d['id'] in ('RETURN_TO_PROJECT','MATH_TO_MUSIC') for d in definitions):
    import subprocess
    subprocess.run(['node','--import','tsx',str(root/'scripts/steam-music-achievement-icons.mjs')],check=True)
