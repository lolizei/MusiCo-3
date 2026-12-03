"""Original MusiCo terminal fragments. Pillow raster and editable SVG from one geometry.
Run with --prototype for initial family review; no changes to active icons.
"""
from pathlib import Path
import json,math,hashlib,sys,io
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'steam/achievements/terminal-2026-10-29'
ROWS=json.loads((ROOT/'desktop/achievement-definitions.json').read_text())
S=4
class Canvas:
 def __init__(self,accent,locked):
  self.locked=locked;self.fg='#8D939B' if locked else '#E6E6E6';self.ac='#A1A7AE' if locked else accent;self.dim='#393D42' if locked else '#777777';self.bg='#0C0C0C'
  self.image=Image.new('RGB',(256*S,256*S),self.bg);self.draw=ImageDraw.Draw(self.image);self.svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 256 256"><rect width="256" height="256" fill="{self.bg}"/>']
 def rect(self,x,y,w,h,color=None,fill=None,stroke=7):
  color=color or self.fg;box=(x*S,y*S,(x+w)*S,(y+h)*S)
  self.draw.rectangle(box,fill=fill,outline=color,width=round(stroke*S));self.svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill or "none"}" stroke="{color}" stroke-width="{stroke}"/>')
 def line(self,points,color=None,width=8):
  color=color or self.fg;self.draw.line([(round(x*S),round(y*S)) for x,y in points],fill=color,width=round(width*S),joint='curve');self.svg.append(f'<polyline points="'+ ' '.join(f'{x:.2f},{y:.2f}' for x,y in points)+f'" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="square" stroke-linejoin="miter"/>')
 def poly(self,points,color=None,filled=False,width=8):
  color=color or self.ac
  if filled and not self.locked:
   self.draw.polygon([(x*S,y*S) for x,y in points],fill=color);self.svg.append('<polygon points="'+' '.join(f'{x},{y}' for x,y in points)+f'" fill="{color}"/>')
  else:self.line(points+[points[0]],color,width)
 def circle(self,x,y,r,color=None,fill=False,width=7):
  color=color or self.fg;actual=color if fill and not self.locked else None
  self.draw.ellipse(((x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S),fill=actual,outline=color,width=round(width*S));self.svg.append(f'<circle cx="{x}" cy="{y}" r="{r}" stroke="{color}" stroke-width="{width}" fill="{actual or "none"}"/>')
 def arc(self,x,y,r,start,end,color=None,width=7):
  self.line([(x+r*math.cos(t),y+r*math.sin(t)) for t in [math.radians(start+(end-start)*i/64) for i in range(65)]],color,width)
 def block(self,x,y,w,h):self.rect(x,y,w,h,self.ac,None if self.locked else self.ac,4)
 def finish(self,name):
  for folder in ['svg','masters','png','steam','bulk-png']:(BASE/folder).mkdir(parents=True,exist_ok=True)
  (BASE/'svg'/f'{name}.svg').write_text(''.join(self.svg)+'</svg>')
  self.image.save(BASE/'masters'/f'{name}.png')
  small=self.image.resize((256,256),Image.Resampling.LANCZOS);small.save(BASE/'png'/f'{name}.png');small.save(BASE/'steam'/f'{name}.jpg',quality=96,subsampling=0)
  api=name.removesuffix('-locked');state='UNACHIEVED' if self.locked else 'ACHIEVED';small.save(BASE/'bulk-png'/f'{api}_{state}.png')

def frame(c):
 c.rect(15,20,226,218,c.dim,stroke=2);c.rect(21,26,214,206,c.dim,stroke=1)
 c.rect(40,14,46,20,c.bg,c.bg,0)
 c.line([(42,18),(50,24),(42,30)],c.ac,3);c.line([(61,30),(74,30)],c.ac,3)
 c.line([(209,14),(209,34)],c.dim,2)
 c.rect(107,225,42,14,c.bg,c.bg,0);c.rect(113,226,30,7,c.ac,None if c.locked else c.ac,2)

def wave(c,x,y,w,h,index=0,width=5):
 if index%3==0:pts=[(x+w*i/24,y+h*.5-h*.4*math.sin(i/24*math.pi*2)) for i in range(25)]
 elif index%3==1:pts=[(x,y+h*.75),(x+w*.3,y+h*.75),(x+w*.3,y+h*.2),(x+w*.7,y+h*.2),(x+w*.7,y+h*.75),(x+w,y+h*.75)]
 else:pts=[(x,y+h*.7),(x+w*.45,y+h*.2),(x+w*.45,y+h*.8),(x+w,y+h*.3)]
 c.line(pts,c.ac,width)

def symbol(c,id):
 a=c.ac;f=c.fg;d=c.dim
 if id=='NEW_LOOK':
  for i,col in enumerate(['#E6E6E6','#9DF7C0','#FFAFD7']):
   x=47+i*46;y=67+i*21;c.rect(x,y,64,98,f,c.bg,7);c.rect(x+10,y+12,44,25,a if c.locked else col,None if c.locked else col,4);c.line([(x+14,y+54),(x+48,y+54)],d,5)
  c.poly([(74,152),(74,190),(87,179),(99,195),(108,188),(97,173),(113,171)],a,True,5)
 elif id=='TERMINAL_FRIEND':
  c.line([(57,111),(54,65),(91,91),(165,91),(202,65),(199,111),(199,170),(179,192),(77,192),(57,170),(57,111)],f,8)
  c.line([(47,123),(38,123),(38,158),(48,158)],a,8);c.line([(209,123),(218,123),(218,158),(208,158)],a,8)
  c.rect(83,122,15,15,a,None if c.locked else a,5);c.rect(158,122,15,15,a,None if c.locked else a,5)
  c.line([(112,157),(120,166),(128,158),(136,166),(144,157)],a,6)
 elif id=='GUIDE':
  c.line([(128,89),(107,78),(51,78),(51,178),(106,178),(128,190),(150,178),(205,178),(205,78),(150,78),(128,89),(128,190)],f,7)
  c.line([(74,104),(103,104),(103,123),(84,123),(84,137)],a,7);c.block(80,149,8,8)
  for y,w in [(105,34),(128,25),(151,34)]:c.line([(151,y),(151+w,y)],d,5)
 elif id=='FIRST_SONG':
  c.line([(57,63),(177,63),(199,85),(199,195),(57,195),(57,63)],f,8);c.rect(82,63,73,41,d,stroke=6);c.rect(90,136,76,59,d,stroke=5);c.poly([(115,145),(115,181),(146,163)],a,True,6)
 elif id=='FIRST_RECORDING':
  c.rect(47,78,162,115,f,stroke=8)
  for x in [89,167]:c.circle(x,119,26,a,width=7);c.circle(x,119,5,a,True,width=3)
  c.line([(89,145),(106,171),(150,171),(167,145)],f,7)
  c.line([(55,64),(89,64)],a,7)
 elif id=='FIRST_EXPORT':
  c.line([(57,73),(57,193),(168,193),(168,162)],f,8);wave(c,75,135,76,31,0,6)
  c.line([(108,126),(192,63),(192,105)],a,9);c.line([(150,63),(192,63)],a,9)
 elif id=='PIANO':
  c.rect(47,151,162,44,f,stroke=7)
  for x in [79,111,143,175]:c.line([(x,154),(x,193)],f,4)
  for x in [69,101,165]:c.rect(x,153,12,22,c.bg,c.bg,0)
  for y in [73,99,125]:c.line([(47,y),(209,y)],d,2)
  c.block(55,111,42,13);c.block(104,85,36,13);c.block(148,59,50,13)
 elif id=='MATH':
  c.line([(49,62),(49,191),(209,191)],d,5)
  pts=[(62+i*5,160-80*math.sin(i/27*math.pi)) for i in range(28)];c.line(pts,a,8)
  for x,y in [pts[0],pts[13],pts[-1]]:c.rect(x-7,y-7,14,14,f,c.bg,5)
 elif id.startswith('SOUNDS_'):
  n=int(id.split('_')[1]);coords={3:[(48,108),(105,108),(162,108)],5:[(77,81),(134,81),(48,137),(105,137),(162,137)],9:[(48+x*57,57+y*51) for y in range(3) for x in range(3)]}[n]
  for i,(x,y) in enumerate(coords):c.rect(x,y,46,44,f,stroke=4);wave(c,x+8,y+12,30,20,i,4)
  c.line([(62,206),(194,206)],d,3)
 elif id.startswith('SNIPPETS_'):
  groups=[(73,70,110,100)] if id=='SNIPPETS_5' else [(48+x*86,67+y*76,70,55) for y in range(2) for x in range(2)]
  for x,y,w,h in groups:
   for i in range(4,-1,-1):
    offset=i*6;c.line([(x+offset,y+offset+h),(x+offset+w,y+offset+h),(x+offset+w,y+offset),(x+offset,y+offset)],d if i else f,4)
   c.line([(x+15,y+18),(x+25,y+27),(x+15,y+36)],a,5);c.line([(x+35,y+36),(x+w-12,y+36)],a,4)
 elif id.startswith('HOURS_'):
  n={'HOURS_1':1,'HOURS_10':2,'HOURS_50':3}[id];c.circle(128,132,42,f,width=7);c.line([(128,103),(128,132),(148,144)],a,8)
  for ring in range(n-1):c.arc(128,132,58+ring*18,-155,135,a,5)
  ticks=4 if n==1 else 8 if n==2 else 12
  for i in range(ticks):
   t=i*math.pi*2/ticks;r=59 if n==1 else 83 if n==2 else 94
   c.line([(128+r*math.cos(t),132+r*math.sin(t)),(128+(r+8)*math.cos(t),132+(r+8)*math.sin(t))],a,5)
  if n==3:
   for x,y in [(53,87),(202,177)]:c.rect(x-5,y-5,10,10,a,None if c.locked else a,3)
 elif id=='RETURN_TO_PROJECT':
  c.line([(47,99),(47,188),(202,188),(202,104),(123,104),(105,85),(47,85),(47,99)],f,7)
  c.arc(128,132,43,-25,240,a,8);c.line([(101,93),(105,114),(83,111)],a,8)
 elif id=='MATH_TO_MUSIC':
  c.line([(48,157),(65,157),(81,83),(99,147),(118,116),(133,116)],f,8)
  c.line([(128,99),(145,116),(128,133)],a,7)
  for x,y,w in [(154,78,49),(164,112,39),(151,146,52)]:c.block(x,y,w,14)
  c.line([(147,177),(207,177)],d,3)
 else:raise ValueError(id)

def render(ids):
 for row in ROWS:
  id=row['id']
  if id not in ids:continue
  accent='#9DF7C0' if id.startswith('SOUNDS') else '#FFAFD7' if id.startswith('SNIPPETS') or id=='TERMINAL_FRIEND' else '#FFE699' if id.startswith('HOURS') else '#92CFFF'
  for locked in [False,True]:
   c=Canvas(accent,locked);frame(c);symbol(c,id);c.finish(id+('-locked' if locked else ''))

def sheet(ids,size,name):
 font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
 cols=3;cw=240;ch=size+58;rows=math.ceil(len(ids)/cols)
 im=Image.new('RGB',(cols*cw,rows*ch),'#151719');d=ImageDraw.Draw(im)
 for i,id in enumerate(ids):
  x=i%cols*cw;y=i//cols*ch;d.text((x+12,y+8),id,font=font,fill='#D1D7DD')
  for j,suffix in enumerate(['','-locked']):
   p=Image.open(BASE/'png'/f'{id}{suffix}.png').resize((size,size),Image.Resampling.LANCZOS);im.paste(p,(x+14+j*113,y+30));d.text((x+14+j*113,y+size+33),'UNLOCKED' if not suffix else 'DORMANT',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',10),fill='#AAAAAA')
 im.save(BASE/name)

ids=['NEW_LOOK','TERMINAL_FRIEND','PIANO','SOUNDS_3','SOUNDS_5','SOUNDS_9'] if '--prototype' in sys.argv else [r['id'] for r in ROWS]
render(ids);sheet(ids,96,'prototype.png' if '--prototype' in sys.argv else 'contact-sheet.png');sheet(ids,32,'prototype-32px.png' if '--prototype' in sys.argv else 'small-size-32px.png')
if '--prototype' not in sys.argv:
 sheet(ids,64,'small-size-64px.png')
 manifest={'version':1,'design':'MusiCo terminal fragments','applicationId':5067350,'achievements':18,'stats':13,'generatedWith':'scripts/achievement-terminal-art.py; Pillow; editable SVG','sourceRevision':__import__('subprocess').check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'files':{}}
 for directory in ['svg','masters','png','steam','bulk-png','rollback']:
  for file in sorted((BASE/directory).iterdir()):manifest['files'][str(file.relative_to(BASE))]=hashlib.sha256(file.read_bytes()).hexdigest()
 (BASE/'ARTWORK.json').write_text(json.dumps(manifest,indent=2)+'\n')
 print('Rendered and hashed 18 original icon pairs; active icons not changed by this script.')
