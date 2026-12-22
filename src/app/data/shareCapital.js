// Registered share-capital changes, separate from buyback transactions and net share counts.

export const shareCapitalChanges = Object.freeze([
  Object.freeze({
    date: "2026-09-30",
    previousTotalShares: 199_226_613,
    totalShares: 183_058_121,
    cancelledShares: 16_168_492,
  }),
]);

export const treasuryShareSnapshots = Object.freeze([
  // Evolution's 5 October disclosure reports the holding after the September cancellation.
  Object.freeze({ date: "2026-10-02", shares: 957_092 }),
  Object.freeze({ date: "2026-10-09", shares: 1_404_419 }),
  Object.freeze({ date: "2026-10-16", shares: 1_906_627 }),
  Object.freeze({ date: "2026-10-23", shares: 2_371_196 }),
  Object.freeze({ date: "2026-10-30", shares: 2_830_705 }),
  Object.freeze({ date: "2026-11-06", shares: 3_243_705 }),
  Object.freeze({ date: "2026-11-13", shares: 3_657_581 }),
  Object.freeze({ date: "2026-11-20", shares: 4_072_255 }),
  Object.freeze({ date: "2026-11-27", shares: 4_477_066 }),
  Object.freeze({ date: "2026-12-04", shares: 4_798_066 }),
  Object.freeze({ date: "2026-12-11", shares: 5_056_732 }),
  Object.freeze({ date: "2026-12-18", shares: 5_433_156 }),
]);
