import base64,glob,os,sys,html,time
from PIL import Image
import io
R='/home/claude/radar4life/'
b=lambda p,m:'data:%s;base64,%s'%(m,base64.b64encode(open(p,'rb').read()).decode())
AR=b('/tmp/pn/node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2','font/woff2')
BR=b(glob.glob(R+'node_modules/@fontsource-variable/bricolage-grotesque/files/*latin-standard-normal.woff2')[0] if glob.glob(R+'node_modules/@fontsource-variable/bricolage-grotesque/files/*latin-standard-normal.woff2') else sorted(glob.glob(R+'node_modules/@fontsource-variable/bricolage-grotesque/files/*latin-wght-normal.woff2'))[0],'font/woff2')
LOGO=b(R+'public/icon-192.png','image/png')
PH=sorted(glob.glob(R+'public/photos/*.jpg'))
def cut(n):
    i=Image.open(R+f'public/people/{n}.jpg').convert('RGB'); m=Image.open(R+f'public/people/{n}-m.png').convert('L').resize(i.size); i.putalpha(m); o=io.BytesIO(); i.save(o,'PNG'); return 'data:image/png;base64,'+base64.b64encode(o.getvalue()).decode()
INK,FOR,MINT,GOLD,PALE='#0b1626','#006c4d','#8fe3c4','#e3b04b','#eef3f0'
CSS='''@font-face{font-family:P;src:url(%s);font-weight:100 900;font-stretch:62%% 125%%}@font-face{font-family:B;src:url(%s);font-weight:200 800}
*{box-sizing:border-box;margin:0}body{width:1000px;height:1500px;overflow:hidden;font-family:B,sans-serif;color:#0b1626;position:relative;background:var(--bg)}
.p{font-family:P;font-weight:900;font-stretch:62%%;text-transform:uppercase;line-height:.86;letter-spacing:-.012em}
.top{position:absolute;left:52px;top:44px;display:flex;align-items:center;gap:14px;font-weight:700;font-size:32px;color:var(--fg);z-index:5}.top img{width:56px;height:56px;border-radius:15px}
.end{position:absolute;left:52px;bottom:44px;height:84px;padding:0 40px;border-radius:42px;background:var(--btn);color:var(--btx);font-weight:700;font-size:38px;display:flex;align-items:center}
.note{position:absolute;left:440px;right:150px;bottom:46px;height:80px;display:flex;align-items:center;font-size:25px;line-height:1.22;color:var(--fg);opacity:.86}
.rings{position:absolute;left:-150px;width:1300px;height:1300px;top:var(--rt,60px)}.rings circle{fill:none;stroke:var(--fg);stroke-width:2;opacity:.13}
.fit+.fit{margin-top:.05em}.fit{display:block;white-space:nowrap;transform-origin:0 0}
.w{position:absolute;left:52px;width:896px;color:var(--word)}
.cut{position:absolute;z-index:3;filter:drop-shadow(0 26px 26px rgba(0,0,0,.28))}
.panel{position:absolute;left:36px;right:36px;border-radius:46px;background:#fff;color:#0b1626;padding:44px 48px;z-index:4;box-shadow:0 20px 50px rgba(0,0,0,.18)}
.panel h2{font-size:52px;line-height:1.08;font-weight:750;letter-spacing:-.02em}.fx{list-style:none;padding:0;margin-top:24px}.fx li{font-size:34px;line-height:1.26;padding:9px 0 9px 58px;position:relative;font-weight:500}
.fx li:before{content:"";position:absolute;left:0;top:13px;width:38px;height:38px;border-radius:50%%;background:var(--dot) url("data:image/svg+xml,%%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%%3E%%3Cpath d='m6 12.500 4 4 8-9'/%%3E%%3C/svg%%3E") center/26px no-repeat}
.pic{position:absolute;left:28px;top:28px;width:944px;height:var(--ph,690px);border-radius:44px;background-size:cover;background-position:var(--pos,center)}
.tag{position:absolute;z-index:4;background:var(--tg,#e3b04b);color:var(--tt,#0b1626);border-radius:34px;padding:16px 30px 20px;font-size:104px;transform:rotate(-4deg);box-shadow:0 16px 34px rgba(0,0,0,.25)}
.chip{position:absolute;left:52px;top:50px;background:#fff;border-radius:40px;padding:9px 26px 9px 10px;display:flex;align-items:center;gap:12px;font-weight:700;font-size:30px;z-index:5}.chip img{width:52px;height:52px;border-radius:14px}
.body{position:absolute;left:52px;right:52px}
.list{position:absolute;left:36px;right:36px;background:#fff;border-radius:46px;padding:14px 40px;color:#0b1626}.list div{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:20px;border-top:2px solid #e3e9e6}.list div:first-child{border:0}
.list i{font-style:normal;font-family:P;font-weight:900;font-stretch:62%%;font-size:46px;color:var(--dot);text-align:center}.list b{display:block;font-size:35px;font-weight:700;line-height:1.12;letter-spacing:-.01em}.list span{display:block;font-size:29px;line-height:1.2;color:#46566a;margin-top:3px}
'''%(AR,BR)
FIT='<script>document.fonts.ready.then(()=>{for(const e of document.querySelectorAll(".fit")){const w=e.parentElement.clientWidth,max=+e.dataset.max||9999;let s=100;e.style.fontSize=s+"px";e.style.display="inline-block";s=Math.min(max,s*w/e.getBoundingClientRect().width);e.style.fontSize=s+"px";e.style.display="block"}document.body.dataset.ok=1})</script>'
def page(v,inner): return '<!doctype html><meta charset=utf-8><style>'+CSS+'body{'+v+'}</style><body>'+inner+FIT
def cols(bg,fg='#fff',word='#fff',btn='#fff',btx=INK,dot=FOR,extra=''): return f'--bg:{bg};--fg:{fg};--word:{word};--btn:{btn};--btx:{btx};--dot:{dot};{extra}'
RINGS='<svg class=rings viewBox="0 0 1300 1300">'+''.join(f'<circle cx=650 cy=650 r={r} />' for r in (180,300,420,540,645))+'</svg>'
TOP=f'<div class=top><img src="{LOGO}">Radar4Life</div>'; CHIP=f'<div class=chip><img src="{LOGO}">Radar4Life</div>'
def end(note=''): return '<div class=end>radar4life.com</div>'+(f'<div class=note>{note}</div>' if note else '')
fit=lambda t,mx=9999:f'<span class="fit" data-max={mx}>{t}</span>'
fx=lambda L:'<ul class=fx>'+''.join(f'<li>{x}</li>' for x in L)+'</ul>'
def ad(v,words,cutn,cs,h,L,py,wt=140,mx=9999,note=''):
    return page(v,RINGS+TOP+f'<div class="w p" style="top:{wt}px">'+''.join(fit(w,mx) for w in words)+f'</div><img class=cut src="{cut(cutn)}" style="{cs}"><div class=panel style="bottom:158px"><h2>{h}</h2>{fx(L)}</div>'+end(note))
