"""Add enemy health and spawn locations to src/icons.json.

The data comes from the wiki page "Enemy Information Table", which lists every
enemy by its game id next to its health (sometimes per biome) and the places it
spawns in. Run it after scraper/generate_icons_json.py, or whenever the wiki
table changes:

    python3 scraper/enemy_info.py
"""

import html
import json
import re
import sys
import urllib.request

WIKI_URL = "https://noita.wiki.gg/wiki/Enemy_Information_Table"
ICONS_PATH = "src/icons.json"

USER_AGENT = "noita-progress/1.0 (icon metadata scraper)"

# Icon ids the game uses against the ids the wiki table lists for the same enemy.
WIKI_IDS = {
    "miner_chef": "cook",
    "pebble_physics": "pebble",
    "basebot_sentry": "sentry",
    "basebot_hidden": "hidden",
    "basebot_neutralizer": "neutralizer",
    "basebot_soldier": "soldier",
    "turret_left": "turret",
    "turret_right": "turret",
}

HP_DIV = re.compile(r'<div class="hp">(.*?)</div>', re.S)
HP_VALUE = 'class="hp-value"'
TAG = re.compile(r"<[^>]+>")
WHITESPACE = re.compile(r"\s+")


def fetch_html(url=WIKI_URL):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read().decode("utf-8")


def cell_text(cell):
    """Strip the markup of a cell and collapse its whitespace."""
    return WHITESPACE.sub(" ", html.unescape(TAG.sub(" ", cell))).strip()


def split_locations(text):
    """The wiki separates spawn locations with bullets; drop the empty result."""
    return [part.strip() for part in text.split("\u2022") if part.strip()]


def parse_health(cell):
    """Turn the health cell into [{"where": ..., "health": ...}, ...].

    The cell is a run of small blocks: a biome name (or nothing) followed by a
    value. An enemy whose health does not depend on the biome is a single block
    with no name, one that does gets one block per biome in order.
    """
    groups = []
    where = []
    for block in HP_DIV.findall(cell):
        text = cell_text(block)
        if HP_VALUE in block:
            if text:
                groups.append({"where": " / ".join(where) or None, "health": text})
            where = []
        elif text:
            where.append(text)

    return groups


def parse_table(page):
    """Return {enemy id: {"health": [...], "spawn_locations": [...]}} for the whole table."""
    table = re.search(r"<table.*?</table>", page, re.S)
    if not table:
        raise ValueError("no table found on the page")

    info = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", table.group(0), re.S):
        cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
        if len(cells) != 8:
            # The header row and any layout row that is not a real entry.
            continue

        enemy_id = cell_text(cells[2])
        if not enemy_id or enemy_id == "id":
            continue

        info[enemy_id] = {
            "health": parse_health(cells[3]),
            "spawn_locations": split_locations(cell_text(cells[6])),
        }

    return info


def apply_info(icons, info):
    """Write health and spawn locations onto every enemy the wiki table knows."""
    matched = 0
    for enemy in icons["enemies"]:
        found = info.get(WIKI_IDS.get(enemy["id"], enemy["id"]))
        if found is None:
            continue
        matched += 1
        enemy["health"] = found["health"]
        enemy["spawn_locations"] = found["spawn_locations"]
    return matched


def main():
    info = parse_table(fetch_html())

    with open(ICONS_PATH, encoding="utf-8") as f:
        icons = json.load(f)

    matched = apply_info(icons, info)

    # Keep the file byte-identical to the one the icon generator writes: CRLF and
    # a 4 space indent. newline="" so Python leaves our line breaks alone.
    text = json.dumps(icons, indent=4, ensure_ascii=True) + "\n"
    with open(ICONS_PATH, "w", encoding="utf-8", newline="") as f:
        f.write(text.replace("\n", "\r\n"))

    known = {WIKI_IDS.get(enemy["id"], enemy["id"]) for enemy in icons["enemies"]}
    unknown = sorted(set(info) - known)
    print(f"{matched} of {len(icons['enemies'])} enemies updated", file=sys.stderr)
    if unknown:
        print(f"in the table but not in the icons: {', '.join(unknown)}", file=sys.stderr)


if __name__ == "__main__":
    main()
