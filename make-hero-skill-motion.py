"""Bake attached, textured 2D skill poses from the existing hero art."""
from pathlib import Path
from math import cos, radians, sin
import json
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parent
SOURCE = Image.open(ROOT / 'world-heroes.webp').convert('RGBA')
W, H = 176, 151
OFFSET_X, OFFSET_Y = 16, 21
PALETTE = {
    # Source pose, torso weight, compression, hip transfer, front/rear foot offsets,
    # casting arm angle, and reaching hand extension.
    'sweep': [(0,0,0,0,0,0,0,0),(0,-3,3,-2,0,0,-8,0),(0,-6,5,-3,1,0,-14,0),(2,0,3,-1,-3,3,-13,0),(2,6,1,4,-1,0,3,3),(2,9,3,3,-1,1,10,1),(2,4,3,1,-4,2,15,0),(0,1,1,0,0,0,3,0)],
    'run': [(0,-1,1,0,0,0,0,0),(0,7,9,-2,1,0,-9,0),(1,10,3,4,6,-10,-7,0),(1,13,0,4,-8,10,0,0),(2,8,4,3,0,1,3,3),(2,5,7,2,1,0,6,0),(1,4,4,1,-4,3,3,0),(0,0,1,0,0,0,0,0)],
    'leap': [(0,-2,1,-1,0,0,-4,0),(0,0,13,-2,2,-3,-25,0),(1,2,-3,2,-2,3,-31,0),(0,6,0,3,1,-3,-36,3),(2,8,10,3,-1,0,10,2),(2,5,12,1,0,0,11,0),(2,2,8,1,-4,4,10,0),(0,1,2,0,0,0,1,0)],
    'chop': [(0,0,0,0,0,0,0,0),(0,-3,3,0,0,0,-14,0),(0,-3,1,0,1,-1,-27,1),(2,0,2,0,0,2,-28,1),(2,7,8,3,0,0,7,2),(2,6,8,2,0,0,13,0),(2,3,5,0,-2,2,10,0),(0,0,1,0,0,0,1,0)],
    'brace': [(0,0,0,0,0,0,0,0),(0,-1,3,-1,1,-1,-7,0),(0,-1,6,-2,4,-4,-15,-1),(0,1,7,-1,5,-4,-20,-1),(0,1,8,-1,5,-5,-22,-1),(0,1,6,-1,5,-5,-21,-1),(0,0,4,-1,3,-3,-14,0),(0,0,1,0,1,-1,-3,0)],
    'charge': [(0,0,0,0,0,0,0,0),(0,-1,4,-1,2,-2,-4,-1),(0,-2,8,-2,3,-3,-10,-2),(0,-2,10,-2,5,-3,-17,-3),(2,2,-2,1,0,0,-20,1),(2,1,1,1,0,0,-12,0),(0,0,3,0,1,-1,-15,0),(0,0,0,0,0,0,-3,0)],
    'thrust': [(0,0,0,0,0,0,0,0),(0,-3,5,-2,1,-1,-3,-3),(0,-5,8,-3,2,-3,1,-6),(1,3,4,1,5,-4,-2,1),(2,9,3,4,4,0,-2,9),(2,7,5,3,3,0,1,5),(2,4,4,1,1,0,5,2),(0,0,1,0,0,0,2,0)],
    'draw': [(0,0,0,0,0,0,0,0),(0,-3,5,-2,1,-1,-5,-4),(0,-4,8,-3,2,-1,-10,-8),(0,0,8,0,3,-2,-7,-6),(2,10,3,3,0,0,-2,6),(2,6,5,2,0,1,9,2),(0,3,6,1,2,-1,7,-4),(0,0,1,0,0,0,1,0)],
    'backstep': [(0,0,0,0,0,0,0,0),(0,3,8,2,2,-2,-6,0),(1,6,4,-1,-7,4,-7,0),(1,8,-2,-2,0,7,-10,0),(2,3,4,-2,-1,2,-2,-3),(0,1,8,-1,3,-2,-5,0),(0,0,4,0,1,-2,-3,0),(0,0,1,0,0,0,0,0)],
    'throw': [(0,0,0,0,0,0,0,0),(0,-4,3,-3,0,-1,-8,-1),(0,-6,4,-2,3,-1,-26,-3),(2,-2,2,-1,2,-1,-26,-3),(2,9,1,3,2,0,-3,7),(2,8,4,2,2,0,17,3),(2,4,5,1,0,0,21,-1),(0,0,1,0,0,0,1,0)],
    'guard': [(0,0,0,0,0,0,0,0),(0,-1,2,-1,1,-1,-8,0),(0,-2,5,-1,4,-3,-17,0),(0,-1,7,-2,7,-5,-24,0),(0,0,9,-1,7,-6,-29,0),(0,-1,9,-2,7,-5,-28,0),(0,0,6,-1,4,-3,-18,0),(0,0,2,0,1,-1,-7,0)],
    'pull': [(0,0,0,0,0,0,0,0),(0,-2,4,-1,0,-2,12,-3),(0,-5,5,-2,3,-2,-14,-7),(2,-1,5,0,0,0,-17,0),(2,7,2,3,0,0,-1,4),(2,-5,7,-3,1,-2,17,-7),(0,-5,8,-2,3,-3,-9,0),(0,0,1,0,0,0,3,0)],
    'rally': [(0,0,0,0,0,0,0,0),(0,-2,6,-2,2,-2,5,0),(0,-4,9,-2,4,-4,-9,0),(2,-6,4,-2,0,0,-17,0),(2,2,-3,1,0,0,-19,3),(2,1,2,0,0,0,-13,0),(0,-2,4,-1,2,-2,-7,0),(0,0,0,0,0,0,0,0)],
    'invoke': [(0,0,0,0,0,0,0,0),(0,-2,4,-1,0,-1,-5,0),(0,-4,7,-2,1,-2,-15,-3),(2,-4,2,-1,1,0,-27,-3),(2,1,-2,2,0,0,-26,3),(2,2,1,1,0,0,-19,2),(2,1,2,0,-2,2,-8,0),(0,0,1,0,0,0,0,0)],
    'seal': [(0,0,0,0,0,0,0,0),(0,-2,3,-1,1,-1,-5,-3),(0,-2,6,-1,2,-2,-15,-8),(2,-2,7,-1,0,0,-15,-6),(2,3,4,2,0,0,5,4),(2,4,7,2,0,0,15,2),(0,1,4,0,1,-2,-7,-2),(0,0,1,0,0,0,0,0)],
    'chant': [(0,0,0,0,0,0,0,0),(0,-1,3,0,0,0,-5,-2),(0,-2,5,-1,1,-1,-12,-5),(0,-2,5,-1,3,-2,-17,-6),(2,-1,0,0,-2,2,-19,-3),(2,0,0,0,-2,2,-16,-4),(0,0,3,0,1,-1,-10,-4),(0,0,1,0,0,0,0,0)],
    'curse': [(0,0,0,0,0,0,0,0),(0,-3,3,-1,0,0,-9,-4),(0,-4,5,-2,2,-2,-19,-5),(2,-4,3,-1,0,0,-25,-2),(2,4,1,3,0,0,-12,5),(2,3,4,2,0,0,-4,3),(2,0,3,0,-2,2,-9,0),(0,0,1,0,0,0,0,0)],
    'offer': [(0,0,0,0,0,0,0,0),(0,-1,3,0,0,0,-4,-2),(0,-4,7,-2,2,-2,-7,-4),(2,-2,9,-1,-3,3,12,-3),(2,5,7,2,0,0,17,4),(2,4,8,1,0,0,20,3),(0,1,4,0,1,-1,7,-2),(0,0,1,0,0,0,0,0)],
    'sky': [(0,0,0,0,0,0,0,0),(0,-2,4,-1,1,-1,-8,-2),(0,-5,7,-2,1,-2,-24,-2),(2,-7,1,-1,0,0,-38,-1),(2,-3,-3,1,0,0,-39,3),(2,-2,0,1,0,0,-33,3),(2,1,3,1,0,0,-16,0),(0,0,1,0,0,0,-2,0)],
    'prayer': [(0,0,0,0,0,0,0,0),(0,-1,4,0,1,-1,-5,-4),(0,-2,6,-1,2,-2,-12,-7),(0,-1,4,0,2,-2,-20,-7),(2,-3,-3,0,0,0,-18,3),(2,-2,-1,0,0,0,-16,3),(2,0,2,0,-1,1,-7,0),(0,0,1,0,0,0,0,0)],
    'drink': [(0,0,0,0,0,0,0,0),(0,-2,3,-1,0,0,-8,-3),(0,-2,5,-1,2,-2,-21,-9),(2,-4,3,-1,0,0,-39,-16),(2,-4,0,0,-1,1,-48,-18),(2,-2,1,0,-1,1,-43,-17),(0,0,3,0,1,-1,-18,-6),(0,0,1,0,0,0,0,0)],
    'aim': [(0,0,0,0,0,0,0,0),(0,-2,3,-1,3,-2,-2,-1),(2,-4,4,-2,1,0,4,-4),(2,-4,3,-2,1,0,1,-3),(2,3,1,1,0,0,0,3),(2,2,3,0,0,0,6,2),(2,0,4,0,-2,2,10,0),(0,0,1,0,0,0,2,0)],
    'flurry': [(0,0,0,0,0,0,0,0),(0,-3,4,-2,2,-2,-16,0),(0,-4,8,-2,6,-5,-31,-2),(2,-2,5,-1,1,0,-25,-1),(2,8,7,4,0,-2,9,4),(2,-5,5,-3,3,1,-21,-2),(2,4,4,2,1,-1,-9,1),(2,-2,3,-2,1,2,9,3)],
    'blink': [(0,0,0,0,0,0,0,0),(0,-1,6,-1,0,-2,-8,-2),(1,9,11,-2,0,-3,-12,-3),(1,12,9,1,5,-2,-8,-2),(2,8,7,3,0,0,1,4),(2,6,8,2,1,0,9,0),(2,3,4,0,-3,2,11,0),(0,0,1,0,0,0,0,0)],
}

