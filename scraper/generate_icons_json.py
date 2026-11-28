import sys
import json

import enemy_info
import spell_info
from enemies import get_enemies
from perks import get_perks
from spells import get_spells

if __name__ == "__main__":
    icons = {
        "enemies": [enemy.to_dict() for enemy in get_enemies()],
        "perks": [perk.to_dict() for perk in get_perks()],
        "spells": [spell.to_dict() for spell in get_spells()],
    }
    with open("src/icons.json", "w") as f:
        json.dump(icons, f, indent=4)

    # Health and spawn locations of the enemies are not in the game files, so they
    # come from the wiki table; being offline should not fail the whole generation.
    try:
        enemy_info.main()
    except Exception as error:
        print(f"skipped enemy health and spawn locations: {error}", file=sys.stderr)

    # The numbers of a spell come from the infobox of its own wiki page, so they
    # are filled after the links are known; an offline run keeps the old ones.
    try:
        spell_info.main()
    except Exception as error:
        print(f"skipped spell numbers: {error}", file=sys.stderr)
