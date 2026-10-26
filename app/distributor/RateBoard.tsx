'use client'

import { useEffect, useState } from 'react'

// Sample figures only: 1 unit of each currency, quoted in AED.
const ROWS = [
  { code: 'USD', name: 'US Dollar', buy: 36700, sell: 36850 },
  { code: 'EUR', name: 'Euro', buy: 42810, sell: 43120 },
  { code: 'GBP', name: 'Pound Sterling', buy: 49350, sell: 49780 },
  { code: 'SAR', name: 'Saudi Riyal', buy: 9780, sell: 9810 },
  { code: 'INR', name: 'Indian Rupee', buy: 425, sell: 435 },
  { code: 'JPY', name: 'Japanese Yen', buy: 247, sell: 252 },
]

const fmt = (n: number) => (n / 10000).toFixed(4)

export default function RateBoard() {
  const [rows, setRows] = useState(ROWS)
  const [flash, setFlash] = useState<{ row: number; side: 'buy' | 'sell'; n: number } | null>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let n = 0
    const id = setInterval(() => {
      const row = Math.floor(Math.random() * ROWS.length)
      const side = Math.random() < 0.5 ? 'buy' : 'sell'
      const step = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 3))
      setRows((prev) =>
        prev.map((r, i) => (i === row ? { ...r, [side]: Math.max(1, r[side] + step) } : r)),
      )
      setFlash({ row, side, n: ++n })
    }, 2600)

    return () => clearInterval(id)
  }, [])

  const cell = (i: number, side: 'buy' | 'sell', value: number) => {
    const hit = flash?.row === i && flash.side === side
    return (
      <span
        key={`${side}-${hit ? flash.n : 0}`}
        className={`inline-block w-[8ch] px-1.5 py-0.5 text-right ${hit ? 'board-flash' : ''}`}
      >
        {fmt(value)}
      </span>
    )
  }

  return (
    <div aria-hidden="true" className="font-mono tabular-nums text-led">
      <div className="flex items-baseline justify-between pb-3 text-sm font-bold uppercase tracking-wider text-led/70">
        <span>Price of 1 unit, in AED</span>
        <span className="flex gap-6 pr-1.5">
          <span className="w-[8ch] text-right">Buy</span>
          <span className="w-[8ch] text-right">Sell</span>
        </span>
      </div>
      <ul>
        {rows.map((r, i) => (
          <li key={r.code} className="flex items-center justify-between border-t border-led/15 py-4">
            <span className="flex flex-col">
              <span className="text-3xl font-bold tracking-wide">{r.code}</span>
              <span className="font-sans text-sm text-white/65">{r.name}</span>
            </span>
            <span className="flex gap-6 text-3xl font-bold">
              {cell(i, 'buy', r.buy)}
              {cell(i, 'sell', r.sell)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
