import { useState } from 'react';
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

export function MarketTaxPage() {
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
      {/* Header + Presets */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
            Artcoin market tax
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            20% flat listing fee applied to all Artcoin market sales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-3 mr-1">Reference prices</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSellPrice(String(p.price));
                setBuyPrice(String(p.price));
              }}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              {p.label}{' '}
              <span className="font-mono-stat text-ink-3">{formatNumber(p.price)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Two Calculators Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Net Artcoin Received */}
        <section className="bridge-panel rounded-xl p-6 space-y-5">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
              Net sale proceeds
            </h3>
            <span className="font-mono-stat text-xs text-ink-3">20% fee</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sell-price-input" className="block text-xs text-ink-2">
                Listing price (AC)
              </label>
              <input
                id="sell-price-input"
                type="number"
                min={0}
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="h-11 w-full rounded-lg border border-line bg-canvas px-3.5 font-mono-stat text-base font-medium text-ink focus:bg-surface focus:outline-none focus:border-cobalt transition-colors duration-150"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cost-basis-input" className="block text-xs text-ink-2">
                Original buy price (optional)
              </label>
              <input
                id="cost-basis-input"
                type="number"
                min={0}
                value={costBasis}
                onChange={(e) => setCostBasis(e.target.value)}
                className="h-11 w-full rounded-lg border border-line bg-canvas px-3.5 font-mono-stat text-base font-medium text-ink focus:bg-surface focus:outline-none focus:border-cobalt transition-colors duration-150"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-line pt-5">
            <div>
              <div className="text-xs text-ink-3">Market fee (20%)</div>
              <div className="mt-1.5 font-mono-stat text-xl font-semibold text-neg">
                −{formatNumber(taxAmount)} AC
              </div>
            </div>

            <div>
              <div className="text-xs text-ink-3">Net received</div>
              <div className="mt-1.5 font-mono-stat text-xl font-semibold text-cobalt">
                {formatNumber(netReceived)} AC
              </div>
            </div>

            <div>
              <div className="text-xs text-ink-3">
                Net profit ({roiPct >= 0 ? '+' : ''}
                {roiPct.toFixed(1)}%)
              </div>
              <div
                className={`mt-1.5 font-mono-stat text-xl font-semibold ${
                  netProfit >= 0 ? 'text-pos' : 'text-neg'
                }`}
              >
                {netProfit >= 0 ? '+' : ''}
                {formatNumber(netProfit)} AC
              </div>
            </div>
          </div>
        </section>

        {/* Right: Break-Even & Target Price */}
        <section className="bridge-panel rounded-xl p-6 space-y-5">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
              Break-even &amp; target price
            </h3>
            <span className="font-mono-stat text-xs text-ink-3">÷ 0.80</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="buy-price-input" className="block text-xs text-ink-2">
                Buy price / capital (AC)
              </label>
              <input
                id="buy-price-input"
                type="number"
                min={0}
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="h-11 w-full rounded-lg border border-line bg-canvas px-3.5 font-mono-stat text-base font-medium text-ink focus:bg-surface focus:outline-none focus:border-cobalt transition-colors duration-150"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="desired-profit-input" className="block text-xs text-ink-2">
                Desired net profit (AC)
              </label>
              <input
                id="desired-profit-input"
                type="number"
                min={0}
                value={desiredProfit}
                onChange={(e) => setDesiredProfit(e.target.value)}
                className="h-11 w-full rounded-lg border border-line bg-canvas px-3.5 font-mono-stat text-base font-medium text-ink focus:bg-surface focus:outline-none focus:border-cobalt transition-colors duration-150"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-line pt-5">
            <div className="rounded-lg bg-canvas border border-line p-4">
              <div className="text-xs text-ink-3">Minimum break-even</div>
              <div className="mt-1.5 font-mono-stat text-2xl font-semibold text-ink">
                {formatNumber(breakEvenPrice)} AC
              </div>
              <div className="mt-1 text-xs font-mono-stat text-ink-3">
                +25.0% markup over buy price
              </div>
            </div>

            <div className="rounded-lg bg-canvas border border-cobalt-border p-4">
              <div className="text-xs text-ink-3">Target listing price</div>
              <div className="mt-1.5 font-mono-stat text-2xl font-semibold text-cobalt">
                {formatNumber(targetSellPrice)} AC
              </div>
              <div className="mt-1 text-xs font-mono-stat text-ink-3">
                Net {formatNumber(targetNet)} AC · fee {formatNumber(targetTax)} AC
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default MarketTaxPage;
