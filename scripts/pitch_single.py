# 이미지 전부를 base64로 넣은 단일 HTML 생성
import base64,io,re
from PIL import Image
R='/home/ubuntu/zero/public/'
s=open(R+'pitch/index.html').read()
def enc(path,maxw,q,fmt):
    im=Image.open(path); im=im.convert('RGBA' if fmt=='WEBP' else 'RGB')
    if im.width>maxw: im=im.resize((maxw,round(im.height*maxw/im.width)),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,fmt,quality=q)
    return 'data:image/%s;base64,'%fmt.lower()+base64.b64encode(b.getvalue()).decode()
for n in sorted(set(re.findall(r'img/([a-z_0-9]+\.jpg)',s))):
    w=1600 if n.startswith('kv') else 420
    s=s.replace('img/'+n,enc(R+'pitch/img/'+n,w,74 if n.startswith('kv') else 78,'JPEG'))
s=s.replace('../assets/stage_title.webp',enc(R+'assets/stage_title.webp',1400,70,'JPEG'))
m={}
for c in ['luna','momo','mint','duke','butler','undine']:
    n='avatar_%s_happy.webp'%c; m[n]=enc(R+'assets/'+n,560,80,'WEBP')
inj='<script>window.__IMG='+__import__('json').dumps(m)+';</script>\n'
s=s.replace('<script>\n(() => {',inj+'<script>\n(() => {',1)
assert 'window.__IMG=' in s
open('/home/ubuntu/zero_to_oshi_pitch.html','w').write(s)
print(len(s)/1e6,'MB')
