import { useState } from 'react';
import { formatMessage, useLang } from '../i18n/LanguageContext';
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
  const { t } = useLang();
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
            {t.market.title}
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            {t.market.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-3 mr-1">{t.market.referencePrices}</span>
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
              {t.market.netSaleProceeds}
            </h3>
            <span className="font-mono-stat text-xs text-ink-3">{t.market.feeLabel}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sell-price-input" className="block text-xs text-ink-2">
                {t.market.listingPrice}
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
                {t.market.originalBuyPrice}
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
              <div className="text-xs text-ink-3">{t.market.marketFee}</div>
              <div className="mt-1.5 font-mono-stat text-xl font-semibold text-neg">
                −{formatNumber(taxAmount)} AC
              </div>
            </div>

            <div>
              <div className="text-xs text-ink-3">{t.market.netReceived}</div>
              <div className="mt-1.5 font-mono-stat text-xl font-semibold text-cobalt">
                {formatNumber(netReceived)} AC
              </div>
            </div>

            <div>
              <div className="text-xs text-ink-3">
                {formatMessage(t.market.netProfit, {
                  roi: `${roiPct >= 0 ? '+' : ''}${roiPct.toFixed(1)}`,
                })}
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
              {t.market.breakEvenTitle}
            </h3>
            <span className="font-mono-stat text-xs text-ink-3">÷ 0.80</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="buy-price-input" className="block text-xs text-ink-2">
                {t.market.buyPriceCapital}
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
                {t.market.desiredNetProfit}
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
              <div className="text-xs text-ink-3">{t.market.minBreakEven}</div>
              <div className="mt-1.5 font-mono-stat text-2xl font-semibold text-ink">
                {formatNumber(breakEvenPrice)} AC
              </div>
              <div className="mt-1 text-xs font-mono-stat text-ink-3">
                {t.market.markupHint}
              </div>
            </div>

            <div className="rounded-lg bg-canvas border border-cobalt-border p-4">
              <div className="text-xs text-ink-3">{t.market.targetListingPrice}</div>
              <div className="mt-1.5 font-mono-stat text-2xl font-semibold text-cobalt">
                {formatNumber(targetSellPrice)} AC
              </div>
              <div className="mt-1 text-xs font-mono-stat text-ink-3">
                {formatMessage(t.market.netAndFeeHint, {
                  net: formatNumber(targetNet),
                  fee: formatNumber(targetTax),
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default MarketTaxPage;
