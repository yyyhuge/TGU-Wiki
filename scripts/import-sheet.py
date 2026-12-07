#!/usr/bin/env python3
"""
把腾讯文档《天津工业大学2026新生攻略》完整导入 docs/reference/。

两条数据源各取所长：
  * 正文：get_content 的线性化全文（能正确还原合并单元格的表格顺序）
  * 图片与超链接：get_cell_data 逐单元格取 image_url / hyperlinks（正文接口不返回这些）
图片下载到 docs/public/img/reference/，Pillow 压成 WebP（宽 ≤1200），
按原表行号挂在页尾「原表图片」一节，图注取同一行最近的文字。

只跳过：导览页、子表自己的标题行、装饰性横幅图（宽高比 ≥5）。

用法：
  python3 scripts/import-sheet.py --skill-dir "<...>/skills/tencent-docs" --file-id BqiNHQskkODh
"""
import argparse
import io
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF_DIR = os.path.join(ROOT, "docs", "reference")
IMG_DIR = os.path.join(ROOT, "docs", "public", "img", "reference")
IMG_URL_PREFIX = "/img/reference"
SHEET_URL = "https://docs.qq.com/sheet/DQnFpTkhRc2trT0Ro"

SHEETS = [
    ("000001", "导览页"),
    ("000002", "校园学生组织（部分）"),
    ("000004", "账号密码"),
    ("000005", "校级社团合集"),
    ("000003", "开学必备物品清单"),
    ("000007", "校园特色活动"),
    ("000008", "体育设施"),
    ("000009", "综测"),
    ("00000a", "学生荣誉体系"),
    ("000006", "实践"),
    ("00000c", "选课系统使用攻略"),
    ("00000d", "校园常用公众号"),
    ("00000e", "学生资助政策"),
    ("00000f", "日常生活"),
    ("000010", "缴费"),
    ("000011", "学分绩点"),
    ("000012", "转专业"),
    ("000013", "自习攻略"),
    ("000014", "交通出行"),
    ("000015", "竞赛"),
    ("00000b", "常用联系方式"),
    ("000017", "快递&邮政"),
    ("000018", "校内餐饮"),
    ("000016", "常用网址"),
    ("000019", "底商"),
    ("00001a", "医院"),
    ("00001b", "考试"),
    ("00001c", "一卡通"),
    ("00001d", "师生服务中心"),
]
SKIP_SHEETS = {"导览页"}

# 原表里"悬浮在单元格上方"的浮图：接口不返回地址，且当前账号对该文档只有只读权限，
# 无法通过转换接口取图（6086105 没有编辑权限）。这里记录位置，页面上如实说明。
FLOAT_MISSING = {
    "一卡通": [(3, 1), (4, 1), (8, 1), (11, 1), (16, 1)],
    "缴费": [(8, 2), (8, 3), (8, 4), (13, 2)],
    "日常生活": [(5, 0), (7, 0), (9, 0), (12, 0), (14, 0), (20, 0)],
    "体育设施": [(16, 2), (20, 2)],
    "底商": [(1, 0), (32, 1), (63, 1)],
    "学分绩点": [(2, 1)],
}

NAMES = [n for _, n in SHEETS]


def slug(name):
    s = name.replace("&", "and")
    s = re.sub(r"[（）()]", "", s)
    s = re.sub(r"[^\u4e00-\u9fa5a-zA-Z0-9]+", "-", s)
    return s.strip("-")


