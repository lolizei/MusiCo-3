import { chromium } from '@playwright/test';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';

// Original vector artwork. These graphics are branding, not app screenshots.
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'release/steam-media/artwork');
const sources = path.join(root, 'steam/store-page/artwork');
await mkdir(output, { recursive: true });
await mkdir(sources, { recursive: true });
const assets = [
  ['header-capsule', 920, 430], ['small-capsule', 462, 174],
  ['main-capsule', 1232, 706], ['vertical-capsule', 748, 896],
  ['library-capsule', 600, 900], ['library-header', 920, 430],
  ['library-hero', 3840, 1240], ['library-logo', 1280, 720],
  ['shortcut-icon', 512, 512], ['shortcut-256-icon', 256, 256], ['app-icon', 184, 184],
];
const rect = (x,y,w,h,fill,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
function artwork(name, w, h) {
  const logo = name === 'library-logo';
  const icon = name.endsWith('icon');
  const hero = name === 'library-hero';
  // Keep the hero purely abstract. Terminal frames and bar clusters can be
  // mistaken for lettering by Steam's automated artwork validation.
  if (hero) {
    const ribbons = Array.from({ length: 9 }, (_, row) => {
      const wave = Array.from({ length: 240 }, (_, i) => {
        const x = i / 239 * w;
        const y = h * (.40 + row * .035) + h * .17 * Math.sin(i * .025 + row * .23);
        return `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`;
      }).join(' ');
      return `<path d="${wave}" fill="none" stroke="#87ffac" stroke-width="${3 + row}" opacity="${.10 + row * .018}"/>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="bg"><stop stop-color="#183c2c"/><stop offset="1" stop-color="#030907"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#bg)"/>${ribbons}</svg>`;
  }
  const tall = h > w && !icon;
  const small = name === 'small-capsule';
  const s = Math.min(w / 920, h / 430);
  let parts = [];
  if (!logo) {
    parts.push(rect(0,0,w,h,'url(#bg)'));
    for (let y=0;y<h;y+=Math.max(3,4*s)) parts.push(rect(0,y,w,1,'#87ffac','opacity=".025"'));
    const margin = Math.max(9, 18*s);
    parts.push(rect(margin,margin,w-2*margin,h-2*margin,'none',`stroke="#407b55" stroke-width="${Math.max(1,s)}"`));
    if (!icon) {
      const count = small ? 30 : 64;
      const bw = w*.86/count;
      for(let i=0;i<count;i++) {
        const bh=h*(.02 + .15*(.5+.5*Math.sin(i*1.47))*(.65+.35*Math.cos(i*.33)));
        parts.push(rect(w*.07+i*bw,h*.87-bh,bw*.64,bh,'#83ffac',`opacity="${.18+.22*(i%5)/4}"`));
      }
      const cy = hero ? h*.50 : tall ? h*.68 : h*.73;
      const amp = hero ? h*.20 : h*.045;
      const wave = Array.from({length:300},(_,i)=>{
        const x=w*.08+i/299*w*.84;
        return `${i?'L':'M'}${x.toFixed(2)},${(cy+amp*Math.sin(i*.10)*Math.sin(i*.017)).toFixed(2)}`;
      }).join(' ');
      parts.push(`<path d="${wave}" fill="none" stroke="#89ffb2" stroke-width="${Math.max(1.2,2*s)}" opacity=".65"/>`);
    }
  }
  const text=(txt,x,y,size,color='#baffcf',extra='')=>`<text x="${x}" y="${y}" font-family="Consolas, monospace" font-weight="700" font-size="${size}" fill="${color}" ${extra}>${txt}</text>`;
  if (icon) {
    const z=w/512;
    parts.push(`<g transform="scale(${z})"><path d="M100 164 L176 236 L100 308" fill="none" stroke="#baffcf" stroke-width="30" stroke-linecap="square"/><path d="M272 144 L380 124 L380 308 M272 144 L272 330" fill="none" stroke="#87ffac" stroke-width="22"/><ellipse cx="245" cy="337" rx="38" ry="27" fill="#87ffac"/><ellipse cx="353" cy="315" rx="38" ry="27" fill="#87ffac"/></g>`);
  } else if (logo) {
    parts.push(text('MusiCo:3',w*.5,h*.53,190,'#baffcf','text-anchor="middle"'));
    parts.push(text('Code for Music',w*.5,h*.72,62,'#87ffac','text-anchor="middle"'));
  } else if (!hero) {
    const titleSize = tall ? w*.16 : small ? 58 : 114*s;
    const tx = w*.5;
    const ty = tall ? h*.37 : small ? h*.55 : h*.48;
    parts.push(text('MusiCo:3',tx,ty,titleSize,'#baffcf','text-anchor="middle"'));
    parts.push(text('Code for Music',tx,ty+titleSize*.61,tall ? w*.053 : small ? 22 : 38*s,'#87ffac','text-anchor="middle"'));
    if (!small) {
      const catSize = tall ? w*.052 : 22*s;
      const catY = tall ? h*.61 : h*.20;
      parts.push(text('/\\_/\\',tx,catY,catSize,'#7eb591','text-anchor="middle"'));
      parts.push(text('( o.o )',tx,catY+catSize*1.2,catSize,'#7eb591','text-anchor="middle"'));
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="bg"><stop stop-color="#142b20"/><stop offset="1" stop-color="#050b08"/></radialGradient></defs>${parts.join('')}</svg>`;
}
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for(const [name,w,h] of assets) {
    const svg=artwork(name,w,h);
    await writeFile(path.join(sources,`${name}.svg`),svg);
    await page.setViewportSize({width:w,height:h});
    await page.setContent(`<style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style>${svg}`);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(output,`${name}.png`),omitBackground:true});
    if (name === 'app-icon') await page.screenshot({path:path.join(output,'app-icon.jpg'),type:'jpeg',quality:95});
    if (!name.endsWith('icon')) {
      await mkdir(path.join(output,'store-library'),{recursive:true});
      await copyFile(path.join(output,`${name}.png`),path.join(output,'store-library',`${name}.png`));
    }
    console.log(`${name}: ${w} x ${h}`);
  }
  await page.setViewportSize({width:1180,height:990});
  const images=assets.filter(([name])=>!name.endsWith('icon')).map(([name])=>`<figure><img src="data:image/svg+xml;base64,${Buffer.from(artwork(name, ...assets.find(a=>a[0]===name).slice(1))).toString('base64')}"><figcaption>${name}</figcaption></figure>`).join('');
  await page.setContent(`<style>body{background:#131815;color:#bccebf;font:14px monospace;display:grid;grid-template-columns:repeat(4,1fr);gap:15px;margin:20px}figure{margin:0}img{width:270px;height:395px;object-fit:contain;background:#080e0b}figcaption{padding:10px}</style>${images}`);
  await page.screenshot({path:path.join(output,'artwork-review.png')});
} finally { await browser.close(); }
await writeFile(path.join(output,'README.md'),`# Steam branding artwork\n\nOriginal SVG artwork; rendered PNG exports. Branding only, never substitute these for app screenshots. Editable sources: steam/store-page/artwork. Regenerate with node scripts/steam-artwork.mjs.\n\nUpload the four *-capsule PNGs to the matching store fields, and the library-* PNGs to library fields. Shortcut icon is 512 x 512 PNG; Steam can generate ICO and App Icon from it. The 184 x 184 app icon is also supplied. Do not upload artwork-review.png.\n\nPublication is pending; this folder alone does not make the store page public.\n`);
