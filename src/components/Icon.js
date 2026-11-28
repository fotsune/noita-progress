import PropTypes from "prop-types";
import { Tooltip } from "react-tooltip";

import styles from "./Icon.module.css";
import heart from "../img/heart.png";

function loadImage(path) {
  return require(`../${path}`);
}

// The numbers a spell shows, in the order they are worth reading. The wiki lists a
// dozen more (gravity, mass, friction, bounces), but all of them at once turns the
// tooltip into a wall, so only these three groups stay, with a gap between them.
const DAMAGE_SOURCES = [
  "damageProjectile",
  "damageExplosion",
  "damageFire",
  "damageSlice",
  "damageElectric",
  "damageMelee",
  "damageHoly",
  "damageIce",
  "damageDrill",
  "damageHealing",
];

const STAT_GROUPS = [
  // A spell names its type either "name" or "type", depending on the page.
  ["name", "type", "manaDrain", "uses"],
  [...DAMAGE_SOURCES, "radius", "speedMod"],
  ["castDelay", "rechargeDelay", "spread", "spreadMod", "speedMin"],
];

// The kept numbers of a spell, one list per group, groups without any dropped.
export function statGroups(stats) {
  return STAT_GROUPS.map((sources) =>
    sources.flatMap((source) => stats.filter((stat) => stat.source === source))
  ).filter((group) => group.length > 0);
}

// Enemy health comes as one entry per biome it differs in; "Normal" is the default one,
// so it is not worth repeating next to the number.
export function biomeLabel(where) {
  return where && where !== "Normal" ? where : null;
}

export default function Icon({
  prefix,
  icon,
  disabled = false,
  collected,
  selectMode = false,
  hidden = false,
  usage,
  usageLabel = "Used",
  onToggle,
}) {
  // The game has the same quirk - it's counted in the header, but not actually displayed
  if (icon.id === "turret_right") {
    return null;
  }

  const handleClick = () => {
    if (disabled) {
      return;
    }

    // In select mode a click marks the entry instead of leaving for the wiki.
    if (selectMode && onToggle) {
      onToggle(icon.id);
      return;
    }

    if (!icon.wiki_url) {
      return;
    }

    window.open(icon.wiki_url, "_blank");
  };

  const id = `${prefix}-${icon.id}`;
  const health = icon.health || [];
  const locations = icon.spawn_locations || [];
  const groups = statGroups(icon.stats || []);

  return (
    <>
      <div
        className={styles.container}
        aria-disabled={disabled}
        data-collected={collected ? "true" : undefined}
        data-hidden={hidden ? "true" : undefined}
        id={id}
        onClick={handleClick}
      >
        {icon.background_path ? (
          <img
            src={loadImage(icon.background_path)}
            alt={icon.name}
            className={styles.background}
          />
        ) : null}
        <img
          src={loadImage(icon.image_path)}
          alt={icon.name}
          className={styles.icon}
        />
      </div>
      {!disabled && (
        <Tooltip
          place="bottom"
          offset={29}
          anchorId={id}
          className={styles.tooltip}
          classNameArrow={styles.tooltipArrow}
        >
          <div>
            <div className={styles.name}>{icon.name || icon.id}</div>
            {icon.description ? (
              <div className={styles.description}>{icon.description}</div>
            ) : null}
            {typeof usage === "number" ? (
              <div className={styles.stat}>
                <span className={styles.statLabel}>{usageLabel}</span>
                {usage} {usage === 1 ? "time" : "times"}
              </div>
            ) : null}
            {health.length ? (
              <div className={styles.stat}>
                <span className={styles.statLabel}>Health</span>
                {health.map(({ where, health: value }, index) => (
                  <span key={index}>
                    {index > 0 ? " / " : null}
                    {value}
                    <img src={heart} alt="" className={styles.heart} />
                    {biomeLabel(where) ? ` (${biomeLabel(where)})` : null}
                  </span>
                ))}
              </div>
            ) : null}
            {/* The numbers of the spell, straight from its wiki infobox, each with
                the icon the game uses for it. */}
            {groups.map((group, index) => (
              <div className={styles.statGroup} key={index}>
                {group.map(({ label, value, icon: source }, row) => (
                  <div className={styles.stat} key={`${label}-${row}`}>
                    {source ? (
                      <img
                        src={loadImage(source)}
                        alt=""
                        className={styles.statIcon}
                      />
                    ) : null}
                    <span className={styles.statLabel}>{label}</span>
                    {value}
                  </div>
                ))}
              </div>
            ))}
            {locations.length ? (
              <div className={styles.stat}>
                <span className={styles.statLabel}>Spawns in</span>
                {locations.join(", ")}
              </div>
            ) : null}
            {typeof collected === "boolean" ? (
              <div className={styles.state}>
                {collected ? "Collected" : "Not collected yet"}
              </div>
            ) : null}
            {selectMode ? (
              <div className={styles.wiki}>
                {collected ? "Click to unmark it" : "Click to mark it as collected"}
              </div>
            ) : null}
            {!selectMode && icon.wiki_url ? (
              <div className={styles.wiki}>
                Wiki page available, click the icon!
              </div>
            ) : null}
          </div>
        </Tooltip>
      )}
    </>
  );
}

Icon.propTypes = {
  prefix: PropTypes.string.isRequired,
  icon: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string,
    stats: PropTypes.arrayOf(
      PropTypes.shape({
        source: PropTypes.string,
        label: PropTypes.string,
        value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        icon: PropTypes.string,
      })
    ),
  }).isRequired,
  disabled: PropTypes.bool,
  collected: PropTypes.bool,
  selectMode: PropTypes.bool,
  hidden: PropTypes.bool,
  usage: PropTypes.number,
  usageLabel: PropTypes.string,
  onToggle: PropTypes.func,
};