def call(skill_dir, service, tool, args):
    p = subprocess.run(
        [sys.executable, "tencentdocs.py", "tdoc_call", service, tool, json.dumps(args)],
        cwd=skill_dir,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    d = json.loads(p.stdout)
    if "error" in d:
        raise RuntimeError(f"{tool}: {d['error']}")
    return json.loads(d["result"]["content"][0]["text"])


# ---------- 正文 ----------

def linearize(skill_dir, file_id):
    """返回 {子表名: [清洗后的行文本]}"""
    text = call(skill_dir, "tencent-docs", "get_content", {"file_id": file_id})["content"]
    lines = text.split("\n")

    bounds = []
    for i, ln in enumerate(lines):
        s = ln.strip()
        if s.startswith("|"):
            name = s[1:].strip()
            if name in NAMES:
                bounds.append((i, name))

    out = {}
    for idx, (start, name) in enumerate(bounds):
        end = bounds[idx + 1][0] if idx + 1 < len(bounds) else len(lines)
        rows = []
        for ln in lines[start + 1 : end]:
            s = ln.strip()
            if not s:
                continue
            cells = []
            for c in s.strip("|").split("|"):
                c = c.strip()
                if not c or c == name:
                    continue
                if cells and cells[-1] == c:  # 合并单元格重复
                    continue
                cells.append(c)
            if not cells:
                continue
            if all(re.fullmatch(r":?-{2,}:?", c) for c in cells):  # 表头分隔行
                continue
            rows.append(cells)
        out[name] = rows
    return out


def rows_to_md(rows):
    blocks = []
    for cells in rows:
        if len(cells) == 1:
            only = cells[0]
            if len(only) <= 22 and not re.search(r"[。；！？:：]", only):
                blocks.append(f"### {only}")
            else:
                blocks.append(only)
        elif len(cells) == 2:
            blocks.append(f"- **{cells[0]}**：{cells[1]}")
        else:
            blocks.append("- " + " ｜ ".join(cells))
    return "\n\n".join(blocks)


# ---------- 图片与链接 ----------

def download_image(url, dest):
    req = urllib.request.Request(
        url, headers={"Referer": "https://docs.qq.com/", "User-Agent": "Mozilla/5.0"}
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read()

    try:
        from PIL import Image
    except ImportError:
        with open(dest, "wb") as f:
            f.write(raw)
        return True

    img = Image.open(io.BytesIO(raw))
    if img.mode in ("RGBA", "LA", "P"):
        img = img.convert("RGBA")
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img, mask=img.split()[-1])
        img = bg
    else:
        img = img.convert("RGB")
    w, h = img.size
    if w > 1200:
        img = img.resize((1200, max(1, round(h * 1200 / w))), Image.LANCZOS)
    img.save(dest, "WEBP", quality=82, method=6)
    return w / h < 5  # False = 装饰横幅，跳过


def collect_media(skill_dir, file_id, sheet_id, name, out_dir):
    """返回 (图片列表 [(row, col, 相对路径, 图注)], 链接列表 [(文本, url)])"""
    ur = call(skill_dir, "sheet-mcp", "get_used_range", {"file_id": file_id, "sheet_id": sheet_id})
    if ur.get("is_empty"):
        return [], []
    r = ur["used_range"]

    cells = []
    step = 40
    for start in range(r["start_row"], r["end_row"] + 1, step):
        end = min(start + step - 1, r["end_row"])
        d = call(
            skill_dir,
            "sheet-mcp",
            "get_cell_data",
            {
                "file_id": file_id,
                "sheet_id": sheet_id,
                "start_row": start,
                "start_col": r["start_col"],
                "end_row": end,
                "end_col": r["end_col"],
                "return_csv": False,
            },
        )
        cells.extend(d.get("cells", []))

    os.makedirs(out_dir, exist_ok=True)
    # 每行最近的一段文字，用作图注
    row_text = {}
    for c in cells:
        t = (c.get("string_value") or "").strip()
        if t and t != name:
            row_text.setdefault(c["row"], []).append((c["col"], t))

    def caption(row):
        for r_ in range(row, max(-1, row - 3), -1):
            if r_ in row_text:
                txt = " · ".join(dict.fromkeys(t for _, t in sorted(row_text[r_])))
                txt = re.sub(r"\s+", " ", txt)
                return txt[:48] + ("…" if len(txt) > 48 else "")
        return ""

    images = []
    seen = set()
    for c in cells:
        url = c.get("image_url")
        if not url or url in seen:
            continue
        seen.add(url)
        dest_name = f"r{c['row']:03d}-c{c['col']:02d}.webp"
        dest = os.path.join(out_dir, dest_name)
        try:
            if not os.path.exists(dest):
                download_image(url, dest)
            if not os.path.exists(dest):
                continue
            # 装饰横幅（很扁的大图）不进正文，判定统一看落盘文件
            try:
                from PIL import Image
                with Image.open(dest) as im:
                    w, h = im.size
                if h and w / h >= 5:
                    continue
            except Exception:
                pass
            images.append((c["row"], c["col"], f"{os.path.basename(out_dir)}/{dest_name}", caption(c["row"])))
        except Exception as e:
            print(f"  ! 图片失败 {name} r{c['row']}c{c['col']}: {type(e).__name__}")

    links, link_seen = [], set()
    for c in cells:
        for lk in c.get("hyperlinks") or []:
            u = (lk.get("url") or "").strip()
            if not u.startswith("http") or u in link_seen:
                continue
            link_seen.add(u)
            links.append((lk.get("text") or u, u))

    return images, links


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skill-dir", required=True)
    ap.add_argument("--file-id", required=True)
    ap.add_argument("--date", default=time.strftime("%Y-%m-%d"))
    args = ap.parse_args()

    os.makedirs(REF_DIR, exist_ok=True)
    os.makedirs(IMG_DIR, exist_ok=True)
    # 不删旧文件：同名直接覆盖，避免触发批量删除保护

    body_by_sheet = linearize(args.skill_dir, args.file_id)

    index_rows, total_imgs, total_links = [], 0, 0

    for sid, name in SHEETS:
        if name in SKIP_SHEETS:
            continue
        rows = body_by_sheet.get(name, [])
        sheet_slug = slug(name)
        images, links = collect_media(
            args.skill_dir, args.file_id, sid, name, os.path.join(IMG_DIR, sheet_slug)
        )
        if not rows and not images:
            continue

        parts = [rows_to_md(rows)] if rows else []

        if images:
            parts.append("## 原表图片")
            note = (
                "> 图片取自原表对应位置，按原表行号排列；图注为该行或上方的文字片段，"
                "以便对照上下文。"
            )
            parts.append(note)
            for row, col, rel, cap in images:
                alt = f"{name} 原表第 {row + 1} 行" + (f"：{cap}" if cap else "")
                parts.append(f"![{alt}]({IMG_URL_PREFIX}/{rel})\n\n*{cap or alt}*")
            total_imgs += len(images)

        if name in FLOAT_MISSING:
            rows_txt = "、".join(f"第 {r + 1} 行第 {c + 1} 列" for r, c in FLOAT_MISSING[name])
            parts.append(
                "::: warning 原表有图片未收录\n"
                f"本子表另有 {len(FLOAT_MISSING[name])} 张**悬浮图片**（{rows_txt}），"
                "正文里「见下图」指的就是它们。腾讯文档接口不返回浮图地址，且当前账号对该文档"
                "只有只读权限、无法用转换接口取图，所以这些图没能导入。需要的话可按原坐标人工补图。\n"
                ":::"
            )

        if links:
            parts.append("## 原文链接")
            parts.append("\n".join(f"- [{t}]({u})" for t, u in links))
            total_links += len(links)

        fm = "\n".join(
            [
                "---",
                f"title: {name}（原文归档）",
                f"description: 腾讯文档《2026 新生攻略》「{name}」子表原文，含原表图片与链接，未删改",
                f"updated: {args.date}",
                "verified: false",
                "source:",
                f"  - 腾讯文档《天津工业大学2026新生攻略》{SHEET_URL}",
                "note: 原始资料留档，文字与图片均取自原表；未逐条核实，正式结论看对应栏目页面。",
                "---",
                "",
            ]
        )
        head = (
            "::: warning 原文归档\n"
            f"下面是表格「{name}」的全部内容：正文按原表顺序还原，图片见页尾「原表图片」，"
            f"原始链接见「原文链接」。**未逐条核实**，与栏目页冲突时以官方文件为准。\n"
            ":::\n\n"
        )
        with open(os.path.join(REF_DIR, f"{sheet_slug}.md"), "w", encoding="utf-8") as f:
            f.write(fm + head + "\n\n".join(parts) + "\n")

        index_rows.append((name, sheet_slug, len(images), len(links)))
        print(f"✓ {name}: 行 {len(rows)} / 图 {len(images)} / 链接 {len(links)}")

    idx = [
        "---",
        "title: 资料归档",
        "description: 腾讯文档《天津工业大学2026新生攻略》原文留档，含原表图片与链接",
        f"updated: {args.date}",
        "verified: false",
        "source:",
        f"  - 腾讯文档《天津工业大学2026新生攻略》{SHEET_URL}",
        "---",
        "",
        "# 资料归档",
        "",
        "共建表格《天津工业大学2026新生攻略》的**原文留档**：正文按原表顺序还原，"
        "每页页尾附「原表图片」与「原文链接」。整理后的结论写在「入学 / 生活 / 学业 / 成长」各栏目。",
        "",
        "::: warning 使用提醒",
        "- 归档保留原始措辞与图片，可能存在前后矛盾、过期数字，**不要直接当结论用**；",
        "- 省略的只有：导览页、各子表标题行、装饰性横幅图；",
        "- 表格里「悬浮在单元格上方、未嵌入单元格」的浮动图片读不到，见页尾说明。",
        ":::",
        "",
        "## 子表清单",
        "",
        "| 子表 | 页 | 图片 | 链接 |",
        "|---|---|---|---|",
    ]
    idx += [f"| {n} | [查看](/reference/{s}) | {i or '—'} | {l or '—'} |" for n, s, i, l in index_rows]
    idx += [
        "",
        "## 采集信息",
        "",
        f"- 来源文档：<{SHEET_URL}>",
        f"- 采集日期：{args.date}",
        "- 处理方式：正文用线性化文本（保留合并单元格的表格顺序），图片转 WebP 后本地化，"
        "超链接原样保留；仅做空行与重复文本清理",
        "",
    ]
    with open(os.path.join(REF_DIR, "index.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(idx))

    print(f"\n完成：{len(index_rows)} 页，图片 {total_imgs} 张，链接 {total_links} 条")


if __name__ == "__main__":
    main()
