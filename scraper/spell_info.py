"""Add the wiki's spell statistics to src/icons.json.

The wiki page of every spell shows an infobox with the numbers the game uses:
type, mana drain, uses, damage, explosion radius, cast delay, recharge time and
so on. Every number is one ``pi-data`` block - an icon, a label and a value - so
it is scraped the same way for every spell:

    python3 scraper/spell_info.py

Every spell of src/icons.json is looked up by its own ``wiki_url``, and the
numbers end up in its ``stats`` list, in the order the wiki shows them. Delays
are taken in seconds, which is the second number the wiki prints. The icons of
the labels are downloaded to src/img/spell_stats/, because they are part of the
game's look and the wiki is not a CDN we want to hotlink.

The pages are cached in .tmp/wiki-cache, so a second run only asks for what is
missing: delete the directory to start over.
"""

import json
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser

ICONS_PATH = "src/icons.json"
ICON_DIR = "img/spell_stats"
CACHE_DIR = ".tmp/wiki-cache"
WIKI = "https://noita.wiki.gg"

USER_AGENT = "noita-progress/1.0 (spell metadata scraper)"
WORKERS = 2
ATTEMPTS = 5
# The wiki answers 429 when asked too fast, so requests are spaced out.
PAUSE = 0.3
last_request = 0.0

# Blocks of the infobox that are not a number of the spell: the page itself
# (icon, description), where to buy it, and the spawn chance chart.
SKIPPED_SOURCES = {"image", "description", "baseName", "spellTier", "price", "id"}
# Where to find or how to unlock a spell is a spoiler of its own, so it stays out.
SKIPPED_SOURCES.add("unlockCondition")

# Labels of our own: a few blocks have none in the infobox at all (the material
# spells say where they can be found under a bare list), and a tooltip reads
# better without the "Explosion" the wiki puts in front of the radius.
SOURCE_LABELS = {"biomes": "Spawns in", "radius": "Radius"}

# Wiki titles the generated ones miss: the game says "Anti-gravity", the wiki
# "Anti-Gravity", and the four weakening curses share one page.
WIKI_TITLES = {
    "GRAVITY_ANTI": "Anti-Gravity",
    "HOMING_SHORT": "Short-range_Homing",
    "AUTOAIM": "Auto-Aim",
    "FIREBALL_RAY_LINE": "Two-Way_Fireball_Thrower",
    "CURSE_WITHER_PROJECTILE": "Weakening_Curse",
    "CURSE_WITHER_EXPLOSION": "Weakening_Curse",
    "CURSE_WITHER_MELEE": "Weakening_Curse",
    "CURSE_WITHER_ELECTRICITY": "Weakening_Curse",
}

WHITESPACE = re.compile(r"\s+")

cache_lock = threading.Lock()


