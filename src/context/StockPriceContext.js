'use client';

// Provides the latest stock quote and derived market metrics to client components.

import React, { createContext, useContext, useEffect, useCallback, useMemo } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { fetchStockQuoteShared } from '@/lib/quoteFxClient';
import { subscribeLiveDataSource } from '@/lib/liveDataCoordinator';

const StockPriceContext = createContext();

export const StockPriceProvider = ({ children, stockSymbol = 'EVO.ST', updateInterval = 300000, enabled = true }) => {
  const loadQuote = useCallback((options) => fetchStockQuoteShared(stockSymbol, options), [stockSymbol]);
  const { data: result, error, loading, refresh } = useAsyncResource(loadQuote, enabled);
  const stockPrice = result?.data ?? null;
  const lastUpdated = useMemo(() => result
    ? new Date(result.data.generatedAt || result.updatedAt) : null, [result]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeLiveDataSource(
      `stock:${stockSymbol}`,
      () => refresh({ silent: true }),
      updateInterval
    );
  }, [enabled, refresh, stockSymbol, updateInterval]);

  return (
    <StockPriceContext.Provider
      value={{
        stockPrice,
        ytdChangePercent: stockPrice?.ytdChangePercent ?? null,
        daysWithGains: stockPrice?.daysWithGains ?? null,
        daysWithLosses: stockPrice?.daysWithLosses ?? null,
        marketCap: stockPrice?.marketCap ?? null,
        loading,
        error: error ? "Kunde inte hämta aktiekursen" : result?.error ? "Visar senast tillgängliga aktiekurs" : null,
        lastUpdated,
        dataStatus: error ? "error" : result?.status ?? "idle",
        refresh: () => refresh(),
      }}
    >
      {children}
    </StockPriceContext.Provider>
  );
};

export const useStockPriceContext = () => useContext(StockPriceContext);
