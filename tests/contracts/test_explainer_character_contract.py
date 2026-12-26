"""Contract: a cut can carry a transparent character clip, and video_compose hands Remotion the file."""

import json
import re
from pathlib import Path

import jsonschema
import pytest

from schemas.artifacts import load_schema, validate_artifact
from tools.video.video_compose import VideoCompose

COMPONENT = (
    Path(__file__).resolve().parents[2] / "remotion-composer" / "src" / "components" / "CharacterLayer.tsx"
).read_text(encoding="utf-8")


def _artifact(character: dict) -> dict:
    return {
        "version": "1.0",
        "render_runtime": "remotion",
        "cuts": [
            {"id": "c1", "source": "", "in_seconds": 0, "out_seconds": 1, "type": "text_card", "text": "x", "character": character}
        ],
    }


def test_schema_and_component_declare_the_same_fields():
    body = re.search(r"^export interface CutCharacter \{(.*?)^\}", COMPONENT, re.S | re.M).group(1)
    schema = load_schema("edit_decisions")["properties"]["cuts"]["items"]["properties"]["character"]
    assert set(re.findall(r"^  (\w+)\??:", body, re.M)) == set(schema["properties"])


@pytest.mark.parametrize(
    "character",
    [{"src": "a.webm"}, {"src": "a.webm", "side": "left", "height": 0.5, "loop": False, "source_in_seconds": 1.5}],
)
def test_valid_character_passes(character):
    validate_artifact("edit_decisions", _artifact(character))


@pytest.mark.parametrize(
    "character",
    [{}, {"src": ""}, {"src": "a.webm", "side": "top"}, {"src": "a.webm", "height": 0}, {"src": "a.webm", "scale": 1}],
)
def test_invalid_character_is_rejected(character):
    with pytest.raises(jsonschema.ValidationError):
        validate_artifact("edit_decisions", _artifact(character))


def test_character_clip_is_staged_for_remotion(tmp_path):
    clip = tmp_path / "talk.webm"
    clip.write_bytes(b"clip")
    props = json.loads(json.dumps(_artifact({"src": str(clip)})))
    public = tmp_path / "public"
    assert VideoCompose._stage_remotion_media(props, public) == 1
    assert (public / props["cuts"][0]["character"]["src"]).read_bytes() == b"clip"
