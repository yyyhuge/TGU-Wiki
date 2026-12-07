#!/usr/bin/env python3
"""
把《天津工业大学本科生学生手册（2026年）》.docx 拆成站点页面（docs/handbook/）。

结构处理：
  * Word 里没有用标题样式（全是 Normal），所以按"独立成段、长度 6–45、以规定/办法/准则/细则/
    制度/章程/规范/要求结尾、且前面有空行"识别文件标题；
  * 正文按原始顺序遍历段落与表格（python-docx 的 body 元素顺序），表格转 Markdown；
  * 章/条标题（第X章、第X条、一、二、）转成小标题，其余作为正文段落。

用法：
  python3 scripts/import-handbook.py --docx "路径/手册.docx"
"""
import argparse
import os
import re
import sys

import docx
from docx.table import Table
from docx.text.paragraph import Paragraph

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "docs", "handbook")

TITLE_TAIL = re.compile(r"(规定|办法|准则|细则|制度|章程|规范|要求|办法（.*）)$")
TITLE_PREFIX = (
    "天津工业大学",
    "高等学校",
    "国家",
    "本科生",
    "学士学位",
    "学生",
    "家庭经济困难",
    "优秀学生",
    "学费",
    "通识选修",
    "微专业",
    "普通高等学校",
)
BAD_PREFIX = re.compile(r"^(第[一二三四五六七八九十百]+[章节条]|[一二三四五六七八九十]+、|（[一二三四五六七八九十]+）|\d+[.、])")


def iter_blocks(doc):
    body = doc.element.body
    for child in body.iterchildren():
        if child.tag.endswith("}p"):
            yield Paragraph(child, doc)
        elif child.tag.endswith("}tbl"):
            yield Table(child, doc)


def table_to_md(tbl):
    rows = []
    for row in tbl.rows:
        cells = []
        last = None
        for c in row.cells:
            t = re.sub(r"\s+", " ", c.text.strip())
            if t == last:  # 合并单元格重复
                continue
            last = t
            cells.append(t.replace("|", "\\|"))
        if any(cells):
            rows.append(cells)
    if not rows:
        return ""
    width = max(len(r) for r in rows)
    rows = [r + [""] * (width - len(r)) for r in rows]
    out = ["| " + " | ".join(rows[0]) + " |", "|" + "---|" * width]
    for r in rows[1:]:
        out.append("| " + " | ".join(r) + " |")
    return "\n".join(out)


def is_title(text, prev_blank):
    if not (6 <= len(text) <= 45):
        return False
    if BAD_PREFIX.match(text) or text.endswith(("。", "；", "：", "，", "、", "）")):
        return False
    if not TITLE_TAIL.search(text):
        return False
    if not text.startswith(TITLE_PREFIX) and "学生手册" not in text:
        return False
    return prev_blank


