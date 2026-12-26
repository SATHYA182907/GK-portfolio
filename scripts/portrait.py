"""Turn a portrait on a plain light-blue background into the tile brightness map.
Usage: python3 scripts/portrait.py photo.webp   (writes src/portrait.png, one pixel per tile)"""
import sys, numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size
a = np.asarray(im).astype(float)
bg = np.median(a[:60, :60].reshape(-1, 3), 0)
# background is bright and blue: red is far below blue, and both G and B are high
d = np.abs(a - bg).sum(2)
mask = np.clip((d - 60) / 90, 0, 1)
mask = np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(2))).astype(float)/255
L = a @ [0.35, 0.5, 0.15] / 255
blur = np.asarray(Image.fromarray((L*255).astype('uint8')).filter(ImageFilter.GaussianBlur(22))).astype(float)/255
L = np.clip(L + 0.9*(L - blur), 0, 1)               # local contrast: eyes, lips, hair strands
yy, xx = np.mgrid[0:H, 0:W]; u = xx/W; v = yy/H
side = 0.34 + 0.66/(1+np.exp(-(u-0.47)*20))          # light from the right, like the reference
hair = (L < 0.42) & (v < 0.55)
L = np.where(hair, L*1.95, L)
out = np.power(np.clip((L-0.10)/0.78, 0, 1), 1.55) * side
cloth = np.clip((v-0.60)/0.05, 0, 1)
out = out*(1-0.55*cloth*(L > 0.75)) + 0.10*cloth*(L < 0.5)  # calm the white shirt, lift the suit
out = np.maximum(out, 0.035) * mask
cols, rows = 96, round(96*(4/3)*H/W)
g = Image.fromarray((np.clip(out, 0, 1)*255).astype('uint8')).resize((cols, rows), Image.BOX)
g.save('src/portrait.png'); print(cols, rows, (np.asarray(g) > 6).sum(), 'tiles')
