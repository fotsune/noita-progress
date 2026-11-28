import PropTypes from "prop-types";

import styles from "./SaveStats.module.css";

// The totals a stats file keeps, in the order they are worth reading. The best
// run is the only place the game records a record, so it goes into the hints.
function chips(stats) {
  return [
    { label: "Wins", value: stats.wins, hint: "Endings the stats file has seen" },
    { label: "Deaths", value: stats.deaths },
    { label: "Streak", value: stats.streak, hint: `Best streak: ${stats.best.streak}` },
    { label: "Playtime", value: stats.playtime, hint: `Best run: ${stats.best.playtime}` },
    { label: "HP", value: stats.hp, hint: `Most HP in one run: ${stats.best.hp}` },
    { label: "Gold", value: stats.gold, hint: `Most gold in one run: ${stats.best.gold}` },
    { label: "Kills", value: stats.kills, hint: `Most kills in one run: ${stats.best.kills}` },
    { label: "Items", value: stats.items },
    { label: "Places", value: stats.places },
    { label: "Hearts", value: stats.heartContainers },
  ];
}

// What the imported save says about the player, next to the control that read it.
export default function SaveStats({ stats }) {
  return (
    <div className={styles.stats} role="group" aria-label="Save statistics">
      {chips(stats).map(({ label, value, hint }) => (
        <span className={styles.chip} key={label} title={hint}>
          <span className={styles.label}>{label}</span>
          <span className={styles.value}>{value}</span>
        </span>
      ))}
    </div>
  );
}

SaveStats.propTypes = {
  stats: PropTypes.shape({
    wins: PropTypes.number,
    deaths: PropTypes.number,
    streak: PropTypes.number,
    playtime: PropTypes.string,
    hp: PropTypes.number,
    gold: PropTypes.number,
    kills: PropTypes.number,
    items: PropTypes.number,
    places: PropTypes.number,
    heartContainers: PropTypes.number,
    best: PropTypes.shape({
      playtime: PropTypes.string,
      hp: PropTypes.number,
      gold: PropTypes.number,
      kills: PropTypes.number,
      streak: PropTypes.number,
    }),
  }).isRequired,
};