def photo(v,k,words,h,L,tag=None,ts='',ht=752,mx=190,note='',sz=''):
    f=k if isinstance(k,str) else PH[k]
    return page(v,f'<div class=pic style="background-image:url({b(f,"image/jpeg")});{sz}"></div>'+CHIP+(f'<div class="tag p" style="{ts}">{tag}</div>' if tag else '')+f'<div class=body style="top:{ht}px"><div class=p style="color:var(--word);width:896px">'+''.join(fit(w,mx) for w in words)+f'</div>'+(f'<p style="font-size:40px;font-weight:650;line-height:1.18;margin-top:26px;color:var(--fg)">{h}</p>' if h else '')+f'<div style="color:var(--fg)">{fx(L)}</div></div>'+end(note))
def lst(v,words,rows,lt,rh,note='',wt=132,mx=215):
    rh=(1500-158-lt-28)//len(rows)
    return page(v,RINGS+TOP+f'<div class="w p" style="top:{wt}px">'+''.join(fit(w,mx) for w in words)+f'</div><div class=list style="top:{lt}px">'+''.join(f'<div style="height:{rh}px"><i>{k+1}</i><p><b>{a}</b><span>{c}</span></p></div>' for k,(a,c) in enumerate(rows))+'</div>'+end(note))
exec(open('/tmp/pn/specs.py').read())
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    want=sys.argv[1:]
    with sync_playwright() as p:
        br=p.chromium.launch(); g=br.new_page(viewport=dict(width=1000,height=1500),device_scale_factor=1.2)
        for n,h in PINS.items():
            if want and n not in want: continue
            g.set_content(h); g.wait_for_selector('body[data-ok]'); g.wait_for_timeout(120); g.screenshot(path=f'/home/claude/pins-dec/{n}.jpg',type='jpeg',quality=91)
            o=g.evaluate('''()=>{const r=[];const e=document.querySelector(".end").getBoundingClientRect();for(const s of [".panel",".list",".body"]){const x=document.querySelector(s);if(x){const q=x.getBoundingClientRect();if(q.bottom>e.top-14)r.push(s+" "+Math.round(q.bottom)+">"+Math.round(e.top))}}for(const x of document.querySelectorAll(".list p")){const d=x.parentElement;if(x.offsetHeight>d.offsetHeight-6||x.scrollWidth>x.clientWidth)r.push("row:"+x.innerText.slice(0,20))}const n=document.querySelector(".note");if(n&&n.scrollHeight>n.clientHeight)r.push("note");return r}''')
            if o: print(n,o)
        br.close()
    L=list(PINS); W,H=400,600; s=Image.new('RGB',(5*W+60,3*H+40),'#c9d2ce')
    for k,n in enumerate(L): s.paste(Image.open(f'/home/claude/pins-dec/{n}.jpg').resize((W,H),Image.LANCZOS),(10+(k//3)*(W+10),10+(k%3)*(H+10)))
    s.save('/tmp/pn/sheet.jpg',quality=90)
