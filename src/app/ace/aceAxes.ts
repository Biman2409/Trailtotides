// The radar's eight axes, apart from the chart so a page can name them without loading it
export const AXIS_KEYS = ["stamina", "power", "strength", "agility", "water", "altitude", "focus", "nerve"] as const;
export const AXIS_NAMES = ["Stamina", "Power", "Strength", "Agility", "Water", "Altitude", "Focus", "Nerve"];
export const axisColor = (i: number) => `var(--ace-${AXIS_KEYS[i]})`;
