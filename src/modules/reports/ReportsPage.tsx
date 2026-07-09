import { useState, useMemo } from 'react'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { getTransactions } from '../../lib/storage'
import type { Transaction } from '../../types'

function ReportsPage() {
  const [transactions] = useState<Transaction[]>(() => getTransactions())

  // Financial Stats
  const stats = useMemo(() => {
    const totalRevenue = transactions.reduce((sum, tx) => sum + tx.grandTotal, 0)
    const totalTx = transactions.length
    const averageTx = totalTx > 0 ? totalRevenue / totalTx : 0
    
    // Payment breakdown
    let cashSales = 0
    let qrisSales = 0
    let transferSales = 0

    transactions.forEach((tx) => {
      if (tx.paymentMethod === 'cash') cashSales += tx.grandTotal
      else if (tx.paymentMethod === 'qris') qrisSales += tx.grandTotal
      else if (tx.paymentMethod === 'transfer') transferSales += tx.grandTotal
    })

    return {
      totalRevenue,
      totalTx,
      averageTx,
      cashSales,
      qrisSales,
      transferSales,
    }
  }, [transactions])

  // Best Selling Products
  const bestSellers = useMemo(() => {
    const productMap: Record<string, { name: string; quantity: number; revenue: number }> = {}

    transactions.forEach((tx) => {
      tx.items.forEach((item) => {
        if (!productMap[item.productId]) {
          productMap[item.productId] = {
            name: item.name,
            quantity: 0,
            revenue: 0,
          }
        }
        productMap[item.productId].quantity += item.quantity
        productMap[item.productId].revenue += item.subtotal
      })
    })

    return Object.values(productMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)
  }, [transactions])

  // Last 7 Days Sales Chart Data
  const chartData = useMemo(() => {
    const data: { dateLabel: string; dateStr: string; amount: number }[] = []
    
    // Generate past 7 dates
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().substring(0, 10) // YYYY-MM-DD
      const dateLabel = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' })
      data.push({ dateLabel, dateStr, amount: 0 })
    }

    // Accumulate transactions
    transactions.forEach((tx) => {
      const txDate = tx.createdAt.substring(0, 10)
      const chartDay = data.find((d) => d.dateStr === txDate)
      if (chartDay) {
        chartDay.amount += tx.grandTotal
      }
    })

    return data
  }, [transactions])

  // SVG Chart Dimensions & Computations
  const chartHeight = 160
  const maxAmount = useMemo(() => {
    const max = Math.max(...chartData.map((d) => d.amount), 100000) // minimum scale height
    return max * 1.15 // 15% padding top
  }, [chartData])

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
      {/* Title */}
      <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">Admin Area</p>
        <h2 className="text-2xl font-black text-slate-900 mt-1">Laporan Keuangan &amp; Statistik</h2>
        <p className="text-xs text-slate-400 mt-1">Rekapitulasi omzet penjualan dari database lokal</p>
      </section>

      {/* Stats Cards */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-[-30px] right-[-30px] w-28 h-28 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Pendapatan (Omzet)</p>
          <p className="mt-4 text-3xl font-black text-emerald-400 leading-none">{formatCurrency(stats.totalRevenue)}</p>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Transaksi</p>
          <p className="mt-4 text-3xl font-black text-slate-900 leading-none">{stats.totalTx} <span className="text-xs font-normal text-slate-400">checkout</span></p>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Rata-rata Keranjang</p>
          <p className="mt-4 text-3xl font-black text-slate-900 leading-none">{formatCurrency(stats.averageTx)}</p>
        </div>
      </section>

      {/* Grid: Graph & Payment Methods */}
      <section className="mt-6 grid gap-6 lg:grid-cols-3">
        
        {/* SVG Graphic Chart */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="text-sm font-black text-slate-950 uppercase tracking-wider">Grafik Penjualan 7 Hari Terakhir</h3>
          
          <div className="mt-6 w-full flex flex-col items-center">
            {/* SVG Visual */}
            <svg className="w-full max-w-2xl h-44 text-slate-800" viewBox={`0 0 500 ${chartHeight}`} fill="none">
              {/* Grid Lines */}
              <line x1="30" y1="20" x2="480" y2="20" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="70" x2="480" y2="70" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="120" x2="480" y2="120" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="140" x2="480" y2="140" stroke="#e2e8f0" strokeWidth="1.5" />

              {/* Bars */}
              {chartData.map((d, index) => {
                const width = 36
                const gap = 62
                const x = 50 + index * gap
                const barHeight = (d.amount / maxAmount) * (chartHeight - 40)
                const y = chartHeight - 20 - barHeight

                return (
                  <g key={d.dateStr} className="group cursor-pointer">
                    {/* Bar Background hover */}
                    <rect x={x - 6} y="10" width={width + 12} height={chartHeight - 30} rx="8" className="fill-transparent hover:fill-slate-50 transition" />
                    
                    {/* Bar Fill */}
                    <rect
                      x={x}
                      y={y}
                      width={width}
                      height={Math.max(barHeight, 4)}
                      rx="6"
                      className="fill-emerald-600 hover:fill-emerald-500 transition-colors duration-200"
                    />
                    
                    {/* Text values on top of bars */}
                    <text
                      x={x + width / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="text-[9px] font-bold fill-slate-500 opacity-0 group-hover:opacity-100 transition-opacity font-sans"
                    >
                      {d.amount > 0 ? formatCurrency(d.amount).replace('Rp', '').replace(',00', '') : ''}
                    </text>
                  </g>
                )
              })}
            </svg>

            {/* Labels */}
            <div className="w-full max-w-2xl flex justify-between px-10 text-[10px] font-bold text-slate-400 mt-2">
              {chartData.map((d) => (
                <span key={d.dateStr} className="text-center w-12">{d.dateLabel}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Payment Breakdown Panel */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-950 uppercase tracking-wider">Metode Pembayaran</h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Proporsi penerimaan omzet toko</p>
          </div>

          <div className="space-y-4 my-6">
            {/* Tunai */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>Tunai (Cash)</span>
                <span>{formatCurrency(stats.cashSales)}</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${stats.totalRevenue > 0 ? (stats.cashSales / stats.totalRevenue) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* QRIS */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>QRIS</span>
                <span>{formatCurrency(stats.qrisSales)}</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-teal-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${stats.totalRevenue > 0 ? (stats.qrisSales / stats.totalRevenue) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* Transfer */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>Bank Transfer</span>
                <span>{formatCurrency(stats.transferSales)}</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${stats.totalRevenue > 0 ? (stats.transferSales / stats.totalRevenue) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="text-[10px] text-slate-400 bg-slate-50 p-3 rounded-xl">
            Sistem pembayaran QRIS dan Transfer otomatis dihitung saat kasir melakukan transaksi.
          </div>
        </div>
      </section>

      {/* Grid: Best Sellers & Details */}
      <section className="mt-6 grid gap-6 md:grid-cols-2">
        {/* Best Sellers */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-black text-slate-950 uppercase tracking-wider mb-4">5 Produk Terlaris</h3>
          {bestSellers.length > 0 ? (
            <div className="space-y-3.5">
              {bestSellers.map((prod, idx) => (
                <div key={prod.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-xs font-black text-emerald-700">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 line-clamp-1">{prod.name}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-black text-slate-900">{prod.quantity} pcs sold</p>
                    <p className="text-[10px] text-slate-400">{formatCurrency(prod.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-100 rounded-2xl">
              Belum ada data penjualan produk.
            </div>
          )}
        </div>

        {/* Recent Checkout Logs (Top 5) */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-black text-slate-950 uppercase tracking-wider mb-4">Checkout Terakhir</h3>
          {transactions.length > 0 ? (
            <div className="space-y-3">
              {transactions.slice(0, 4).map((tx) => (
                <div key={tx.id} className="flex items-start justify-between border-b border-slate-50 pb-2.5 last:border-0 last:pb-0">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">{tx.id}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(tx.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-black text-emerald-600">{formatCurrency(tx.grandTotal)}</p>
                    <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500 uppercase">
                      {tx.paymentMethod}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-100 rounded-2xl">
              Belum ada aktivitas transaksi terdaftar.
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

export default ReportsPage