# The pivot follows the painted shoulder. A rear-view guard is on the far side.
SHOULDER = {'greatsword':(73,43),'samurai':(72,45),'knight':(74,44),
            'taoist':(72,45),'hexer':(74,44),'alchemist':(73,47),'mage':(74,45),
            'priest':(73,43),'archer':(76,43),'berserker':(75,47),'ninja':(74,48)}


def ramp(value, start, end):
    t = max(0, min(1, (value-start)/(end-start)))
    return t*t*(3-2*t)


def source_quad(x, y, frame, role, view):
    _, spine, crouch, transfer, lead, rear, angle, reach = frame
    x -= OFFSET_X
    y -= OFFSET_Y
    upper = 1-ramp(y, 39, 95)
    hip = ramp(y, 36, 60)*(1-ramp(y, 69, 97))
    legs = ramp(y, 66, 97)
    front = ramp(x, 61, 79)
    dx = spine*upper + transfer*hip + legs*(rear*(1-front)+lead*front)
    dy = crouch*(1-ramp(y, 50, 99))
    if role == 'berserker':
        # Both hands stay connected to their original shoulder line.
        side = -1 if x < 71 else 1
        shoulder_x = 74 if side == 1 else 65
        weight = ramp((x-shoulder_x)*side, 1, 14)*ramp(y,42,55)*(1-ramp(y,90,102))
    else:
        shoulder_x = SHOULDER[role][0]
        side = -1 if role == 'knight' and view and frame[0] == 0 else 1
        if side == -1:
            shoulder_x -= 7
        weight = ramp((x-shoulder_x)*side, -4, 16)*(1-ramp(y, 78, 100))*ramp(y,24,42)
        if role == 'knight' and frame[0] == 0:
            # Move the long shield as a plate around its upper grip, rather than folding its tip.
            weight = ramp((x-shoulder_x)*side, -2, 13)*(1-ramp(y, 84, 105))*ramp(y,28,41)
    theta = radians(angle*weight)
    pivot_y = SHOULDER[role][1]
    lx, ly = (x-shoulder_x)*side, y-pivot_y
    sx=(lx*cos(theta)+ly*sin(theta))*side+shoulder_x
    sy=-lx*sin(theta)+ly*cos(theta)+pivot_y
    return sx-dx-reach*weight+OFFSET_X, sy-dy+OFFSET_Y


