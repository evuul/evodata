// MUI surfaces use the same theme variables as the dashboard's CSS cards.
export const cardSurface = {
  background: "var(--panel)",
  borderRadius: "var(--card-radius, 16px)",
  border: "1px solid var(--edge)",
};

export const insetSurface = {
  ...cardSurface,
  background: "var(--inset, #252d39)",
};
