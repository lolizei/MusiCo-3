import type { AsciiRenderer, VisualizerMode } from './render';
/** Paint only on the UI animation loop. No new audio connection or callback. */
export function drawAudio(ctx:CanvasRenderingContext2D, mode:VisualizerMode, renderer:AsciiRenderer, wave:Float32Array, columns:number, width:number,height:number) {
 const center=height/2, count=Math.min(160,columns), padding=12;
 ctx.save();ctx.strokeStyle=ctx.fillStyle;
 ctx.globalAlpha=.14;ctx.lineWidth=1;
 for(let y=1;y<4;y++){ctx.beginPath();ctx.moveTo(padding,height*y/4);ctx.lineTo(width-padding,height*y/4);ctx.stroke();}
 ctx.globalAlpha=.9;
 if(mode==='orbit'){
  let peak=.01;for(let i=0;i<wave.length;i++)peak=Math.max(peak,Math.abs(wave[i]));
  const gain=Math.min(24,.8/peak), radius=Math.min(height*.32,width*.2);
  ctx.lineWidth=1.6;ctx.shadowColor=String(ctx.fillStyle);ctx.shadowBlur=4;ctx.beginPath();
  for(let i=0;i<=256;i++){const angle=i/256*Math.PI*2-Math.PI/2;const r=radius+wave[(i%256)*4]*gain*height*.13;const x=width/2+Math.cos(angle)*r,y=center+Math.sin(angle)*r;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();ctx.stroke();
 }else if(mode==='stars'){
  let energy=0;for(let i=0;i<count;i++)energy+=renderer.levels[i];energy/=Math.max(1,count);
  const extent=Math.min(height*.44,width*.2), aspect=Math.min(3,width/height);
  for(let i=0;i<64;i++){const angle=i*2.399963;const phase=(i/64+(energy>.015?renderer.motion:0))%1;const r=phase*extent,x=width/2+Math.cos(angle)*r*aspect,y=center+Math.sin(angle)*r;ctx.globalAlpha=.15+phase*.75;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(angle)*(1+energy*8),y+Math.sin(angle)*(1+energy*8));ctx.stroke();}
 }else if(mode==='scope'){
  let peak=.005, peakAt=0;for(let i=0;i<wave.length;i++){const value=Math.abs(wave[i]);if(value>peak){peak=value;peakAt=i;}}
  const gain=Math.min(24,.85/peak), points=Math.min(512,wave.length);
  let offset=Math.min(wave.length-points,Math.max(0,peakAt-points/2));
  for(let i=offset;i<Math.min(wave.length-points,offset+points);i++)if(wave[i]<=0&&wave[i+1]>0){offset=i;break;}
  ctx.lineWidth=1.8;ctx.shadowColor=String(ctx.fillStyle);ctx.shadowBlur=4;ctx.beginPath();
  for(let i=0;i<points;i++){const x=padding+i/(points-1)*(width-padding*2),y=center-wave[offset+i]*gain*(height*.42);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
  ctx.stroke();
 }else{
  const span=Math.min(width-padding*2,count*9),start=(width-span)/2,step=span/count;
  for(let i=0;i<count;i++){
   const bin=Math.min(count-1,Math.floor(Math.abs(i-(count-1)/2)*2));
   const size=Math.max(1,renderer.levels[bin]*height*.4);
   ctx.globalAlpha=.35+.65*renderer.levels[bin];ctx.fillRect(start+i*step,center-size,Math.max(1,step-2),size*2);
   const peakSize=renderer.peaks[bin]*height*.4;
   if(peakSize>2){ctx.globalAlpha=.7;ctx.fillRect(start+i*step,center-peakSize,Math.max(1,step-2),1);ctx.fillRect(start+i*step,center+peakSize,Math.max(1,step-2),1);}
  }
 }
 ctx.restore();
}
