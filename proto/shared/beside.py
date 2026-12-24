"""Targets left, frames right, a row for each pair: python proto/shared/beside.py <out.jpg> <target> <frame> [<target> <frame> ...] [--w 960]"""
import sys

from PIL import Image

args = sys.argv[1:]
w = 960
if "--w" in args:
    i = args.index("--w")
    w = int(args[i + 1])
    del args[i:i + 2]
out, pics = args[0], args[1:]
h = w * 9 // 16
sheet = Image.new("RGB", (w * 2 + 6, (h + 6) * (len(pics) // 2) - 6), (90, 90, 90))
for n, p in enumerate(pics):
    im = Image.open(p).convert("RGB")
    tall = im.width * 9 // 16                                               # cut to the target's shape from the middle
    im = im.crop((0, (im.height - tall) // 2, im.width, (im.height - tall) // 2 + tall)) if tall <= im.height else im
    sheet.paste(im.resize((w, h), Image.LANCZOS), ((n % 2) * (w + 6), (n // 2) * (h + 6)))
sheet.save(out, quality=90)
print(out, sheet.size)
