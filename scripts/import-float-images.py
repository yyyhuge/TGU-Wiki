#!/usr/bin/env python3
"""
把表格里的「浮动图片」取出来（腾讯文档接口不返回浮图地址，只能借道转换）。

对每张浮图执行：
  1. convert_float_image_to_cell_image  → 变成单元格图片
  2. get_cell_data 拿到 image_url → 下载
  3. convert_cell_image_to_float_image  → 立刻转回浮图（按原尺寸还原）

仅改动浮图所在的空单元格，处理完即恢复原状；结果写入
scripts/data/float-images.json，供 import-sheet.py 合并进归档页。

用法：
  python3 scripts/import-float-images.py --skill-dir "<...>/skills/tencent-docs" --file-id BqiNHQskkODh
"""
import argparse
import io
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_ROOT = os.path.join(ROOT, "docs", "public", "img", "reference")
MANIFEST = os.path.join(ROOT, "scripts", "data", "float-images.json")

EMU_PER_PX = 9525

SHEETS = [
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


def slug(name):
    s = name.replace("&", "and")
    s = re.sub(r"[（）()]", "", s)
    s = re.sub(r"[^\u4e00-\u9fa5a-zA-Z0-9]+", "-", s)
    return s.strip("-")


def call(skill_dir, tool, args):
    p = subprocess.run(
        [sys.executable, "tencentdocs.py", "tdoc_call", "sheet-mcp", tool, json.dumps(args)],
        cwd=skill_dir,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    d = json.loads(p.stdout)
    if "error" in d:
        raise RuntimeError(f"{tool}: {d['error']}")
    return json.loads(d["result"]["content"][0]["text"])


def parse_anchor(display_range):
    """'00001c$B4:B4' → (row=3, col=1)"""
    m = re.search(r"\$([A-Z]+)(\d+)", display_range or "")
    if not m:
        return None
    letters, row = m.group(1), int(m.group(2))
    col = 0
    for ch in letters:
        col = col * 26 + (ord(ch) - 64)
    return row - 1, col - 1


def save_webp(url, dest):
    import urllib.request
    from PIL import Image

    req = urllib.request.Request(
        url, headers={"Referer": "https://docs.qq.com/", "User-Agent": "Mozilla/5.0"}
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read()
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
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    img.save(dest, "WEBP", quality=85, method=6)
    return w / h < 5


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skill-dir", required=True)
    ap.add_argument("--file-id", required=True)
    args = ap.parse_args()

    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    manifest = {}
    if os.path.exists(MANIFEST):
        manifest = json.load(open(MANIFEST, encoding="utf-8"))

    done = restored = failed = 0
    for sid, name in SHEETS:
        sheet_slug = slug(name)
        try:
            objs = call(
                args.skill_dir,
                "get_sheet_object_list",
                {"file_id": args.file_id, "sheet_id": sid, "object_types": ["float_image"]},
            ).get("objects", [])
        except Exception as e:
            print(f"! {name} 读取对象失败: {e}")
            continue
        floats = [o for o in objs if o.get("object_type") == "float_image"]
        if not floats:
            continue
        print(f"· {name}: {len(floats)} 张浮图")

        for o in floats:
            anchor = parse_anchor(o.get("display_range"))
            if not anchor:
                print(f"  ! 无法解析锚点 {o.get('display_range')}")
                continue
            row, col = anchor
            dest_name = f"f{row:03d}-c{col:02d}.webp"
            dest = os.path.join(IMG_ROOT, sheet_slug, dest_name)
            rel = f"{sheet_slug}/{dest_name}"

            if rel in manifest.get(name, {}).values() or os.path.exists(dest):
                manifest.setdefault(name, {})[f"{row}-{col}"] = rel
                continue

            w_px = max(1, round((o.get("float_image_width") or 0) / EMU_PER_PX))
            h_px = max(1, round((o.get("float_image_height") or 0) / EMU_PER_PX))

            converted = False
            try:
                call(
                    args.skill_dir,
                    "convert_float_image_to_cell_image",
                    {
                        "file_id": args.file_id,
                        "sheet_id": sid,
                        "drawing_id": o["object_id"],
                        "row_index": row,
                        "col_index": col,
                    },
                )
                converted = True
                data = call(
                    args.skill_dir,
                    "get_cell_data",
                    {
                        "file_id": args.file_id,
                        "sheet_id": sid,
                        "start_row": row,
                        "start_col": col,
                        "end_row": row,
                        "end_col": col,
                        "return_csv": False,
                    },
                )
                url = ""
                for c in data.get("cells", []):
                    if c.get("image_url"):
                        url = c["image_url"]
                        break
                if not url:
                    print(f"  ! {name} r{row}c{col} 转换后仍无图片地址")
                    continue
                keep = save_webp(url, dest)
                if not keep:
                    print(f"  - {name} r{row}c{col} 判定为横幅，跳过")
                    continue
                manifest.setdefault(name, {})[f"{row}-{col}"] = rel
                # 逐张落盘，避免中途失败丢清单
                json.dump(manifest, open(MANIFEST, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
                done += 1
                print(f"  ✓ r{row}c{col} → {rel}")
            except Exception as e:
                failed += 1
                print(f"  ! {name} r{row}c{col} 失败: {type(e).__name__} {e}")
            finally:
                if converted:
                    try:
                        call(
                            args.skill_dir,
                            "convert_cell_image_to_float_image",
                            {
                                "file_id": args.file_id,
                                "sheet_id": sid,
                                "row_index": row,
                                "col_index": col,
                                "width": w_px,
                                "height": h_px,
                            },
                        )
                        restored += 1
                    except Exception as e:
                        print(f"  !! 还原失败 {name} r{row}c{col}: {e}")
            time.sleep(0.4)

    json.dump(manifest, open(MANIFEST, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    total = sum(len(v) for v in manifest.values())
    print(f"\n完成：新增 {done} 张，还原 {restored} 张，失败 {failed}，清单共 {total} 张")


if __name__ == "__main__":
    main()
