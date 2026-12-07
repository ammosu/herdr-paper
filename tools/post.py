"""raw/ 的角色圖縮成 256px、背景圖縮到合理大小，放進 mod/paper-agents/img。"""
import re, sys
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parent.parent
raw, img = root / "raw", root / "mod/paper-agents/img"
img.mkdir(parents=True, exist_ok=True)
for f in sorted(raw.glob("*.png")):
    out = img / f.name
    if out.exists() and out.stat().st_mtime > f.stat().st_mtime:
        continue
    im = Image.open(f).convert("RGBA")
    if re.match(r"\w+_(idle|working|blocked|done)\.png$", f.name):
        bbox = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox() or (0, 0, *im.size)
        # 以內容為中心裁成正方形，留 4% 邊
        cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
        side = max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * 1.08
        im = im.crop((int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2)))
        im.resize((256, 256), Image.LANCZOS).save(out, optimize=True)
    elif f.name.startswith("bg_"):
        im.thumbnail((1400, 1400), Image.LANCZOS)
        im.convert("RGB").save(out.with_suffix(".jpg"), quality=88)
        (img.parent / out.with_suffix(".jpg").name).write_bytes(out.with_suffix(".jpg").read_bytes())
    print("processed", f.name)
