import { useState } from 'react';
import { motion } from 'framer-motion';
import { Calculator, Coins, Percent, TrendingUp } from 'lucide-react';
import { formatNumber } from '../utils/calculations';

const MARKET_TAX_RATE = 0.2;

const PRESETS = [
  { label: 'ATMACA', price: 480 },
  { label: 'JRNG-6 CIWS', price: 780 },
  { label: 'Defiant X', price: 890 },
  { label: 'DF-12', price: 1350 },
  { label: 'HMS Type 32', price: 1450 },
  { label: 'USS Iowa', price: 9500 },
];

export function MarketTaxView() {
  // Section 1: Selling Net Calculator
  const [sellPrice, setSellPrice] = useState<string>('1350');
  const [costBasis, setCostBasis] = useState<string>('1000');

  // Section 2: Break-Even & Target Profit Calculator
  const [buyPrice, setBuyPrice] = useState<string>('1000');
  const [desiredProfit, setDesiredProfit] = useState<string>('0');

  const parsedSell = Math.max(0, Number(sellPrice) || 0);
  const parsedCost = Math.max(0, Number(costBasis) || 0);

  const taxAmount = parsedSell * MARKET_TAX_RATE;
  const netReceived = parsedSell - taxAmount;
  const netProfit = netReceived - parsedCost;
  const roiPct = parsedCost > 0 ? (netProfit / parsedCost) * 100 : 0;

  const parsedBuy = Math.max(0, Number(buyPrice) || 0);
  const parsedDesiredProfit = Math.max(0, Number(desiredProfit) || 0);
  const breakEvenPrice = Math.ceil(parsedBuy / (1 - MARKET_TAX_RATE));
  const targetSellPrice = Math.ceil((parsedBuy + parsedDesiredProfit) / (1 - MARKET_TAX_RATE));
  const targetTax = targetSellPrice * MARKET_TAX_RATE;
  const targetNet = targetSellPrice - targetTax;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="hud-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-500/15 border border-amber-400/30 p-2.5 text-amber-300">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold uppercase tracking-wider text-slate-100">
              Artcoin Market Tax Terminal
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Standard Modern Warships Market fee is <strong className="text-amber-300">20%</strong>{' '}
              deducted from every completed sale.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] uppercase tracking-wider text-slate-500 mr-1">
            Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSellPrice(String(p.price));
                setBuyPrice(String(p.price));
              }}
              className="rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {p.label} ({formatNumber(p.price)})
            </button>
          ))}
        </div>
      </div>

      {/* Two Calculators Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Net Artcoin Received */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="hud-panel rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Percent className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
                Net Sale Proceeds (20% Tax)
              </h3>
            </div>
            <span className="font-mono-stat text-[11px] text-slate-400">TAX: 20.0%</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sell-price-input"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Listing / Sell Price (AC)
              </label>
              <input
                id="sell-price-input"
                type="number"
                min={0}
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full rounded-lg bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 font-mono-stat text-base font-bold text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cost-basis-input"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Original Buy Price (Optional)
              </label>
              <input
                id="cost-basis-input"
                type="number"
                min={0}
                value={costBasis}
                onChange={(e) => setCostBasis(e.target.value)}
                className="w-full rounded-lg bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 font-mono-stat text-base font-bold text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4">
              <div className="text-[11px] text-slate-400">
                Market Fee (20%)
              </div>
              <div className="mt-1 font-mono-stat text-xl font-bold text-rose-300">
                −{formatNumber(taxAmount)} AC
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-sky-500/25 p-4">
              <div className="text-[11px] text-sky-300/80">
                Net Received
              </div>
              <div className="mt-1 font-mono-stat text-xl font-bold text-sky-300">
                {formatNumber(netReceived)} AC
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 bg-slate-900/75 ${
                netProfit >= 0
                  ? 'border-emerald-500/25'
                  : 'border-rose-500/25'
              }`}
            >
              <div className="text-[11px] text-slate-400">
                Net Profit ({roiPct >= 0 ? '+' : ''}
                {roiPct.toFixed(1)}%)
              </div>
              <div
                className={`mt-1 font-mono-stat text-xl font-bold ${
                  netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {netProfit >= 0 ? '+' : ''}
                {formatNumber(netProfit)} AC
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right: Break-Even & Target Price */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="hud-panel rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                Break-Even & Target Sell Price
              </h3>
            </div>
            <span className="font-mono-stat text-[11px] text-slate-400">÷ 0.80 FORMULA</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="buy-price-input"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Buy Price / Capital (AC)
              </label>
              <input
                id="buy-price-input"
                type="number"
                min={0}
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="w-full rounded-lg bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 font-mono-stat text-base font-bold text-slate-100 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="desired-profit-input"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Desired Net Profit (AC)
              </label>
              <input
                id="desired-profit-input"
                type="number"
                min={0}
                value={desiredProfit}
                onChange={(e) => setDesiredProfit(e.target.value)}
                className="w-full rounded-lg bg-slate-950/90 border border-slate-700 px-3.5 py-2.5 font-mono-stat text-base font-bold text-slate-100 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl bg-amber-950/25 border border-amber-500/30 p-4">
              <div className="text-[10px] uppercase tracking-wider text-amber-300/80">
                Minimum Break-Even Price
              </div>
              <div className="mt-1 font-mono-stat text-2xl font-bold text-amber-300">
                {formatNumber(breakEvenPrice)} AC
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-stat">
                +25.0% markup over buy price
              </div>
            </div>

            <div className="rounded-xl bg-emerald-950/25 border border-emerald-500/35 p-4">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-300/90">
                <TrendingUp className="w-3.5 h-3.5" />
                Target Listing Price
              </div>
              <div className="mt-1 font-mono-stat text-2xl font-bold text-emerald-300">
                {formatNumber(targetSellPrice)} AC
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-stat">
                Net: {formatNumber(targetNet)} AC (Tax: {formatNumber(targetTax)})
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