GRID_X = [0, 36, 52, 64, 72, 80, 88, 96, 104, 115, 127, 140, W]
GRID_Y = [0, 24, 40, 51, 60, 68, 77, 88, 98, 108, 119, 132, H]


def bake(art, frame, role, view):
    nodes = {(x,y):source_quad(x,y,frame,role,view) for x in GRID_X for y in GRID_Y}
    mesh = [
        ((x0,y0,x1,y1), nodes[x0,y0]+nodes[x0,y1]+nodes[x1,y1]+nodes[x1,y0])
        for x0,x1 in zip(GRID_X,GRID_X[1:]) for y0,y1 in zip(GRID_Y,GRID_Y[1:])
    ]
    return art.transform((W,H), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)


catalog = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e',
     "import {heroRoles} from './map-hero-roles.js';import {castChoreography} from './map-hero-cast-motion.js';"
     "console.log(JSON.stringify(heroRoles.map(r=>[r.id,[...new Set(castChoreography[r.id])]])));"],
    cwd=ROOT, text=True
))
asset_width = 1400
placed = []
clips = {}
left, top, shelf = 0, 0, 0
anchor_x, anchor_y = OFFSET_X+72, OFFSET_Y+100
for row, (role, actions) in enumerate(catalog):
    by_role = clips[role] = {}
    for clip in actions:
        frames = by_role[clip] = [[], []]
        for view in range(2):
            for frame in PALETTE[clip]:
                column = view*3+frame[0]
                source = Image.new('RGBA', (W,H))
                source.alpha_composite(SOURCE.crop((column*144,row*112,(column+1)*144,(row+1)*112)), (OFFSET_X,OFFSET_Y))
                sprite = bake(source,frame,role,view)
                box = sprite.getbbox(alpha_only=True)
                trimmed = sprite.crop(box)
                if left+trimmed.width+2>asset_width:
                    left=0
                    top+=shelf+2
                    shelf=0
                frames[view].append([left,top,trimmed.width,trimmed.height,box[0]-anchor_x,box[1]-anchor_y])
                placed.append((trimmed,left,top))
                left+=trimmed.width+2
                shelf=max(shelf,trimmed.height)
atlas = Image.new('RGBA',(asset_width,top+shelf))
for sprite,x,y in placed:
    atlas.alpha_composite(sprite,(x,y))
assert atlas.height<4096, atlas.size
atlas.save(ROOT/'world-hero-skill-motion.webp',lossless=True,method=5)
(ROOT/'map-hero-skill-atlas.js').write_text(
    '// Generated by make-hero-skill-motion.py.\nexport const castAtlasSize='+json.dumps(atlas.size)+';\n'
    +'export const castAtlas='+json.dumps(clips,separators=(',',':'))+';\n',encoding='utf-8')
print(len(placed),atlas.size)

