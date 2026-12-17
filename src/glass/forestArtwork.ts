// Original, self-contained vector artwork. No external images or requests.
// The browser rasterizes this static SVG image; the Charles engine redraws the same pixels.
let seed = 71942
function random() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
const n = (v:number) => Math.round(v*10)/10
const pick = <T,>(a:T[]) => a[Math.floor(random()*a.length)]
const defs = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#153c32"/><stop offset=".47" stop-color="#648870"/><stop offset="1" stop-color="#142b23"/></linearGradient>
<radialGradient id="light" cx=".65" cy=".27" r=".62"><stop stop-color="#e2edaa" stop-opacity=".94"/><stop offset=".33" stop-color="#94bb80" stop-opacity=".66"/><stop offset="1" stop-color="#193a2d" stop-opacity="0"/></radialGradient>
<linearGradient id="floor" x1=".55" y1="0" x2=".5" y2="1"><stop stop-color="#4d7653"/><stop offset="1" stop-color="#0b241d"/></linearGradient>
<linearGradient id="trunk"><stop stop-color="#0b211c"/><stop offset=".44" stop-color="#214234"/><stop offset=".77" stop-color="#476044"/><stop offset="1" stop-color="#142b22"/></linearGradient>
<radialGradient id="vignette"><stop offset=".37" stop-color="#0b211a" stop-opacity="0"/><stop offset="1" stop-color="#071d18" stop-opacity=".68"/></radialGradient>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".47" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
</defs>`
function tree(x:number,y:number,w:number,c:string,lean:number) {
 const top=x+lean
 return `<path d="M${n(x-w*1.75)} ${y} Q${n(x-w*.4)} ${n(y-95)} ${n(x-w*.26)} ${n(y-210)} L${n(top-w*.39)} -40 L${n(top+w*.40)} -40 Q${n(x+w*.9)} ${n(y-180)} ${n(x+w*.6)} ${n(y-75)} L${n(x+w*1.5)} ${y} Z" fill="${c}"/>`
}
function foliage(cx:number,cy:number,spread:number,colors:string[],count:number) {
 let s=''
 for(let i=0;i<count;i++){
  const a=random()*Math.PI*2,r=Math.sqrt(random())*spread,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.55,rx=9+random()*22,ry=4+random()*12
  s+=`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" transform="rotate(${n(random()*150-75)} ${n(x)} ${n(y)})" fill="${pick(colors)}" opacity="${n(.48+random()*.48)}"/>`
 }
 return s
}
function fern(x:number,y:number,scale:number,angle:number,color:string){
 let s=`<g transform="translate(${n(x)} ${n(y)}) rotate(${angle}) scale(${n(scale)})" fill="${color}" stroke="${color}"><path d="M0 0 Q-3 -53 17 -116" fill="none" stroke-width="2"/>`
 for(let i=0;i<10;i++){
  const yy=-8-i*9,xx=i*i*.16,ww=30*(1-i/13)
  s+=`<path d="M${n(xx)} ${yy} Q${n(xx-ww)} ${yy-14} ${n(xx-ww-6)} ${yy-25} Q${n(xx-ww*.35)} ${yy-26} ${n(xx)} ${yy-4}Z M${n(xx)} ${yy} Q${n(xx+ww)} ${yy-9} ${n(xx+ww+8)} ${yy-24} Q${n(xx+ww*.32)} ${yy-25} ${n(xx)} ${yy-4}Z" stroke="none"/>`
 }
 return s+'</g>'
}
let art=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1050" viewBox="0 0 1200 1050">${defs}<rect width="1200" height="1050" fill="url(#sky)"/><rect width="1200" height="1050" fill="url(#light)"/>`
for(let i=0;i<32;i++){
 const x=10+i*39+(random()-.5)*29
 art+=tree(x,730+random()*90,6+random()*14,pick(['#5e8465','#6c9270','#557c60','#8da582']), (random()-.5)*95)
}
art+='<path d="M0 770Q250 670 400 755T850 735Q1040 675 1200 760V1050H0Z" fill="url(#floor)"/>'
for(let i=0;i<16;i++){
 const x=-15+i*79+(random()-.5)*37
 art+=tree(x,835+random()*140,13+random()*27,pick(['#254b36','#35593e','#49694b','#284b38']), (random()-.5)*140)
}
art+='<g opacity=".17" fill="#e0eda2"><path d="M770 -10L835 -10L465 850L300 850Z"/><path d="M910 -10L934 -10L725 810L640 810Z"/></g>'
for(let i=0;i<16;i++) art+=foliage(i*85-40,100+random()*100,135,['#1d4832','#2c583a','#416e45','#649052','#7da35f'],24)
for(const [x,y,w,l] of [[70,1050,79,-30],[245,1050,46,-68],[1060,1050,68,42],[1195,1050,78,-30]]){
 art+=tree(x,y,w,'url(#trunk)',l)
 art+=`<path d="M${x} 530 Q${x+(x<600?90:-90)} 280 ${x+(x<600?265:-265)} 134" fill="none" stroke="#173a2b" stroke-width="22" stroke-linecap="round"/>`
}
for(let i=0;i<13;i++) {
 const x=i*103-30
 art+=foliage(x,30+random()*85,135,['#102e23','#19402b','#28533a','#396c3f','#527d44'],28)
}
for(let i=0;i<22;i++){
 const x=i*58-20,yy=970+random()*100
 art+=fern(x,yy,1.15+random()*1.5,(random()-.5)*105,pick(['#153c2b','#204e33','#32623d','#426e43','#5c8650']))
}
art+='<rect width="1200" height="1050" fill="url(#vignette)"/><rect width="1200" height="1050" filter="url(#grain)" opacity=".065" style="mix-blend-mode:soft-light"/><g fill="#f3fae9" font-family="Arial, Helvetica, sans-serif" font-size="142" font-weight="700" letter-spacing="-8"><text x="100" y="345">Rooted</text><text x="100" y="482">in green.</text></g></svg>'
export const forestImage = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art)
