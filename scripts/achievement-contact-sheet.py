"""Review existing artwork without modifying any source icon."""
from pathlib import Path
import json,hashlib,subprocess
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
out=root/'docs/next/achievement-review';out.mkdir(parents=True,exist_ok=True)
rows=json.loads((root/'desktop/achievement-definitions.json').read_text())
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',11)
manifest={}
for size,name in [(112,'contact-sheet.png'),(32,'small-size-preview.png')]:
    cellw=300;cellh=size+67
    sheet=Image.new('RGB',(900,cellh*6),(17,20,23));draw=ImageDraw.Draw(sheet)
    for i,row in enumerate(rows):
        x=(i%3)*cellw;y=(i//3)*cellh
        draw.text((x+12,y+7),row['id'],font=font,fill='#cde8df')
        for j,suffix in enumerate(['','-locked']):
            rel=f"steam/achievements/icons/{row['id']}{suffix}.jpg"
            file=root/'steam/achievements/terminal-2026-10-29/rollback'/Path(rel).name;data=file.read_bytes()
            assert data==subprocess.check_output(['git','show',f'25afd12:{rel}'],cwd=root),rel
            with Image.open(file) as image:
                image.load();assert image.size==(256,256) and image.format=='JPEG'
                sheet.paste(image.resize((size,size),Image.Resampling.LANCZOS),(x+16+j*142,y+30))
            draw.text((x+16+j*142,y+size+35),'UNLOCKED' if not suffix else 'DORMANT',font=small,fill='#98aaa5')
            manifest[rel]=hashlib.sha256(data).hexdigest()
    sheet.save(out/name)
(out/'retained-icons.json').write_text(json.dumps({'unchangedFrom':'25afd12','achievements':18,'assets':manifest},indent=2)+'\n')
