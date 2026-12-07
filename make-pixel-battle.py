from pathlib import Path
from math import cos, sin, pi, exp
from random import Random

from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parent
frames, size, center = 10, 96, 48
colors = {
    'edge':('#fff3ce','#ffc87f','#b96239'),
    'steel':('#fff5d9','#aee0ec','#52718b'),
    'wave':('#ffffde','#ffc348','#e15923'),
    'sigil':('#fff5a7','#ffcb60','#b45927'),
    'spirit':('#dbeee8','#8abdb0','#4f7770'),
    'ember':('#fffad5','#ffa85c','#c8452e'),
    'ice':('#f1ffff','#8ce0ff','#427ea7'),
    'lightning':('#ffffff','#a8cbff','#4a60d0'),
    'venom':('#e9ffb9','#b1ec63','#548740'),
    'holy':('#fffff2','#ffe88f','#c9874a'),
    'iron':('#ffedbc','#d19150','#59413a'),
    'earth':('#fbe6af','#b49573','#5c4737'),
    'smoke':('#d3d7e9','#9e9ab5','#4c4567'),
    'arrow':('#fff5c6','#e8c377','#b17245'),
    'chain':('#f6f2de','#bac9d2','#555562'),
    'shadow':('#fff0ff','#d2a2ff','#6e41ad'),
    'blood':('#ffc197','#fe694d','#8f2429'),
    'water':('#d3fff9','#76e4c8','#3c8c89'),
}
def rgb(hex_code):
    return tuple(int(hex_code[j:j+2],16) for j in (1,3,5))
def point(angle, length, squash=1):
    return center+cos(angle)*length, center+sin(angle)*length*squash
def make(kind, tick):
    frame=Image.new('RGBA',(size,size))
    glow=Image.new('RGBA',frame.size)
    p=ImageDraw.Draw(frame); halo=ImageDraw.Draw(glow)
    bright,middle,dark=map(rgb,colors[kind])
    t=tick/(frames-1); life=(1-t)**.65
    fade=lambda col,opacity=1:(*col,round(255*life*opacity))
    rng=Random(kind)
    r=6+t*35
    halo.ellipse((center-r*.67,center-r*.61,center+r*.67,center+r*.61),fill=fade(middle,.61))
    if kind in {'edge','steel','wave','arrow','blood'}:
        angle=.13+t*.28
        head=point(angle,(7+t*31))
        arc=[point(a+.15, r) for a in [-1.68,-1.42,-.99,-.54,-.12,.36,.86,1.2]]
        wind=[point(a+.15, r*(.63+abs(a)*.095)) for a in [1.2,.86,.36,-.12,-.54,-.99,-1.42,-1.68]]
        if kind!='arrow':
            p.polygon(arc+wind,fill=fade(middle,.97 if kind!='blood' else .62))
            p.line(arc[1:-1],fill=fade(bright,.86),width=2)
            p.line(wind[1:-1],fill=fade(dark,.87),width=2)
        else:
            p.line(((center-r,center+r*.31),head),fill=fade(bright),width=2)
            p.polygon((head,(head[0]-8,head[1]-3),(head[0]-7,head[1]+3)),fill=fade(middle))
        if kind=='blood':
            p.line((point(-2.51,r*.67),point(.64,r*.73)),fill=fade(middle,.90),width=2)
    elif kind in {'sigil','holy','water','chain','shadow','spirit'}:
        squash=.43 if kind in {'sigil','spirit','water'} else .72
        p.ellipse((center-r,center-r*squash,center+r,center+r*squash),outline=fade(middle,.88),width=2)
        p.ellipse((center-r*.84,center-r*squash*.84,center+r*.84,center+r*squash*.84),outline=fade(dark,.88))
        for i in range(6):
            a=i*pi/3+t*.35
            b=point(a,r*.85,squash); c=point(a,r*1.21,squash)
            p.line((b,c),fill=fade(bright),width=2)
        if kind=='holy':
            p.line((point(-pi/2,r*1.18),point(pi/2,r*.68)),fill=fade(bright,.9),width=3)
            p.line((point(pi,r*.56),point(0,r*.56)),fill=fade(middle,.9),width=2)
        if kind=='sigil':
            for i in range(4):
                x,y=point(i*pi/2+t*.51,r*.5,squash)
                p.line(((x-3,y-4),(x+4,y-4),(x+4,y+5),(x-3,y+5),(x-3,y-4)),fill=fade(bright,.93))
                p.line(((x,y-2),(x,y+3),(x+2,y+1)),fill=fade(middle))
    elif kind in {'ice','earth','iron'}:
        for i in range(7):
            a=i*2.399+.43
            x,y=point(a,r*(.54+(i%3)*.17),.73)
            lean=cos(a)*8
            peak=(x+lean,y-11+tick*.30)
            p.polygon((peak,(x+5,y-2),(x+2,y+7),(x-6,y+4)),fill=fade(middle,.9))
            p.polygon((peak,(x+2,y+7),(x-6,y+4)),fill=fade(dark,.86))
            p.line((peak,(x+5,y-2)),fill=fade(bright,.85))
        p.arc((center-r,center-r*.34,center+r,center+r*.34),6,169,fill=fade(bright,.77),width=2)
    elif kind=='lightning':
        for i in range(3):
            x=center+(i-1)*9
            nodes=[(x+3,2+t*14),(x-6,18),(x+8,23),(x-4,32),(x+5,37),(x,56+r*.15)]
            p.line(nodes,fill=fade(dark),width=6)
            p.line(nodes,fill=fade(middle),width=3)
            p.line(nodes,fill=fade(bright),width=1)
        p.ellipse((center-r,56-r*.30,center+r,56+r*.30),outline=fade(middle,.67))
    else:
        for i in range(10):
            a=rng.random()*2*pi
            spread=(r*rng.uniform(.26,.91))
            x,y=point(a,spread,.57)
            rr=2+rng.random()*6
            height=rr*(1.52 if kind=='ember' else .84)
            y-=t*9
            p.ellipse((x-rr,y-height,x+rr,y+height),fill=fade(dark,.63))
            p.ellipse((x-rr*.69,y-height*.78,x+rr*.69,y+height*.77),fill=fade(middle,.62))
            if i%3==0:p.point((x-1,y-2),fill=fade(bright))
    for i in range(24 if kind=='blood' else 17):
        a=rng.random()*2*pi
        l=r*(.46+rng.random()*.95)
        x,y=point(a,l,.75 if kind not in {'ice','ember'} else .93)
        y-=t*(8+i%8)
        if i%3==0:
            p.line(((x,y),(x+cos(a)*(2+i%4),y+sin(a)*3)),fill=fade(bright,.95),width=2)
        else:p.point((x,y),fill=fade(middle,.92))
    out=glow.filter(ImageFilter.GaussianBlur(6))
    out.alpha_composite(frame)
    # Preserve crisp cel silhouettes while tapering out the final frame.
    return out

sheet=Image.new('RGBA',(frames*size,len(colors)*size))
for row,kind in enumerate(colors):
    for frame in range(frames):
        sheet.alpha_composite(make(kind,frame),(frame*size,row*size))
sheet.save(root/'world-pixel-battle.webp',lossless=True)

