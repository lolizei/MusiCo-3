"""Original terminal motifs around the exact owner-supplied bundled ASCII mascot."""
from pathlib import Path
import json,sys,hashlib,math
from PIL import Image,ImageDraw,ImageFont,ImageOps
root=Path(__file__).resolve().parents[1]
data=json.load(sys.stdin);output=root/'steam/achievements/icons';output.mkdir(exist_ok=True)
font='/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
art=ImageFont.truetype(font,10);label=ImageFont.truetype(font,18)
items=[('RETURN_TO_PROJECT','BACK TO THE BEAT','#8bf5bd'),('MATH_TO_MUSIC','SHAPE INTO SONG','#bf9bff')]
sheet=Image.new('RGB',(512,512),'#090b12');inventory=[]
for index,(name,title,accent) in enumerate(items):
 im=Image.new('RGB',(256,256),'#090b12');draw=ImageDraw.Draw(im)
 draw.rounded_rectangle((12,12,244,244),radius=12,outline=accent,width=4);draw.line((12,44,244,44),fill=accent,width=2)
 for x in (27,39,51):draw.ellipse((x,26,x+5,31),fill=accent)
 for row,text in enumerate(data['mascot'].splitlines()):draw.text((128,51+row*12),text,font=art,fill=accent,anchor='mt')
 if name=='RETURN_TO_PROJECT':
  draw.line([(35,183),(35,174),(84,174),(93,180),(221,180),(221,195),(35,195),(35,183)],fill=accent,width=2)
  draw.polygon([(120,183),(120,192),(130,187)],fill=accent)
 else:
  draw.line([(28+i*4,185+math.sin(i/4)*8) for i in range(51)],fill=accent,width=3)
 draw.text((128,217),title,font=label,fill=accent,anchor='mm')
 for locked in (False,True):
  image=ImageOps.grayscale(im).convert('RGB') if locked else im
  p=output/f'{name}{"-locked" if locked else ""}.jpg';image.save(p,quality=95)
  sheet.paste(image,(index*256,256 if locked else 0));inventory.append({'file':p.relative_to(root).as_posix(),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'dimensions':[256,256]})
review=root/'steam/achievements/next-build-2026-10-20';review.mkdir(exist_ok=True);sheet.save(review/'icon-review.jpg',quality=95)
(review/'ARTWORK.json').write_text(json.dumps({'mascotSource':data['source'],'mascotFrameSha256':hashlib.sha256(data['mascot'].encode()).hexdigest(),'origin':'Existing bundled owner-supplied mascot with original folder/wave terminal motifs. No website download or generative assets.','icons':inventory},indent=2)+'\n')
print('Prepared four256px icons using the canonical mascot; existing16 icon pairs untouched.')