class InfoboxParser(HTMLParser):
    """Collect the (source, label, icon, value) blocks of the first infobox.

    The blocks nest - a value can hold spans and divs of its own - so the
    parser keeps the depth of the block it is in instead of pattern matching
    the HTML, which would give up on the first nested div.
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []
        self.boxes = []
        self.box = None
        self.in_box = False
        self.box_depth = 0
        self.item = None
        self.items_depth = 0
        self.in_label = False
        self.in_style = False
        self.label = []
        self.value = []
        self.seconds = None
        self.in_seconds = False
        self.seconds_depth = 0
        self.icon = None
        self.icon_url = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = (attributes.get("class") or "").split()

        # The page has sidebars of its own, so the box is the aside that says infobox.
        if tag == "aside" and "portable-infobox" in classes:
            self.box = []
            self.boxes.append(self.box)
            self.in_box = True
            self.box_depth = 0

        if not self.in_box:
            return

        if tag == "style":
            self.in_style = True

        if tag == "span" and "seconds" in classes and self.item is not None:
            # The frames-and-seconds pairs of the wiki: seconds is what we show.
            self.in_seconds = True
            self.seconds_depth = 1
            self.seconds = ""
        elif self.in_seconds and tag == "span":
            self.seconds_depth += 1

        if tag == "div" and self.in_box:
            self.box_depth += 1
            if self.item is None and "pi-data" in classes and attributes.get("data-source"):
                self.item = {"source": attributes["data-source"], "label": "", "value": ""}
                self.items_depth = self.box_depth
                self.label, self.value = [], []
                self.seconds = None
                self.in_seconds = False
                self.icon = self.icon_url = None

        if self.item is None:
            return

        if tag == "h3" and "pi-data-label" in classes:
            self.in_label = True
        elif self.in_label and tag == "img" and self.icon is None:
            self.icon = attributes.get("alt")
            self.icon_url = attributes.get("src")

    def handle_endtag(self, tag):
        if not self.in_box:
            return

        if tag == "style":
            self.in_style = False

        if tag == "span" and self.in_seconds:
            self.seconds_depth -= 1
            if self.seconds_depth == 0:
                self.in_seconds = False

        if tag == "h3" and self.in_label:
            self.in_label = False

        if tag == "div" and self.in_box:
            if self.item is not None and self.box_depth == self.items_depth:
                self.finish_item()
            self.box_depth -= 1
        if tag == "aside" and self.in_box:
            # The box ends with it, not with the depth: its sections are siblings.
            self.in_box = False
            self.box = None

    def handle_startendtag(self, tag, attrs):
        # <div /> is written and closed in one go, so it must not leave its depth behind.
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_data(self, data):
        if not self.in_box or self.item is None or self.in_style:
            return
        if self.in_seconds:
            self.seconds += data
        elif self.in_label:
            self.label.append(data)
        else:
            self.value.append(data)

    def finish_item(self):
        item = self.item
        self.item = None
        label = WHITESPACE.sub(" ", "".join(self.label)).strip()
        item["label"] = re.sub(r"\s*\u24d8\s*$", "", label)
        value = WHITESPACE.sub(" ", "".join(self.value)).strip()
        # A range like 90-108 reads better with the spaces the wiki draws around it.
        value = re.sub(r"(?<=\d)-(?=\d)", " - ", value)
        if self.seconds:
            # The wiki marks a total with =, which is not a sign.
            number = WHITESPACE.sub("", self.seconds).lstrip("=")
            if number and not number.endswith("s"):
                number += "s"
            value = re.sub(r"(?<=\d)-(?=\d)", " - ", number)
        item["value"] = value
        item["icon"] = self.icon
        item["icon_url"] = self.icon_url
        if item["value"] and self.box is not None:
            self.box.append(item)
            self.items.append(item)


def cache_path(url):
    name = re.sub(r"[^A-Za-z0-9_.-]+", "_", url.split("/wiki/", 1)[-1])
    return f"{CACHE_DIR}/{name}.html"


def fetch(url, download=True):
    """The HTML of a wiki page, from the cache when a previous run got it."""
    path = cache_path(url)
    with cache_lock:
        try:
            with open(path, encoding="utf-8") as f:
                return f.read()
        except FileNotFoundError:
            pass
    if not download:
        raise FileNotFoundError(path)

    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last = None
    for _ in range(ATTEMPTS):
        try:
            with cache_lock:
                global last_request
                wait = last_request + PAUSE - time.monotonic()
                if wait > 0:
                    time.sleep(wait)
                last_request = time.monotonic()
            with urllib.request.urlopen(request, timeout=60) as response:
                page = response.read().decode("utf-8")
            with cache_lock:
                with open(path, "w", encoding="utf-8", newline="") as f:
                    f.write(page)
            return page
        except urllib.error.HTTPError as error:
            # A missing page will not appear on a retry.
            if error.code == 404:
                raise
            if error.code == 429:
                time.sleep(5)
            last = error
        except OSError as error:
            last = error
    raise last


VARIANT = re.compile(r"^(.*?)(\d+)?$")


def variants(box):
    """Split one infobox into its variants.

    The wiki repeats the whole block of numbers of the second variant of a spell
    with a 2 after every name (``name2``, ``manaDrain2``), the third with a 3,
    so the number at the end of the source tells the variants apart.
    """
    groups = {}
    for item in box:
        match = VARIANT.match(item["source"])
        number = match.group(2) or "1"
        groups.setdefault(number, []).append({**item, "source": match.group(1)})
    return [groups[number] for number in sorted(groups, key=int)]


def kept(box):
    """The numbers of one infobox, without the blocks that are not one."""
    stats = []
    seen = set()
    for item in box:
        if item["source"] in SKIPPED_SOURCES or item["source"] in seen:
            continue
        seen.add(item["source"])
        if item["source"] in SOURCE_LABELS:
            item["label"] = SOURCE_LABELS[item["source"]]
        elif not item["label"].strip():
            item["label"] = item["source"]
        stats.append(item)
    return stats


def parse_stats(page, wanted=None):
    """The numbers of the spell, in the order the wiki lists them.

    One page can show several variants of a spell (the same projectile without
    and with a trigger, the tiers of a bomb), and each closed block of numbers
    ends with the game id it belongs to - so the block naming our id is the one
    we want. A page with a single unnamed block is taken as it is.
    """
    parser = InfoboxParser()
    parser.feed(page)

    groups = []
    for box in parser.boxes:
        for group in variants(box):
            numbers = kept(group)
            if numbers:
                ids = [item["value"].upper() for item in group if item["source"] == "id"]
                groups.append((ids[0] if ids else None, numbers))
    if not groups:
        return []

    wanted = (wanted or "").upper()
    for name, numbers in groups:
        if wanted and name == wanted:
            return numbers
    return groups[0][1]


def download_icons(items, session):
    """Fetch the label icons once and point the items at the copies in src/."""
    for item in items:
        url = item.pop("icon_url", None)
        if not url:
            item["icon"] = None
            continue
        if url not in session:
            name = url.split("/images/", 1)[-1].split("?")[0]
            name = re.sub(r"[^A-Za-z0-9_.-]+", "_", name)
            target = f"{ICON_DIR}/{name}"
            full = url if url.startswith("http") else WIKI + url
            request = urllib.request.Request(full, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read()
            with cache_lock:
                with open("src/" + target, "wb") as f:
                    f.write(data)
            session[url] = target
        item["icon"] = session[url]
    return items


def main():
    with open(ICONS_PATH, encoding="utf-8") as f:
        icons = json.load(f)

    for spell in icons["spells"]:
        if spell["id"] in WIKI_TITLES:
            spell["wiki_url"] = f"{WIKI}/wiki/{WIKI_TITLES[spell['id']]}"

    with_url = [spell for spell in icons["spells"] if spell.get("wiki_url")]
    pages = {}
    failed = {}

    def load(spell):
        try:
            return spell["id"], fetch(spell["wiki_url"])
        except Exception as error:  # a dead page must not stop the run
            return spell["id"], error

    done = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        for spell_id, page in pool.map(load, with_url):
            done += 1
            if isinstance(page, Exception):
                failed[spell_id] = str(page)
            else:
                pages[spell_id] = page
            if done % 50 == 0 or done == len(with_url):
                print(f"{done}/{len(with_url)} pages", file=sys.stderr)

    session = {}
    empty = []
    for spell in icons["spells"]:
        page = pages.get(spell["id"])
        stats = parse_stats(page, spell["id"]) if page else []
        if not stats:
            empty.append(spell["id"])
        spell["stats"] = download_icons(stats, session)

    # Keep the file byte-identical to the one the icon generator writes: CRLF and
    # a 4 space indent. newline="" so Python leaves our line breaks alone.
    text_of = json.dumps(icons, indent=4, ensure_ascii=True) + "\n"
    with open(ICONS_PATH, "w", encoding="utf-8", newline="") as f:
        f.write(text_of.replace("\n", "\r\n"))

    print(
        f"{len(icons['spells']) - len(empty)} of {len(icons['spells'])} spells filled",
        file=sys.stderr,
    )
    if failed:
        print(f"pages that failed: {failed}", file=sys.stderr)
    if empty:
        print(f"pages with no numbers: {', '.join(empty)}", file=sys.stderr)


if __name__ == "__main__":
    main()
