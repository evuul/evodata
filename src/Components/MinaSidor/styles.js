// Shared card, form and status styles for account views.
export const cardBase = {
  background: "var(--panel)",
  borderRadius: "16px",
  border: "1px solid var(--edge)",
};

export const equalHeightCard = {
  height: "100%",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
};

export const softCardBase = {
  background: "var(--inset)",
  borderRadius: "16px",
  border: "1px solid var(--edge)",
};

export const compactCard = {
  background: "var(--panel)",
  borderRadius: "14px",
  border: "1px solid var(--edge)",
};

export const gradientCards = {
  liveValue: "var(--panel)",
  costBasis: "var(--panel)",
  valueChange: "var(--panel)",
  dividend: "var(--panel)",
};

export const text = {
  overline: "var(--sub)", body: "var(--sub)", soft: "var(--ink)", subtle: "var(--sub)",
  muted: "var(--sub)", faint: "var(--sub)", sectionLabel: "var(--sub)", heading: "var(--ink)",
};

export const chipColors = {
  blue: {
    backgroundColor: "rgba(56,189,248,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(56,189,248,0.35)",
  },
  indigo: {
    backgroundColor: "rgba(99,102,241,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(99,102,241,0.35)",
  },
  pink: {
    backgroundColor: "rgba(244,114,182,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(244,114,182,0.35)",
  },
  green: {
    backgroundColor: "rgba(16,185,129,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(16,185,129,0.35)",
  },
  greenStrong: {
    backgroundColor: "rgba(34,197,94,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(34,197,94,0.35)",
  },
  gray: {
    backgroundColor: "rgba(148,163,184,0.18)",
    color: "#e2e8f0",
    border: "1px solid rgba(148,163,184,0.35)",
  },
};

export const statusColors = {
  positive: "#34d399",
  negative: "#f87171",
  warning: "#fca5a5",
};

export const ownershipChipColors = {
  pre: {
    activeBg: "rgba(148,163,184,0.35)",
    inactiveBg: "rgba(148,163,184,0.2)",
    activeBorder: "1px solid rgba(226,232,240,0.5)",
    color: "#e2e8f0",
  },
  post: {
    activeBg: "rgba(34,197,94,0.35)",
    inactiveBg: "rgba(34,197,94,0.2)",
    activeBorder: "1px solid rgba(187,247,208,0.6)",
    color: "#bbf7d0",
  },
};
export const actionCard = {
  background: "var(--panel)",
  borderRadius: "16px",
  border: "1px solid var(--edge)",
  color: "#f8fafc",
  "& .MuiTypography-root": { color: "inherit" },
  "& .MuiInputBase-input": { color: "#f8fafc" },
  "& .MuiFormLabel-root": { color: "var(--sub)" },
};

export const sectionDivider = {
  borderColor: "rgba(148,163,184,0.18)",
};

export const liveDot = {
  width: 10,
  height: 10,
  borderRadius: "50%",
  background: statusColors.positive,
  boxShadow: "0 0 10px rgba(34,197,94,0.8)",
};

export const sectionHeader = {
  textTransform: "uppercase",
  letterSpacing: 1.4,
  fontSize: "0.75rem",
  fontWeight: 700,
  color: text.sectionLabel,
  display: "flex",
  alignItems: "center",
  gap: 1,
};

export const sectionRule = {
  height: "1px",
  flex: 1,
  background: "rgba(148,163,184,0.12)",
};

export const inputSx = {
  "& .MuiInputBase-input": { color: "#f8fafc" },
  "& input": { color: "#f8fafc" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(226,232,240,0.2)" },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(226,232,240,0.35)" },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(56,189,248,0.8)" },
};

export const inputLabelSx = { color: "var(--sub)" };

export const buttonStyles = {
  primary: { fontWeight: 700, background: "#2563eb", "&:hover": { background: "#1d4ed8" } },
  reset: { color: statusColors.warning, fontWeight: 600 },
  outlineDanger: {
    borderColor: "rgba(248,113,113,0.5)",
    color: "#fecaca",
    "&:hover": { borderColor: "rgba(248,113,113,0.8)", backgroundColor: "rgba(248,113,113,0.08)" },
  },
};

export const activityRow = {
  background: "var(--inset)",
  borderRadius: "10px",
  border: "1px solid rgba(148,163,184,0.2)",
  px: 1.5,
  py: 1,
};

export const modalPaper = {
  color: "var(--ink)",
  borderRadius: "16px",
  m: {xs:1,sm:4},
  width: {xs:"calc(100% - 16px)",sm:"calc(100% - 64px)"},
  background: "var(--panel)",
  border: "1px solid rgba(148,163,184,0.2)",
};