def slug(idx, title):
    t = re.sub(r"[^\u4e00-\u9fa5A-Za-z0-9]+", "-", title).strip("-")
    return f"{idx:02d}-{t[:28]}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--docx", required=True)
    ap.add_argument("--date", default="2026-12-07")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    doc = docx.Document(args.docx)

    blocks = []  # [(kind, text)]
    for blk in iter_blocks(doc):
        if isinstance(blk, Paragraph):
            t = re.sub(r"\s+", " ", blk.text.strip())
            blocks.append(("p", t))
        else:
            md = table_to_md(blk)
            if md:
                blocks.append(("t", md))

    ORG = ("天津工业大学", "国家教育部", "教育部", "中共中央", "国务院")

    def title_at(i):
        """返回 (标题, 消耗的块数)；i 位置可能只有"天津工业大学"一行，标题在下一段。"""
        kind, text = blocks[i]
        if kind != "p":
            return None
        if text in ORG and i + 1 < len(blocks) and blocks[i + 1][0] == "p":
            nxt = blocks[i + 1][1]
            if 4 <= len(nxt) <= 32 and TITLE_TAIL.search(nxt) and not re.search(r"[。；：，、（]", nxt):
                return (f"{text}{nxt}", 2)
            return None
        if is_title(text, True):
            return (text, 1)
        return None

    sections = []
    cur = None
    blank_run = 0
    i = 0
    while i < len(blocks):
        kind, text = blocks[i]
        if kind == "p" and not text:
            blank_run += 1
            i += 1
            continue
        hit = title_at(i) if (kind == "p" and blank_run >= 0) else None
        if hit and (cur is None or len(cur[1]) > 2):
            title, used = hit
            cur = (title, [])
            sections.append(cur)
            blank_run = 0
            i += used
            continue
        blank_run = 0
        if cur is None:
            if kind == "p":
                cur = ("手册前言与目录", [])
                sections.append(cur)
            else:
                i += 1
                continue
        cur[1].append((kind, text))
        i += 1

    sections = [(t, b) for t, b in sections if len(b) >= 2]

    print(f"识别到 {len(sections)} 篇文件")
    for i, (t, b) in enumerate(sections):
        chars = sum(len(x[1]) for x in b)
        print(f"{i:02d} | {chars:>6} 字 | {len(b):>4} 块 | {t}")

    if args.dry_run:
        return

    os.makedirs(OUT_DIR, exist_ok=True)
    rows = []
    for i, (title, blocks) in enumerate(sections):
        lines = []
        for kind, val in blocks:
            if kind == "t":
                lines.append(val)
                continue
            if re.match(r"^第[一二三四五六七八九十百]+章", val):
                lines.append(f"### {val}")
            elif re.match(r"^第[一二三四五六七八九十百]+条", val):
                # 短条文才做标题，长篇条文留作正文并加粗条号，避免目录被撑爆
                if len(val) <= 26:
                    lines.append(f"#### {val}")
                else:
                    m = re.match(r"^(第[一二三四五六七八九十百]+条)\s*(.*)$", val)
                    lines.append(f"**{m.group(1)}** {m.group(2)}" if m else val)
            elif re.match(r"^[一二三四五六七八九十]+、", val) and len(val) < 40:
                lines.append(f"### {val}")
            elif re.match(r"^（[一二三四五六七八九十]+）", val) and len(val) < 45:
                lines.append(f"#### {val}")
            else:
                lines.append(val)
        body = "\n\n".join(lines)
        name = slug(i, title)
        fm = "\n".join(
            [
                "---",
                f"title: {title}",
                f"description: 《天津工业大学本科生学生手册（2026年）》第 {i + 1} 篇原文",
                f"updated: {args.date}",
                "verified: false",
                "source:",
                "  - 天津工业大学本科生学生手册（2026年）",
                "note: 原文照录，仅做段落与表格的结构化；条款以学校正式发布为准。",
                "---",
                "",
            ]
        )
        with open(os.path.join(OUT_DIR, f"{name}.md"), "w", encoding="utf-8") as f:
            f.write(fm + f"# {title}\n\n" + body + "\n")
        rows.append((i + 1, title, name, len(body)))

    idx = [
        "---",
        "title: 学生手册全文（2026 版）",
        "description: 天津工业大学本科生学生手册 2026 年版全文，按篇拆分，共 %d 篇" % len(rows),
        f"updated: {args.date}",
        "verified: false",
        "source:",
        "  - 天津工业大学本科生学生手册（2026年）",
        "---",
        "",
        "# 学生手册全文（2026 版）",
        "",
        "这是《天津工业大学本科生学生手册（2026 年）》的**全文录入**，按原有篇目拆分。",
        "条款原文照录，只做了段落与表格的结构化处理，便于站内搜索与引用。",
        "",
        "[下载原版 Word](/files/tgu-2026-undergraduate-handbook.docx)（339 KB，用于打印或原文核对）",
        "",
        "::: warning 以正式文本为准",
        "本页由 Word 版手册自动转换，可能存在编号错位或表格错行。涉及处分、学位、收费等重大事项，",
        "请以学生手册纸质版或学校正式发文为准。",
        ":::",
        "",
        "## 篇目",
        "",
        "| # | 篇名 | 字数 |",
        "|---|---|---|",
    ]
    for n, title, name, size in rows:
        idx.append(f"| {n} | [{title}](/handbook/{name}) | {size} |")
    idx += [
        "",
        "## 相关页面",
        "",
        '- [学生手册速查](/about/handbook)：按「你要解决什么问题」索引到具体篇目',
        "",
    ]
    with open(os.path.join(OUT_DIR, "index.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(idx))
    print(f"\n已生成 {len(rows)} 页 → {OUT_DIR}")


if __name__ == "__main__":
    main()
