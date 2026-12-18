// Keeps holding drafts outside the page and only clears a trade after a successful save.
import { useState } from "react";
import { writeStoredString } from "@/lib/clientStorage";

const emptyTrade = { shares: "", price: "", date: "" };

function bindField(setDraft, field) {
  return (event) => {
    const value = event.target.value;
    setDraft((draft) => ({ ...draft, [field]: value }));
  };
}

export function useHoldingsForm({
  profile, email, handleBuy, handleSell, handleSet, handleImportTransactions,
  setDividendsReceived, setDividendInputMode,
}) {
  const [open, setOpen] = useState(false);
  const [buy, setBuy] = useState(emptyTrade);
  const [sell, setSell] = useState(emptyTrade);
  const [basis, setBasis] = useState({});

  function openDialog() {
    const date = new Date().toISOString().slice(0, 10);
    setBuy((draft) => ({ ...draft, date }));
    setSell((draft) => ({ ...draft, date }));
    setBasis({
      shares: profile.shares ? String(profile.shares) : "",
      avgCost: profile.avgCost ? String(profile.avgCost) : "",
      acquisitionDate: typeof profile.acquisitionDate === "string" ? profile.acquisitionDate.slice(0, 10) : "",
    });
    setOpen(true);
  }

  function onDividendInputModeChange(mode) {
    if (mode !== "manual" && mode !== "acquisition") return;
    setDividendInputMode(mode);
    if (email) writeStoredString(`evodata.holdings.dividendMode:${email}`, mode);
  }

  return {
    openDialog,
    fields: {
      open,
      onClose: () => setOpen(false),
      buyShares: buy.shares,
      buyPrice: buy.price,
      buyDate: buy.date,
      onBuySharesChange: bindField(setBuy, "shares"),
      onBuyPriceChange: bindField(setBuy, "price"),
      onBuyDateChange: bindField(setBuy, "date"),
      async onBuy() {
        const saved = await handleBuy({ shares: Number(buy.shares), price: Number(buy.price), buyDate: buy.date });
        if (saved) setBuy(emptyTrade);
      },
      sellShares: sell.shares,
      sellPrice: sell.price,
      sellDate: sell.date,
      onSellSharesChange: bindField(setSell, "shares"),
      onSellPriceChange: bindField(setSell, "price"),
      onSellDateChange: bindField(setSell, "date"),
      async onSell() {
        const saved = await handleSell({ shares: Number(sell.shares), price: Number(sell.price), sellDate: sell.date });
        if (saved) setSell(emptyTrade);
      },
      setShares: basis.shares,
      setAvgCost: basis.avgCost,
      acquisitionDate: basis.acquisitionDate,
      onSetSharesChange: bindField(setBasis, "shares"),
      onSetAvgCostChange: bindField(setBasis, "avgCost"),
      onAcquisitionDateChange: bindField(setBasis, "acquisitionDate"),
      async onSet() {
        const saved = await handleSet({ ...basis, shares: Number(basis.shares), avgCost: Number(basis.avgCost) });
        if (saved) setOpen(false);
      },
      onDividendsChange(event) {
        const value = event.target.value;
        setDividendsReceived(value);
        if (email) writeStoredString(`evodata.holdings.dividends:${email}`, value);
      },
      onDividendInputModeChange,
      async onImportTransactions(payload) {
        await handleImportTransactions(payload);
        onDividendInputModeChange("acquisition");
        setOpen(false);
      },
    },
  };
}
