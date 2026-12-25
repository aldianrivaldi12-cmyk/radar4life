(()=>{
document.querySelectorAll('.nav').forEach(e=>e.style.setProperty('display','none','important'));
const W={grow:(n)=>[...Array(n)].map((_,k)=>60+90*k/Math.max(1,n-1)),cut:n=>[...Array(n)].map((_,k)=>150-95*k/Math.max(1,n-1)),wave:n=>[...Array(n)].map((_,k)=>104+40*Math.sin(k*1.1+.6)),wide:n=>Array(n).fill(138),slim:n=>[...Array(n)].map((_,k)=>70)};
const ti=(h,text,act,col,o={})=>{if(!h)return;h.classList.add('ww');h.style.setProperty('font-size',(o.fs||38)+'px','important');h.style.setProperty('color',col,'important');h.style.setProperty('margin-bottom','14px','important');h.style.setProperty('--t',col);h.innerHTML=text.split(' ').map((w,wi)=>{const a=W[Array.isArray(act)?act[wi]:act](w.length);return '<span class="wd">'+[...w].map((c,k)=>{const sz=(Array.isArray(act)?act[wi]:act)=='cut'?`font-size:${(1.32-.6*k/Math.max(1,w.length-1)).toFixed(2)}em!important`:'font-size:1em!important;font-weight:900!important;color:inherit!important;font-family:inherit!important;letter-spacing:inherit!important';return `<i style="font-stretch:${a[k]|0}%;${sz}">${c}</i>`}).join('')+'</span>'}).join('')+(o.sm?`<span class="sm">${o.sm}</span>`:'')};
const fld=(e,f,c='')=>{if(!e)return;e.className+=' ff '+c;e.style.setProperty('--f',f);const b=document.createElement('span');b.className='fb';e.prepend(b)};
const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
const C={ink:'#16263f',forest:'#0f6a50',ochre:'#d09a37',clay:'#a9482b',plum:'#643550',sky:'#2f6680'};
const p=location.pathname;
const far=m=>m<.4?'#a9482b':m<1?'#643550':m<2.5?'#2f6680':'#0f6a50';
qa('.wy').forEach(w=>{const m=parseFloat(w.querySelector('.wyFar b')?.textContent);if(!isNaN(m))w.style.setProperty('--dc',far(m));w.style.setProperty('--pc',/Free/.test(w.querySelector('.wyFig')?.textContent||'')?'#0f6a50':'#16263f')});
if(p=='/'){
  ti(q('#twBest'),'Best offers',['wide','grow'],C.clay,{sm:'right now'});
  ti(q('#mkRow'),'Shops with offers on',['slim','slim','grow','slim'],C.sky,{fs:27});
  q('.hoTop').style.isolation='isolate';
  const S=q('.twHero section,.twShelf'),hero=q('.twHero'); const z=document.createElement('span'); hero.style.position='relative'; z.className='fz up'; z.style.cssText='--f:#f0dcd0;top:-14px;bottom:-14px'; hero.prepend(z);
  const d=q('.rxDisc'); const y=document.createElement('span'); y.className='fz up'; y.style.cssText='--f:#cfe0e8;top:-30px;bottom:-460px;border-radius:50% 50% 0 0/60px 60px 0 0'; d.prepend(y);
  const sec=q('.ho').children; const td=[...sec].find(e=>/Today in/.test(e.querySelector('h2')?.textContent||'')); fld(td,'#dfe9da','up'); ti(td.querySelector('h2'),'Today in London',['grow','slim','slim'],C.forest);
  const tb=q('.thBy'); fld(tb,'#f1e4c6','up'); ti(tb.querySelector('h2'),'By topic',['wide','wave'],C.plum);
}else if(p=='/radar'){
  const g=qa('.nyGroup'),n=g.map(e=>(e.querySelector('h2').textContent.match(/\d+/)||[''])[0]);
  fld(g[0],'#e6efe0','up');ti(g[0].querySelector('h2'),'On now',['wide','grow'],C.forest,{sm:n[0]});
  fld(g[1],'#d5e4ea','up');ti(g[1].querySelector('h2'),'Coming up',['slim','grow'],C.sky,{sm:n[1]});
  fld(g[2],'#f0e3c8','up');ti(g[2].querySelector('h2'),'Always free',['slim','wide'],C.clay,{sm:n[2]+' to visit'});
}else{
  const s=qa('.svShelf'),k=[['Biggest cuts',['wide','cut'],C.plum,'#eedbd2'],['Fashion','slim',C.clay,'#f3e2d8'],['Home','wide',C.forest,'#dfe9da'],['Beauty','wave',C.sky,'#d5e4ea']];
  s.forEach((e,i)=>{if(!k[i])return;fld(e,k[i][3],'up');ti(e.querySelector('h2'),k[i][0],k[i][1],k[i][2])});
}
document.querySelectorAll('.ww .wd').forEach(e=>{for(const [k,v] of [['font-size','1em'],['color','inherit'],['font-family','inherit']])e.style.setProperty(k,v,'important')});document.querySelectorAll('body *').forEach(e=>{const c=getComputedStyle(e);if(c.position=='fixed'&&e.getBoundingClientRect().top>300)e.style.setProperty('display','none','important')});const st=document.createElement('style');st.textContent='body::after,html body::after,#root::after,.app::after{display:none!important}';document.head.append(st);return [...document.querySelectorAll('.ww')].map(h=>h.textContent+getComputedStyle(h).fontSize+'/'+getComputedStyle(h.querySelector('i')).fontSize).join('|')})()
