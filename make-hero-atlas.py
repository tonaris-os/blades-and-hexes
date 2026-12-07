# Build the game atlas from the original transparent source sheets.
from PIL import Image
import numpy as np
from collections import defaultdict
from pathlib import Path
def components(mask, minimum=350):
    parent, runs, past = [], [], []
    def root(k):
        while k != parent[k]:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k
    for y, line in enumerate(mask):
        edges = np.diff(np.r_[False, line, False].astype('int8'))
        spans = zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1))
        active = []
        for x0,x1 in spans:
            i = len(parent)
            parent.append(i)
            runs.append((y, int(x0), int(x1)))
            active.append((x0,x1,i))
            for p0,p1,j in past:
                if p0 > x1: break
                if p1 >= x0: parent[root(i)] = root(j)
        past = active
    groups = defaultdict(list)
    for i, run in enumerate(runs): groups[root(i)].append(run)
    shapes=[]
    for lines in groups.values():
        size=sum(x1-x0 for y,x0,x1 in lines)
        if size < minimum: continue
        b=(min(x0 for y,x0,x1 in lines),lines[0][0],max(x1 for y,x0,x1 in lines),lines[-1][0]+1)
        center=sum((x0+x1)*(x1-x0) for y,x0,x1 in lines)/2/size
        cy=sum(y*(x1-x0) for y,x0,x1 in lines)/size
        shapes.append((b,center,cy,size,lines))
    return shapes


from PIL import ImageFilter

root = Path(__file__).resolve().parent
sources = root / 'hero-atlas-source'
cell_width, cell_height = 144, 112
foot_x, foot_y = 72, 100

def read_sheet(name, rows, cols, background):
    image = Image.open(sources / (name + '.png')).convert('RGBA')
    alpha = np.asarray(image)[:, :, 3]
    matrix = [[None] * cols for _ in range(rows)]
    for shape in components(alpha > background + 18):
        box, cx, cy, size, lines = shape
        row = min(rows - 1, int(cy * rows / image.height))
        col = min(cols - 1, int(cx * cols / image.width))
        current = matrix[row][col]
        if current is None or current[3] < size:
            matrix[row][col] = shape
    for row in matrix:
        assert all(row), (name, [(shape and shape[0]) for shape in row])
    return image, matrix, background

def make_sprite(image, shape, background, ratio):
    box, cx, cy, size, lines = shape
    x0, y0, x1, y1 = box
    left, top = max(0, x0 - 2), max(0, y0 - 2)
    right, bottom = min(image.width, x1 + 2), min(image.height, y1 + 2)
    sprite = image.crop((left, top, right, bottom))
    mask = np.zeros((sprite.height, sprite.width), dtype=np.uint8)
    for y, start, end in lines:
        mask[y - top, start - left:end - left] = 255
    mask = Image.fromarray(mask).filter(ImageFilter.MaxFilter(5))
    original = np.asarray(sprite.getchannel('A')).astype(np.int16)
    upper = 242 if background >= 150 else 238
    matte = ((original - background).astype(np.float32) * (255.0 / (upper - background))).clip(0, 255).astype(np.uint8)
    sprite.putalpha(Image.fromarray(np.minimum(matte, np.asarray(mask))))
    factor = min(ratio, (cell_width - 6) / sprite.width, (foot_y - 2) / sprite.height)
    new_size = (round(sprite.width * factor), round(sprite.height * factor))
    sprite = sprite.resize(new_size, Image.Resampling.LANCZOS)
    x = max(2, min(cell_width - sprite.width - 2, round(foot_x - (cx - left) * factor)))
    y = round(foot_y - (y1 - top) * factor)
    return sprite, (x, y)

sheets = {name: read_sheet(name, rows, 6, bg) for name, rows, bg in [
    ('martial', 3, 62), ('occult', 3, 186), ('ranged', 3, 62), ('hard', 2, 62),
]}
overrides = {}
for name in ('greatsword', 'hexer', 'priest'):
    if (sources / (name + '.png')).exists():
        im = Image.open(sources / (name + '.png')).convert('RGBA')
        low = int(np.quantile(np.asarray(im)[:, :, 3], .20))
        bg = max(62, min(187, low + 22))
        overrides[name] = read_sheet(name, 2, 3, bg)

atlas = Image.new('RGBA', (cell_width * 6, cell_height * 11))
role_rows = [
    ('martial', 0, 'greatsword'), ('martial', 1, ''), ('martial', 2, ''),
    ('occult', 0, ''), ('occult', 1, 'hexer'), ('occult', 2, ''),
    ('ranged', 0, ''), ('ranged', 1, 'priest'), ('ranged', 2, ''),
    ('hard', 0, ''), ('hard', 1, ''),
]
for index, (sheet, row, special) in enumerate(role_rows):
    if special in overrides:
        image, matrix, background = overrides[special]
        frames = sum(matrix, [])
    else:
        image, matrix, background = sheets[sheet]
        frames = matrix[row]
    idle_height = sum(frames[i][0][3] - frames[i][0][1] for i in (0, 3)) / 2
    ratio = (91 if special == 'greatsword' else 75) / idle_height
    for frame, shape in enumerate(frames):
        sprite, (x, y) = make_sprite(image, shape, background, ratio)
        atlas.alpha_composite(sprite, (frame * cell_width + x, index * cell_height + y))
atlas.save(root / 'world-heroes.webp', 'WEBP', lossless=True, method=6)
print(atlas.size, sorted(overrides))

