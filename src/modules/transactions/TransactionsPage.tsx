import { useMemo, useState } from "react";
import { formatCurrency, formatDateTime } from "../../lib/format";
import { getTransactions } from "../../lib/storage";
import type { Transaction } from "../../types";

function TransactionsPage() {
  const [transactions] = useState<Transaction[]>(() => getTransactions());
  const [dateFilter, setDateFilter] = useState("");

  const filteredTransactions = useMemo(() => {
    if (!dateFilter) {
      return transactions;
    }

    return transactions.filter((transaction) =>
      transaction.createdAt.startsWith(dateFilter),
    );
  }, [dateFilter, transactions]);

  const totalSales = filteredTransactions.reduce(
    (total, transaction) => total + transaction.grandTotal,
    0,
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
      <section className="rounded-3xl bg-white px-6 pt-3.5 pb-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
              Admin Area
            </p>
            <h2 className="text-2xl font-black text-slate-900 mt-1">
              Riwayat Transaksi
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Semua transaksi yang dilakukan di halaman POS akan muncul di sini.
            </p>
          </div>
          <label className="w-full md:max-w-xs">
            <span className="text-sm font-medium text-slate-700">
              Filter tanggal
            </span>
            <input
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-slate-950 p-5 text-white shadow-sm">
          <p className="text-sm text-slate-300">Total penjualan</p>
          <p className="mt-2 text-2xl font-bold">
            {formatCurrency(totalSales)}
          </p>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total transaksi</p>
          <p className="mt-2 text-2xl font-bold text-slate-950">
            {filteredTransactions.length}
          </p>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Rata-rata transaksi</p>
          <p className="mt-2 text-2xl font-bold text-slate-950">
            {formatCurrency(
              filteredTransactions.length > 0
                ? totalSales / filteredTransactions.length
                : 0,
            )}
          </p>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-3xl bg-white shadow-sm">
        {filteredTransactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.2em] text-slate-500">
                <tr>
                  <th className="px-5 py-4">ID</th>
                  <th className="px-5 py-4">Tanggal</th>
                  <th className="px-5 py-4">Kasir</th>
                  <th className="px-5 py-4">Item</th>
                  <th className="px-5 py-4">Total</th>
                  <th className="px-5 py-4">Bayar</th>
                  <th className="px-5 py-4">Kembali</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((transaction) => (
                  <tr key={transaction.id} className="align-top">
                    <td className="px-5 py-4 font-semibold text-slate-950">
                      {transaction.id}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDateTime(transaction.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {transaction.cashierName}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {transaction.items.map((item) => (
                        <p key={item.productId}>
                          {item.name} x {item.quantity}
                        </p>
                      ))}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-950">
                      {formatCurrency(transaction.grandTotal)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatCurrency(transaction.paidAmount)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatCurrency(transaction.changeAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center">
            <p className="text-lg font-semibold text-slate-950">
              Belum ada transaksi
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Checkout dari halaman POS akan muncul di sini.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

export default TransactionsPage;
