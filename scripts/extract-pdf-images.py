#!/usr/bin/env python3
"""
把《新生欢迎册》PDF 里的图片抽出来（这份是学院自制手册，图文混排、无结构）。
只保留有信息量的图（宽 ≥300px 且 ≥8KB），按页命名，去重。

用法：
  python3 scripts/extract-pdf-images.py --pdf <路径> --out docs/public/img/guide/welcome-2026 --prefix w
输出：每页图片文件名清单（stdout），供正文引用。
"""
import argparse
import hashlib
import io
import os

from pypdf import PdfReader


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--prefix", default="p")
    ap.add_argument("--min-width", type=int, default=300)
    ap.add_argument("--min-kb", type=int, default=8)
    ap.add_argument("--max-width", type=int, default=1400)
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    from PIL import Image

    reader = PdfReader(args.pdf)
    seen = {}
    by_page = {}

    for i, page in enumerate(reader.pages, start=1):
        items = []
        for k, im in enumerate(page.images, start=1):
            data = im.data
            if len(data) // 1024 < args.min_kb:
                continue
            h = hashlib.md5(data).hexdigest()
            if h in seen:
                items.append(seen[h])
                continue
            try:
                img = Image.open(io.BytesIO(data))
            except Exception:
                continue
            w, hh = img.size
            if w < args.min_width:
                continue
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
                bg = Image.new("RGB", img.size, (255, 255, 255))
                bg.paste(img, mask=img.split()[-1])
                img = bg
            else:
                img = img.convert("RGB")
            if w > args.max_width:
                img = img.resize((args.max_width, round(hh * args.max_width / w)), Image.LANCZOS)
            name = f"{args.prefix}{i:02d}-{len(items) + 1}.webp"
            path = os.path.join(args.out, name)
            img.save(path, "WEBP", quality=84, method=6)
            seen[h] = name
            items.append(name)
        by_page[i] = items

    total = len(seen)
    print(f"共 {len(reader.pages)} 页，保留 {total} 张图\n")
    for p, items in by_page.items():
        if items:
            print(f"p{p}: " + ", ".join(items))


if __name__ == "__main__":
    main()
