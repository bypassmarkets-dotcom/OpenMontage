"""Thai text uses the bundled Thai fonts, and the step progress bar is a function of the frame.

The bundled Latin faces have no Thai glyphs, so Thai used to be drawn in whatever the rendering
machine had installed. The step bar eased with a CSS transition, which runs on wall-clock time, and
floored to fifths of the whole track, so a target of 72 settled at 60%.
Renders real frames. Skipped when Remotion is not installed.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

COMPOSER = Path(__file__).resolve().parents[2] / "remotion-composer"
STACK = re.compile(r"""(["`])([^"`\n]*,\s*(?:sans-serif|serif|monospace))\1""")


def test_every_font_stack_names_a_bundled_thai_face() -> None:
    stacks = [
        (path.name, match.group(2))
        for path in (COMPOSER / "src").rglob("*.tsx")
        for match in STACK.finditer(path.read_text(encoding="utf-8"))
    ]
    assert len(stacks) > 20
    missing = [s for s in stacks if "Kanit" not in s[1] and "Sarabun" not in s[1]]
    assert not missing, f"Thai text in these stacks depends on the machine's fonts: {missing}"


@pytest.fixture(scope="module")
def bundle(tmp_path_factory) -> Path:
    pytest.importorskip("PIL.Image")
    if not (shutil.which("npx") and (COMPOSER / "node_modules").exists()):
        pytest.skip("Remotion is not installed")
    out = tmp_path_factory.mktemp("bundle")
    subprocess.run(
        ["npx", "remotion", "bundle", "src/index.tsx", f"--out-dir={out}", "--log=error"],
        cwd=COMPOSER, check=True, capture_output=True,
    )
    return out


def _still(bundle: Path, tmp_path: Path, tag: str, frame: int, cut: dict, **props):
    from PIL import Image

    props_file = tmp_path / f"{tag}.json"
    props_file.write_text(json.dumps({"cuts": [{"id": "c", "in_seconds": 0, "out_seconds": 4, **cut}], **props}))
    png = tmp_path / f"{tag}.png"
    subprocess.run(
        ["npx", "remotion", "still", str(bundle), "Explainer", str(png), f"--props={props_file}", f"--frame={frame}", "--log=error"],
        cwd=COMPOSER, check=True, capture_output=True,
    )
    return Image.open(png).convert("RGB")


def test_thai_falls_back_to_the_bundled_face(bundle, tmp_path) -> None:
    from PIL import ImageChops

    cut = {"type": "text_card", "text": "วังสามหมอที่นี่"}
    fallback = _still(bundle, tmp_path, "fallback", 60, cut, themeConfig={"headingFont": "No Such Font"})
    kanit = _still(bundle, tmp_path, "kanit", 60, cut, themeConfig={"headingFont": "Kanit"})
    sarabun = _still(bundle, tmp_path, "sarabun", 60, cut, themeConfig={"headingFont": "Sarabun"})
    assert ImageChops.difference(fallback, kanit).getbbox() is None
    assert ImageChops.difference(fallback, sarabun).getbbox() is not None


@pytest.mark.parametrize("target", [72, 100])
def test_step_bar_settles_on_the_target(bundle, tmp_path, target) -> None:
    cut = {"type": "progress_bar", "progress": target, "animationStyle": "step", "accentColor": "#FF0000"}
    image = _still(bundle, tmp_path, f"step{target}", 110, cut)
    red = max(
        sum(1 for x in range(image.width) if image.getpixel((x, y)) == (255, 0, 0))
        for y in range(480, 600, 4)
    )
    assert red == pytest.approx(1344 * target / 100, abs=12)


def test_letter_by_letter_titles_keep_thai_marks_on_their_consonant() -> None:
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    source = (COMPOSER / "src/lib/graphemes.ts").read_text(encoding="utf-8")
    script = re.sub(r"\(text: string\): string\[\]", "(text)", source).replace("export ", "")
    script += 'console.log(JSON.stringify(["ผู้ยิ่ง", "น้ำ", "Ab c"].map(splitGraphemes)));'
    out = subprocess.run(["node", "-e", script], check=True, capture_output=True, text=True, encoding="utf-8").stdout
    assert json.loads(out) == [["ผู้", "ยิ่", "ง"], ["น้ำ"], ["A", "b", " ", "c"]]
    for path in (COMPOSER / "src").rglob("*.tsx"):
        assert not re.search(r"(?:title|text|Name)\.split\(\"\"\)", path.read_text(encoding="utf-8")), path.name


def test_no_component_uses_a_css_transition() -> None:
    for path in (COMPOSER / "src").rglob("*.tsx"):
        for value in re.findall(r"\btransition:\s*([\"'`][^\"'`]*[\"'`]|\n[^,]*)", path.read_text(encoding="utf-8")):
            assert value.strip("\"'`") == "none", f"{path.name}: {value.strip()}"
