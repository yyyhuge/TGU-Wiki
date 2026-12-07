#!/usr/bin/env python3
"""
把《天津工业大学2026年本科报考指南》.pdf 放进站点。

这份 PDF 是设计稿（每页一整张图，无文字层），所以：
  * 逐页抽出内嵌图片 → 转 WebP（宽 ≤1400）→ docs/public/img/guide/admission-2026/
  * 生成 docs/guide/admission-guide.md，按页展示
  * 原 PDF 复制到 docs/public/files/ 供下载

用法：
  python3 scripts/import-admission-guide.py --pdf "路径/报考指南.pdf"
"""
import argparse
import io
import os
import shutil

from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "docs", "public", "img", "guide", "admission-2026")
FILE_DIR = os.path.join(ROOT, "docs", "public", "files")
PAGE = os.path.join(ROOT, "docs", "guide", "admission-guide.md")
PDF_NAME = "tgu-2026-admission-guide.pdf"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--date", default="2026-12-07")
    args = ap.parse_args()

    os.makedirs(IMG_DIR, exist_ok=True)
    os.makedirs(FILE_DIR, exist_ok=True)

    reader = PdfReader(args.pdf)
    from PIL import Image

    pages = []
    for i, page in enumerate(reader.pages, start=1):
        imgs = list(page.images)
        if not imgs:
            print(f"! 第 {i} 页没有内嵌图片，跳过")
            continue
        data = imgs[0].data
        img = Image.open(io.BytesIO(data))
        if img.mode != "RGB":
            img = img.convert("RGB")
        w, h = img.size
        if w > 1400:
            img = img.resize((1400, round(h * 1400 / w)), Image.LANCZOS)
        out = os.path.join(IMG_DIR, f"p{i}.webp")
        img.save(out, "WEBP", quality=86, method=6)
        pages.append((i, f"p{i}.webp", w, h))
        print(f"✓ 第 {i} 页 {w}×{h} → {os.path.getsize(out) // 1024} KB")

    shutil.copyfile(args.pdf, os.path.join(FILE_DIR, PDF_NAME))

    body = [
        "---",
        "title: 2026 年本科报考指南（原版）",
        "description: 天津工业大学 2026 年本科报考指南原版图文，逐页收录并附原 PDF 下载",
        f"updated: {args.date}",
        "verified: false",
        "source:",
        "  - 天津工业大学 2026 年本科报考指南（招生办发布 PDF）",
        "note: 原 PDF 为整页设计稿，站内按页转成图片展示；文字不可选中，精确内容请下载原文件。",
        "---",
        "",
        "# 2026 年本科报考指南（原版）",
        "",
        "招生办发布的报考指南是整页设计的图文手册，没有文字层。这里按页原样收录，方便手机端翻阅；"
        "需要引用或打印，用下面的原文件下载。",
        "",
        f"[下载原版 PDF](/files/{PDF_NAME})（{os.path.getsize(args.pdf) // 1024 // 1024} MB，共 {len(reader.pages)} 页）",
        "",
        "::: tip 想要能搜索的文字版",
        "招生章程、分省计划、专业学费等可检索信息，见[招生与就业入口](/guide/admission) 与 [缴费与绿色通道](/guide/payment)。",
        ":::",
        "",
    ]
    for i, name, w, h in pages:
        body.append(f"### 第 {i} 页")
        body.append("")
        body.append(f"![报考指南第 {i} 页](/img/guide/admission-2026/{name})")
        body.append("")

    with open(PAGE, "w", encoding="utf-8") as f:
        f.write("\n".join(body) + "\n")

    print(f"\n完成：{len(pages)} 页图片 + 原 PDF → {PAGE}")


if __name__ == "__main__":
    main()
