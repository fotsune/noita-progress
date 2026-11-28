import React from "react";
import PropTypes from "prop-types";
import Icon from "./Icon";

import styles from "./IconTable.module.css";

export default function IconTable({
  name,
  icons,
  columns,
  collected,
  selectMode = false,
  spoilers = true,
  counts,
  countLabel,
  onToggle,
}) {
  // To replicate the in-game behavior - 100.5% 186/185
  const totalCount = name === "Enemies" ? icons.length + 1 : icons.length;
  // Without collection tracking the header keeps the original "everything is unlocked" numbers.
  const doneCount = collected
    ? icons.filter((icon) => collected.has(icon.id)).length
    : totalCount;

  return (
    <div>
      <div className={styles.header}>
        <span className={styles.percent}>
          {name} - {Math.round((doneCount / icons.length) * 1000) / 10}%
        </span>{" "}
        <span className={styles.total}>
          {doneCount}/{icons.length}
        </span>
      </div>
      <div
        className={styles.table}
        style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
      >
        {icons.map((icon) => (
          <Icon
            key={icon.id}
            prefix={name}
            icon={icon}
            disabled={icon.disabled}
            collected={collected ? collected.has(icon.id) : undefined}
            selectMode={selectMode}
            // Uncollected entries stay hidden until the user asks for spoilers or hovers them.
            hidden={Boolean(collected) && !collected.has(icon.id) && !spoilers}
            // How often the imported save counted this entry, if it did.
            usage={counts ? counts[icon.id] : undefined}
            usageLabel={countLabel}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

IconTable.propTypes = {
  icons: PropTypes.array.isRequired,
  columns: PropTypes.number.isRequired,
  name: PropTypes.string.isRequired,
  collected: PropTypes.object,
  selectMode: PropTypes.bool,
  spoilers: PropTypes.bool,
  counts: PropTypes.object,
  countLabel: PropTypes.string,
  onToggle: PropTypes.func,
};
