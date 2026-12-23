const fs=require('fs');const {feature}=require('./tc/package/dist/topojson-client.js');
const w=JSON.parse(fs.readFileSync('package/countries-10m.json'));const uk=feature(w,w.objects.countries.geometries.find(g=>g.properties.name==='United Kingdom'));
const polys=uk.geometry.coordinates;const inR=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const land=(x,y)=>polys.some(p=>inR(p[0],x,y));
const s=fs.readFileSync('raw.txt','utf8').trim();const m={};let tot=0;s.split(';').forEach(t=>{const[a,b,n]=t.split(',').map(Number);m[a+','+b]=n;tot+=n});
const out=[];for(let a=248;a<=294;a++)for(let b=-25;b<=6;b++){let h=0;for(const dx of[-.33,0,.33])for(const dy of[-.33,0,.33])if(land((b+dx)/3,(a+dy)/5))h++;const n=m[a+','+b]||0;if(h>=4||n>0)out.push([a,b,n])}
fs.writeFileSync('cells.json',JSON.stringify(out));console.log(out.length,tot);
