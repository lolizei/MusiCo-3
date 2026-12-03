/** Character scenes share the existing smoothed FFT and UI clock. Resize only
 * allocates storage; drawing reuses the depth/heat buffers and caller's grid. */
export class AsciiScenes {
 private depth = new Float32Array(0);
 private heat = new Float32Array(0);
 private nextHeat = new Float32Array(0);
 draw(mode:string,cells:string[],cols:number,rows:number,bass:number,energy:number,phase:number,levels:Float32Array,peaks:Float32Array) {
  const size=cols*rows;
  if(this.depth.length!==size){this.depth=new Float32Array(size);this.heat=new Float32Array(size);this.nextHeat=new Float32Array(size);}
  const glyphs=' .:-=+*#%@';
  if(mode==='tunnel'){
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const nx=(x-(cols-1)/2)/cols*2,ny=(y-(rows-1)/2)/rows*2;
    const radius=Math.max(.08,Math.sqrt(nx*nx+ny*ny));
    const ring=(1/radius+phase*15)%1;
    const spoke=Math.sin(Math.atan2(ny,nx)*8+phase*3);
    if(ring<.18||spoke>.96)cells[y*(cols+1)+x]=glyphs[Math.min(9,2+Math.floor((1-radius*.5)*energy*10+bass*2))];
   }
  }else if(mode==='city'){
   for(let x=0;x<cols;x++){
    const bin=Math.min(cols-1,Math.floor(Math.abs(x-(cols-1)/2)/5)*10),level=levels[bin];
    const height=Math.min(rows-1,Math.max(1,Math.round(level*rows)));
    const peakY=Math.max(0,rows-1-Math.round(peaks[bin]*(rows-1)));
    if(x%5!==4)cells[peakY*(cols+1)+x]='-';
    for(let y=rows-height;y<rows;y++)cells[y*(cols+1)+x]=x%5===4?' ':y===rows-height?'_':x%5===0?'|':(x+y+Math.floor(phase*8))%3===0?'#':'.';
   }
  }else if(mode==='donut'){
   this.depth.fill(0);
   const a=phase*4,b=phase*2,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   for(let j=0;j<48;j++)for(let i=0;i<96;i++){
    const theta=i/96*Math.PI*2,phi=j/48*Math.PI*2;
    const r=1.4+.55*Math.cos(phi),x=r*Math.cos(theta),y=r*Math.sin(theta),z=.55*Math.sin(phi);
    const yy=y*ca-z*sa,zz=y*sa+z*ca,xx=x*cb-yy*sb,yyy=x*sb+yy*cb;
    const depth=1/(4+zz),scale=.75+energy*.2;
    const sx=Math.round((cols-1)/2+xx*depth*Math.min(cols*.8,rows*2.4)*scale),sy=Math.round((rows-1)/2+yyy*depth*rows*1.2*scale);
    if(sx<0||sx>=cols||sy<0||sy>=rows)continue;
    const index=sy*cols+sx;
    if(depth>this.depth[index]){this.depth[index]=depth;cells[sy*(cols+1)+sx]=glyphs[Math.min(9,Math.max(1,Math.floor((Math.sin(phi+a)+Math.cos(theta-b)+2)*2.2)))];}
   }
  }else if(mode==='fire'){
   const power=Math.min(1,Math.sqrt(energy*2+bass)*1.5);
   for(let x=0;x<cols;x++)this.heat[(rows-1)*cols+x]=power*(.5+.5*Math.sin(x*.55+phase*30));
   this.nextHeat.fill(0);
   for(let y=0;y<rows-1;y++)for(let x=1;x<cols-1;x++){
    const below=(y+1)*cols+x;
    const value=Math.max(0,(this.heat[below-1]+this.heat[below]*2+this.heat[below+1])/4-.025);
    this.nextHeat[y*cols+x]=value;
    cells[y*(cols+1)+x]=glyphs[Math.min(9,Math.floor(value*10))];
   }
   for(let x=0;x<cols;x++)this.nextHeat[(rows-1)*cols+x]=this.heat[(rows-1)*cols+x];
   const old=this.heat;this.heat=this.nextHeat;this.nextHeat=old;
  }
 }
}
