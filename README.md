## What is this?

It's a site with all the perks, spells, and enemies in Noita that has the same layout as the in-game progress page.

It helps you find the stuff to unlock for 100% progress achievements. You can also click the icons to go to the
corresponding wiki page - so it can act as a quick cheatsheet for finding a wiki page.

### Progress tracking

Every perk, spell and enemy can be marked as collected, and the whole state lives in the browser - there
is no backend. All of it is stored under a single `localStorage` key, `noita-progress:settings`, holding
three independent lists of collected ids (`perks`, `spells`, `enemies`) and the state of the checkboxes
below. Progress saved by older versions of the site is migrated automatically.

Two checkboxes sit next to the search field:

* **Select** (off by default) - when it is on, clicking an icon marks it as collected instead of opening
  its wiki page. The same click marks it again as not collected. Each table keeps its own list, so a
  spell never counts as a perk.
* **Spoilers** (off by default) - when it is off, entries that are not collected yet are drawn as plain
  dark tiles; hovering one reveals it until the pointer leaves. When it is on, everything is visible,
  which is the classic view of the site.

Collected entries are always visible and carry a small yellow dot; the header of every table counts how
many of its entries are collected and shows the corresponding percentage.

### Importing an existing save

The **Import save** control next to the checkboxes reads what your own Noita save already unlocked and
marks it as collected. It merges with what is marked already, so nothing gets lost on a second import.

The file picker accepts several files at once, and two kinds are understood:

* `save00/stats/_stats.salakieli` - the persistent stats. It holds one counter per thing that happened,
  so it brings the spells that were cast at least once and the enemies that were killed at least once.
  The file is encrypted with AES-128-CTR (key `SecretsOfTheAllS`, IV `ThreeEyesAreWatc`, both truncated
  by the game to 16 bytes) and is decrypted in the browser with the Web Crypto API, so it needs
  `https` or `localhost` to work. Nothing is uploaded anywhere.
* the files of `save00/persistent/flags/` - empty marker files, one per unlocked spell (`action_*`),
  picked perk (`perk_picked_*`) and beaten boss. Selecting all of them (`Ctrl+A` in the folder) is the
  most complete import, and it is the only source of perks: unlike spells and enemies, the stats file
  does not track them.

### How to set up a dev environment

It's pretty simple! You have to make sure you have `python3` installed, and then install the requirements
with `pip3 install -r requirements.txt`.

### How to update Wiki links

All the links are generated based on translations scraped from the game files - `common.csv`.

The actual code (and the template URLs) can be found
in [scraper/perks.py](scraper/perks.py), [scraper/spells.py](scraper/spells.py),
and [scraper/enemies.py](scraper/enemies.py).

After changing the code, re-generate the icons data with `python3 scraper/generate_icons_json.py`

### Enemy health and spawn locations

The tooltip of an enemy also shows its health and the places it spawns in. That data is not in the game
files - it is scraped from the wiki page
[Enemy Information Table](https://noita.wiki.gg/wiki/Enemy_Information_Table) and stored next to the icons
in `src/icons.json` (as `health` and `spawn_locations`).

It only touches the entries of `enemies`, so it can be re-run on its own - and
`scraper/generate_icons_json.py` runs it as its last step, so a full regeneration keeps the data:

```sh
python3 scraper/enemy_info.py
```

### What to do when a new version of the game is released

The scraper needs two things to generate all the icons:

* the extracted contents of `data.wak` - a `data/` directory
* the `common.csv` file

It's expecting them both in the root directory, right next to this `README.md` file.

After that, re-generate the icons data with `python3 scraper/generate_icons_json.py`

### Python environment for the scrapers

The scrapers only need the dependencies from `requirements.txt`, so they get a local virtual environment:

```sh
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt   # Windows
.venv/bin/python -m pip install -r requirements.txt           # Linux/macOS
```
