#!/usr/bin/env python3
"""创建自包含的 WeChat Article Remotion 视频项目。

不依赖任何兄弟 skill：字体和 SFX 均从本 skill 的 assets/ 复制。
Windows / macOS / Linux 通用，用 python 运行即可。
"""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
TEMPLATE_DIR = SKILL_DIR / "templates/remotion-project"


def copy_tree(src: Path, dst: Path) -> None:
    for item in src.rglob("*"):
        if "node_modules" in item.parts or "renders" in item.relative_to(src).parts and item.suffix in {".mp4", ".png"}:
            continue
        rel = item.relative_to(src)
        target = dst / rel
        if item.is_dir():
            target.mkdir(parents=True, exist_ok=True)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, target)


def main() -> None:
    ap = argparse.ArgumentParser(description="创建 WeChat Article Remotion 项目脚手架（自包含）")
    ap.add_argument("--project-dir", required=True, help="新项目目录")
    ap.add_argument("--title", default="公众号文章视频")
    ap.add_argument("--article-url", default="")
    ap.add_argument("--theme", default="studio", choices=["studio", "dark", "guofeng"])
    ap.add_argument("--force", action="store_true", help="目录非空时覆盖模板文件")
    ap.add_argument("--install", action="store_true", help="脚手架创建后自动执行 npm install")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    if project.exists() and any(project.iterdir()) and not args.force:
        raise SystemExit(f"{project} 已存在且非空。加 --force 覆盖模板文件。")
    project.mkdir(parents=True, exist_ok=True)
    copy_tree(TEMPLATE_DIR, project)

    # 播种本 skill 自带字体和 SFX
    for sub in ("fonts", "sfx"):
        src_dir = SKILL_DIR / "assets" / sub
        dst_dir = project / "public/assets" / sub
        dst_dir.mkdir(parents=True, exist_ok=True)
        for f in src_dir.iterdir():
            if f.is_file() and f.suffix.lower() not in {".md"}:
                shutil.copy2(f, dst_dir / f.name)

    (project / "public/assets/article-images").mkdir(parents=True, exist_ok=True)
    (project / "manifest.json").write_text(
        json.dumps({"title": args.title, "articleUrl": args.article_url, "theme": args.theme}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"脚手架完成：{project}")
    if args.install:
        npm = "npm.cmd" if shutil.os.name == "nt" else "npm"
        subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=str(project), check=True)
        print("npm install 完成。")
    else:
        print(f"下一步：cd {project} && npm install")


if __name__ == "__main__":
    main()
