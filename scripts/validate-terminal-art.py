"""Decode and audit final art without touching saves or remote metadata."""
from pathlib import Path
import json,hashlib,subprocess
from PIL import Image,ImageChops
r=Path(__file__).resolve().parents[1];b=r/'steam/achievements/terminal-2026-10-29'
a=json.loads((b/'ARTWORK.json').read_text());rows=json.loads((r/'desktop/achievement-definitions.json').read_text())
ids=[x['id'] for x in rows];expected={i+s for i in ids for s in ['','-locked']}
assert len(ids)==18 and len(json.loads((r/'desktop/stat-definitions.json').read_text()))==13
assert {f.stem for f in (b/'steam').glob('*.jpg')}==expected
for directory,ext,size,fmt in [('steam','jpg',256,'JPEG'),('png','png',256,'PNG'),('masters','png',1024,'PNG')]:
 for name in expected:
  with Image.open(b/directory/f'{name}.{ext}') as im:im.load();assert im.size==(size,size) and im.format==fmt;assert im.mode=='RGB'
for id in ids:
 u=Image.open(b/'png'/f'{id}.png');l=Image.open(b/'png'/f'{id}-locked.png');assert ImageChops.difference(u,l).getbbox()
 for suffix in ['','-locked']:
  name=id+suffix+'.jpg';assert (r/'steam/achievements/icons'/name).read_bytes()==(b/'steam'/name).read_bytes()
  original=subprocess.check_output(['git','show',f'b9396eb:steam/achievements/icons/{name}'],cwd=r);assert original==(b/'rollback'/name).read_bytes()
assert len({hashlib.sha256((b/'steam'/f'{name}.jpg').read_bytes()).hexdigest() for name in expected})==36
for name,h in a['files'].items():assert hashlib.sha256((b/name).read_bytes()).hexdigest()==h,name
for file in ['desktop/achievement-definitions.json','desktop/stat-definitions.json','steam/achievements/definitions.tsv','steam/achievements/progress-links.tsv','desktop/discord-config.json','desktop/discord-presence.mjs']:
 assert (r/file).read_bytes()==subprocess.check_output(['git','show',f'b9396eb:{file}'],cwd=r),file
print('PASS: 36 JPEGs, 36 lossless PNGs, 36 1024px masters, original rollback, unique pairs, all manifest hashes; 18/13 triggers/stats/links and Discord unchanged')
