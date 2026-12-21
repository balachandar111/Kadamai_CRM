import React from "react";

const StatCard = ({
  title,
  value,
  subText,
  icon: Icon,
  variant = "blue", // blue, green, amber, purple, teal, rose
  prefix = "",
  suffix = "",
}) => {
  const formattedValue =
    typeof value === "number"
      ? prefix + value.toLocaleString("en-IN") + suffix
      : prefix + (value ?? "-") + suffix;

  return (
    <div className={`stat-card stat-${variant}`}>
      <div className="stat-card-top">
        <span className="stat-card-title">{title}</span>
        {Icon && (
          <div className="stat-card-icon">
            <Icon />
          </div>
        )}
      </div>
      <div className="stat-card-value">{formattedValue}</div>
      {subText && <div className="stat-card-sub">{subText}</div>}
    </div>
  );
};

export default StatCard;

