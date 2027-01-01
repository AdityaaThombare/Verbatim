"""Check WCAG 2.1 AA contrast ratios for Verbatim CSS theme tokens.

Adapted from uwb-trust/tools/contrast_check.py (disclosed in DISCLOSURES.md).
"""
from __future__ import annotations

import re
from pathlib import Path

THEME_FILE = Path(__file__).resolve().parents[1] / "src" / "styles" / "index.css"
COLOR_RE = re.compile(
    r"#(?P<hex>[0-9a-fA-F]{6})\b|rgba?\(\s*(?P<r>\d+)\s*,\s*(?P<g>\d+)\s*,\s*(?P<b>\d+)\s*(?:,\s*(?P<a>[\d.]+)\s*)?\)",
    re.I,
)


def parse_color(value: str) -> tuple[float, float, float, float]:
    match = COLOR_RE.fullmatch(value.strip())
    if not match:
        raise ValueError(f"Unsupported color token value: {value}")
    if match.group("hex"):
        raw = match.group("hex")
        return tuple(int(raw[index : index + 2], 16) / 255 for index in (0, 2, 4)) + (1.0,)
    return (
        int(match.group("r")) / 255,
        int(match.group("g")) / 255,
        int(match.group("b")) / 255,
        float(match.group("a") or 1),
    )


def composite(
    foreground: tuple[float, float, float, float],
    background: tuple[float, float, float, float],
) -> tuple[float, float, float]:
    alpha = foreground[3]
    return tuple(foreground[i] * alpha + background[i] * (1 - alpha) for i in range(3))  # type: ignore[return-value]


def luminance(rgb: tuple[float, float, float]) -> float:
    linear = []
    for channel in rgb:
        linear.append(channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4)
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def ratio(
    foreground: tuple[float, float, float, float],
    background: tuple[float, float, float, float],
) -> float:
    bg = background[:3]
    fg = composite(foreground, background)
    high, low = sorted((luminance(fg), luminance(bg)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def token_block(source: str, selector: str) -> dict[str, str]:
    match = re.search(selector + r"\s*\{([^}]*)\}", source)
    if not match:
        raise ValueError(f"Theme block not found: {selector}")
    return dict(re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", match.group(1)))


def main() -> int:
    source = THEME_FILE.read_text(encoding="utf-8")
    tokens = token_block(source, r":root")

    text_pairs = [
        ("--ink-primary", "--bg-canvas"),
        ("--ink-primary", "--bg-surface"),
        ("--ink-primary", "--bg-subtle"),
        ("--ink-secondary", "--bg-canvas"),
        ("--ink-secondary", "--bg-surface"),
        ("--ink-muted", "--bg-canvas"),
        ("--ink-muted", "--bg-surface"),
        ("--ink-on-accent", "--accent-bg"),
        ("--ink-on-accent", "--accent-bg-hover"),
        ("--status-confirmed-text", "--status-confirmed-bg"),
        ("--status-unclear-text", "--status-unclear-bg"),
        ("--status-missing-text", "--status-missing-bg"),
    ]
    ui_pairs = [
        ("--status-confirmed-underline", "--status-confirmed-bg"),
        ("--status-unclear-underline", "--status-unclear-bg"),
    ]

    failed = False
    print("Foreground on background | Ratio | Required | Result")
    for foreground, background in text_pairs + ui_pairs:
        threshold = 4.5 if (foreground, background) in text_pairs else 3.0
        value = ratio(parse_color(tokens[foreground]), parse_color(tokens[background]))
        result = "PASS" if value >= threshold else "FAIL"
        failed |= result == "FAIL"
        print(f"{foreground} on {background} | {value:.2f}:1 | {threshold:.1f}:1 | {result}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
