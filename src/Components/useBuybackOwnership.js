"use client";

// Builds treasury share, ownership and free float data.

import { useMemo } from "react";
import { calculateTreasuryShares } from "@/lib/buybackMandate";
import { calculateEvolutionOwnershipPerYear, calculateCancelledShares, totalSharesData } from "./buybacks/utils";
import { shareCapitalChanges } from "@/app/data/shareCapital";
import {
  buildInsiderOwnershipTrend,
  FREE_FLOAT_OWNER_ASSUMPTIONS,
  FREE_FLOAT_SNAPSHOT_DATE,
  calculateShareholderOverview,
  FREE_FLOAT_PREVIOUS_OWNERS,
  FREE_FLOAT_PREVIOUS_TOTAL_SHARES,
  TREASURY_OWNER_ID,
} from "@/lib/buybackFreeFloat";
import insiderTransactionsDefault from "../app/data/insiderTransactions.json";

export default function useBuybackOwnership({ combinedBuybacks, latestTotalSharesCount, currentMandateData }) {
  const treasuryShares = useMemo(
    () => calculateTreasuryShares({ buybackData: combinedBuybacks }),
    [combinedBuybacks]
  );
  const evolutionOwnershipData = useMemo(
    () => calculateEvolutionOwnershipPerYear(combinedBuybacks).map((point, index, series) =>
      index === series.length - 1 ? { ...point, shares: treasuryShares } : point
    ),
    [combinedBuybacks, treasuryShares]
  );
  const cancelledShares = useMemo(() => calculateCancelledShares(combinedBuybacks), [combinedBuybacks]);
  const ownershipPercentageData = useMemo(
    () =>
      totalSharesData.map((item) => {
        const ev = evolutionOwnershipData.find((e) => e.date === item.date)?.shares || 0;
        return { date: item.date, percentage: item.totalShares > 0 ? (ev / item.totalShares) * 100 : 0 };
      }),
    [evolutionOwnershipData]
  );
  const latestEvolutionShares = evolutionOwnershipData.length ? evolutionOwnershipData[evolutionOwnershipData.length - 1].shares : 0;
  const latestEvolutionSnapshotDate = useMemo(
    () => combinedBuybacks.reduce((latest, row) => {
      const date = String(row?.Datum || "").slice(0, 10);
      return date > latest ? date : latest;
    }, shareCapitalChanges.at(-1)?.date || ''),
    [combinedBuybacks]
  );
  const latestOwnershipPercentage = useMemo(() => {
    const lastTot = totalSharesData[totalSharesData.length - 1]?.totalShares || 0;
    return lastTot > 0 ? (latestEvolutionShares / lastTot) * 100 : 0;
  }, [latestEvolutionShares]);

  const shareholderOverview = useMemo(
    () => {
      const martinTrend = buildInsiderOwnershipTrend(insiderTransactionsDefault?.items, { person: 'Martin Carlesund' });
      const owners = [
        ...FREE_FLOAT_OWNER_ASSUMPTIONS,
        {
          id: TREASURY_OWNER_ID,
          name: 'Evolution AB (egna aktier)',
          shares: treasuryShares,
          holdingDate: latestEvolutionSnapshotDate || FREE_FLOAT_SNAPSHOT_DATE,
          category: 'Bolagets egna aktier',
          excludeFromStrategicFloat: false,
        },
        {
          id: 'martin-carlesund',
          name: 'Martin Carlesund',
          shares: 784_710,
          holdingDate: '2026-06-26',
          category: 'VD / insider',
          includedInOtherShares: true,
          excludeFromStrategicFloat: false,
          trendDirection: martinTrend.direction,
          trendShares: martinTrend.netShares,
          trendTransactions: martinTrend.transactionCount,
        },
      ];
      return calculateShareholderOverview({
        totalShares: latestTotalSharesCount,
        companyTreasuryShares: treasuryShares,
        owners,
        previousOwners: FREE_FLOAT_PREVIOUS_OWNERS,
        previousTotalShares: FREE_FLOAT_PREVIOUS_TOTAL_SHARES,
      });
    },
    [latestTotalSharesCount, latestEvolutionSnapshotDate, treasuryShares]
  );
  const totalBuybackShares = useMemo(
    () => combinedBuybacks.reduce((sum, row) => sum + Math.max(Number(row?.Antal_aktier) || 0, 0), 0),
    [combinedBuybacks]
  );
  const latestVerifiedBuyback = useMemo(
    () => currentMandateData.reduce((latest, row) => {
      const date = String(row?.Datum || '').slice(0, 10);
      return date > String(latest?.Datum || '').slice(0, 10) ? row : latest;
    }, null),
    [currentMandateData]
  );
  const latestVerifiedBuybackDate = String(latestVerifiedBuyback?.Datum || '').slice(0, 10);


  return {
    treasuryShares, evolutionOwnershipData, cancelledShares, ownershipPercentageData,
    latestEvolutionShares, latestEvolutionSnapshotDate, latestOwnershipPercentage,
    shareholderOverview, totalBuybackShares, latestVerifiedBuyback,
    latestVerifiedBuybackDate,
  };
}
