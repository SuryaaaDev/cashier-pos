import { useMemo, useState, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  createTimestamp,
  formatCurrency,
  formatDateTime,
} from "../../lib/format";
import {
  getProducts,
  getTransactions,
  saveProducts,
  saveTransactions,
} from "../../lib/storage";
import type {
  CartItem,
  Product,
  Transaction,
  User,
  PaymentMethod,
} from "../../types";

interface PosPageProps {
  currentUser: User;
}

interface CheckoutFormValues {
  paidAmount: string;
  referenceNumber?: string;
}

const checkoutSchema = z.object({
  paidAmount: z.coerce.number().min(0, "Nominal bayar wajib diisi"),
  referenceNumber: z.string().optional(),
});

const TAX_RATE = 0;

const createCartItem = (product: Product): CartItem => ({
  productId: product.id,
  name: product.name,
  price: product.price,
  quantity: 1,
  subtotal: product.price,
});

function PosPage({ currentUser }: PosPageProps) {
  const [products, setProducts] = useState<Product[]>(() => getProducts());
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(
    () => {
      const txs = getTransactions();
      return txs.length > 0 ? txs[0] : null;
    },
  );

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    defaultValues: {
      paidAmount: "",
      referenceNumber: "",
    },
  });

  const paidAmountValue = useWatch({ control, name: "paidAmount" });

  // Categories list
  const categories = useMemo(() => {
    const cats = products.map((p) => p.category);
    return ["Semua", ...Array.from(new Set(cats))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const matchQuery =
        !normalizedQuery ||
        `${product.name} ${product.barcode ?? ""} ${product.category}`
          .toLowerCase()
          .includes(normalizedQuery);

      const matchCategory =
        selectedCategory === "Semua" || product.category === selectedCategory;

      return matchQuery && matchCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  const subtotal = cartItems.reduce((total, item) => total + item.subtotal, 0);
  const discount = 0;
  const tax = Math.round((subtotal - discount) * TAX_RATE);
  const grandTotal = subtotal - discount + tax;
  const paidAmount = Number(paidAmountValue || 0);
  const changeAmount = Math.max(paidAmount - grandTotal, 0);

  // Auto-set exact amount when switching to QRIS or Transfer
  useEffect(() => {
    if (paymentMethod === "qris" || paymentMethod === "transfer") {
      setValue("paidAmount", grandTotal.toString());
    } else {
      setValue("paidAmount", "");
    }
  }, [paymentMethod, grandTotal, setValue]);

  const findCartQuantity = (productId: string): number => {
    return (
      cartItems.find((cartItem) => cartItem.productId === productId)
        ?.quantity ?? 0
    );
  };

  const handleAddProduct = (product: Product): void => {
    setSuccessMessage("");
    setErrorMessage("");

    const currentQuantity = findCartQuantity(product.id);

    if (product.stock <= 0 || currentQuantity >= product.stock) {
      setErrorMessage(`Stok untuk ${product.name} tidak mencukupi.`);
      return;
    }

    setCartItems((currentItems) => {
      const existingItem = currentItems.find(
        (item) => item.productId === product.id,
      );

      if (!existingItem) {
        return [...currentItems, createCartItem(product)];
      }

      return currentItems.map((item) =>
        item.productId === product.id
          ? {
              ...item,
              quantity: item.quantity + 1,
              subtotal: (item.quantity + 1) * item.price,
            }
          : item,
      );
    });
  };

  const handleDecreaseQuantity = (productId: string): void => {
    setCartItems((currentItems) =>
      currentItems
        .map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity: item.quantity - 1,
                subtotal: (item.quantity - 1) * item.price,
              }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string): void => {
    setCartItems((currentItems) =>
      currentItems.filter((item) => item.productId !== productId),
    );
  };

  const handleCheckout = (values: CheckoutFormValues): void => {
    setSuccessMessage("");
    setErrorMessage("");

    if (cartItems.length === 0) {
      setErrorMessage("Keranjang masih kosong.");
      return;
    }

    const validation = checkoutSchema.safeParse(values);

    if (!validation.success) {
      setError("paidAmount", {
        message: validation.error.issues[0]?.message ?? "Nominal tidak valid",
      });
      return;
    }

    const validatedPaidAmount = validation.data.paidAmount;

    if (validatedPaidAmount < grandTotal) {
      setError("paidAmount", {
        message: `Nominal bayar kurang dari grand total (${formatCurrency(grandTotal)})`,
      });
      return;
    }

    const transactionCreatedAt = createTimestamp();
    const transaction: Transaction = {
      id: `trx-${transactionCreatedAt.replace(/\D/g, "").substring(0, 14)}`,
      items: cartItems,
      subtotal,
      discount,
      tax,
      grandTotal,
      paidAmount: validatedPaidAmount,
      changeAmount: validatedPaidAmount - grandTotal,
      paymentMethod,
      referenceNumber: values.referenceNumber,
      cashierId: currentUser.id,
      cashierName: currentUser.name,
      createdAt: transactionCreatedAt,
    };

    const updatedProducts = products.map((product) => {
      const soldItem = cartItems.find((item) => item.productId === product.id);

      if (!soldItem) {
        return product;
      }

      return {
        ...product,
        stock: product.stock - soldItem.quantity,
        updatedAt: transaction.createdAt,
      };
    });

    const updatedTransactions = [transaction, ...getTransactions()];

    saveProducts(updatedProducts);
    saveTransactions(updatedTransactions);
    setProducts(updatedProducts);
    setCartItems([]);
    setLastTransaction(transaction);
    setIsCheckoutModalOpen(false);
    reset();
    setIsReceiptModalOpen(true);
    setSuccessMessage("Checkout berhasil! Transaksi tersimpan.");
  };

  const handleQuickCash = (amount: number | "exact") => {
    if (amount === "exact") {
      setValue("paidAmount", grandTotal.toString());
    } else {
      setValue("paidAmount", amount.toString());
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_420px] lg:px-8">
      {/* Product List Section */}
      <section className="space-y-6">
        {/* Search and Category Filter Card */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                POS Cashier
              </p>
              <h2 className="text-2xl font-black text-slate-900 mt-1">
                Daftar Produk
              </h2>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:max-w-xs">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.602 10.602Z"
                  />
                </svg>
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition-all focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                placeholder="Cari nama atau barcode..."
              />
            </div>
          </div>

          {/* Category Pills */}
          <div className="mt-5 flex flex-wrap gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-slate-900 text-white shadow-sm scale-[1.02]"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Feedback Notifications */}
        {errorMessage ? (
          <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-semibold text-red-700">
            <svg
              className="w-5 h-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
              />
            </svg>
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {successMessage ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-semibold text-emerald-700">
            <svg
              className="w-5 h-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
            <span>{successMessage}</span>
          </div>
        ) : null}

        {/* Products Grid */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProducts.length > 0 ? (
            filteredProducts.map((product) => {
              const selectedQuantity = findCartQuantity(product.id);
              const isUnavailable =
                product.stock === 0 || selectedQuantity >= product.stock;

              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200/60 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300 hover:scale-[1.01]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {product.category}
                        </span>
                        <h3 className="mt-2.5 text-base font-extrabold text-slate-900 line-clamp-2 leading-tight">
                          {product.name}
                        </h3>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide ${
                          product.stock > 5
                            ? "bg-slate-100 text-slate-600"
                            : product.stock > 0
                              ? "bg-amber-50 text-amber-600 ring-1 ring-amber-600/10"
                              : "bg-red-50 text-red-600 ring-1 ring-red-600/10"
                        }`}
                      >
                        {product.stock > 0 ? `Stok ${product.stock}` : "Habis"}
                      </span>
                    </div>

                    <p className="mt-4 text-xl font-black text-emerald-600">
                      {formatCurrency(product.price)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Barcode: {product.barcode || "-"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isUnavailable}
                    onClick={() => handleAddProduct(product)}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white transition-all duration-200 hover:bg-emerald-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 4.5v15m7.5-7.5h-15"
                      />
                    </svg>
                    <span>{isUnavailable ? "Stok Habis" : "Tambah"}</span>
                  </button>
                </article>
              );
            })
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center text-slate-400 md:col-span-2 xl:col-span-3">
              <svg
                className="w-12 h-12 mx-auto text-slate-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.602 10.602Z"
                />
              </svg>
              <p className="mt-3 text-sm font-semibold">
                Produk tidak ditemukan
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Coba kata kunci lain atau pilih kategori berbeda
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Cart & Struk Section */}
      <aside className="space-y-6">
        {/* Cart Container */}
        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                Transaksi
              </p>
              <h2 className="text-lg font-black text-slate-900 mt-0.5">
                Keranjang
              </h2>
            </div>

            <button
              type="button"
              disabled={cartItems.length === 0}
              onClick={() => setCartItems([])}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 disabled:cursor-not-allowed disabled:border-slate-100 disabled:text-slate-300 transition-all cursor-pointer"
            >
              Reset
            </button>
          </div>

          {/* Cart Items List */}
          <div className="mt-5 space-y-3 max-h-[360px] overflow-y-auto pr-1">
            {cartItems.length > 0 ? (
              cartItems.map((item) => (
                <div
                  key={item.productId}
                  className="rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 leading-tight">
                        {item.name}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-1 font-semibold">
                        {formatCurrency(item.price)}
                      </p>
                    </div>
                    <p className="text-xs font-black text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => handleDecreaseQuantity(item.productId)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="flex h-7 min-w-8 items-center justify-center text-xs font-bold text-slate-800">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const product = products.find(
                            (entry) => entry.id === item.productId,
                          );
                          if (product) handleAddProduct(product);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.productId)}
                      className="text-xs font-bold text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
                <svg
                  className="w-8 h-8 mx-auto text-slate-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                  />
                </svg>
                <p className="mt-2 text-xs font-semibold">Keranjang kosong</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Pilih produk di sebelah kiri
                </p>
              </div>
            )}
          </div>

          {/* Pricing Totals */}
          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs font-bold text-slate-500">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-slate-800">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-400 font-normal">
              <span>Pajak (0%)</span>
              <span>{formatCurrency(tax)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-black text-slate-900">
              <span>Grand Total</span>
              <span className="text-emerald-600">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={() => setIsCheckoutModalOpen(true)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer shadow-lg shadow-emerald-600/10"
          >
            <span>Proses Bayar</span>
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
              />
            </svg>
          </button>
        </section>
      </aside>

      {/* Printable Area - Only Visible on Print */}
      {lastTransaction && (
        <div className="hidden print:block print:p-8 font-mono text-sm text-slate-900 bg-white min-h-screen">
          <div className="text-center space-y-1">
            <h1 className="font-extrabold text-xl uppercase">TISAN RETAIL</h1>
            <p className="text-xs">Kav. 44, Merak St.</p>
            <p className="text-xs">Tlp: +62 811-2233-4455</p>
          </div>
          <div className="my-4 border-t border-dashed border-slate-500" />
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>No. Struk:</span>
              <span className="font-bold">{lastTransaction.id}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu:</span>
              <span>{formatDateTime(lastTransaction.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kasir:</span>
              <span>{lastTransaction.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span>Pembayaran:</span>
              <span className="uppercase font-bold">
                {lastTransaction.paymentMethod}
              </span>
            </div>
            {lastTransaction.referenceNumber && (
              <div className="flex justify-between">
                <span>Reff:</span>
                <span>{lastTransaction.referenceNumber}</span>
              </div>
            )}
          </div>
          <div className="my-4 border-t border-dashed border-slate-500" />
          <div className="space-y-2 text-xs">
            {lastTransaction.items.map((item) => (
              <div key={item.productId} className="space-y-0.5">
                <div className="flex justify-between font-bold">
                  <span>{item.name}</span>
                  <span>{formatCurrency(item.subtotal)}</span>
                </div>
                <div>
                  {item.quantity} x {formatCurrency(item.price)}
                </div>
              </div>
            ))}
          </div>
          <div className="my-4 border-t border-dashed border-slate-500" />
          <div className="space-y-1 font-bold text-xs">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>{formatCurrency(lastTransaction.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Grand Total:</span>
              <span>{formatCurrency(lastTransaction.grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Bayar:</span>
              <span>{formatCurrency(lastTransaction.paidAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-dotted border-slate-500 pt-1 mt-1">
              <span>Kembali:</span>
              <span>{formatCurrency(lastTransaction.changeAmount)}</span>
            </div>
          </div>
          <div className="mt-8 text-center text-xs space-y-4">
            <p>Terima kasih atas kunjungan Anda!</p>
            <p className="text-[10px] text-slate-400">Generated by Tisan POS</p>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {isCheckoutModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 px-4 py-4 backdrop-blur-sm sm:items-center">
          <form
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl flex flex-col"
            onSubmit={handleSubmit(handleCheckout)}
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 p-6 backdrop-blur flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                  Checkout POS
                </p>
                <h3 className="text-2xl font-black text-slate-900 mt-1">
                  Selesaikan Transaksi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutModalOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
              >
                Kembali
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6 flex-1 overflow-y-auto">
              {/* Payment Method Tabs */}
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Metode Pembayaran
                </span>
                <div className="mt-2.5 grid grid-cols-3 gap-3">
                  {/* Cash Button */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cash")}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 py-4 px-3 text-center transition-all duration-200 cursor-pointer ${
                      paymentMethod === "cash"
                        ? "border-emerald-600 bg-emerald-50/40 text-emerald-900 font-extrabold ring-4 ring-emerald-500/10"
                        : "border-slate-100 hover:border-slate-200 bg-slate-50/50 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <svg
                      className="w-6 h-6 mb-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5h16.5c.621 0 1.125.504 1.125 1.125v12.75c0 .621-.504 1.125-1.125 1.125H3.75A1.125 1.125 0 0 1 2.5 17.25V5.625c0-.621.504-1.125 1.125-1.125Z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 10.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"
                      />
                    </svg>
                    <span className="text-xs">Tunai (Cash)</span>
                  </button>

                  {/* QRIS Button */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("qris")}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 py-4 px-3 text-center transition-all duration-200 cursor-pointer ${
                      paymentMethod === "qris"
                        ? "border-emerald-600 bg-emerald-50/40 text-emerald-900 font-extrabold ring-4 ring-emerald-500/10"
                        : "border-slate-100 hover:border-slate-200 bg-slate-50/50 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <svg
                      className="w-6 h-6 mb-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5Z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 15h.008v.008H15V15Zm0 2.25h.008v.008H15v-.008ZM17.25 15h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008ZM15 19.5h.008v.008H15V19.5Zm2.25 0h.008v.008h-.008V19.5ZM19.5 15h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008ZM19.5 19.5h.008v.008h-.008V19.5Z"
                      />
                    </svg>
                    <span className="text-xs">QRIS</span>
                  </button>

                  {/* Transfer Button */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("transfer")}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 py-4 px-3 text-center transition-all duration-200 cursor-pointer ${
                      paymentMethod === "transfer"
                        ? "border-emerald-600 bg-emerald-50/40 text-emerald-900 font-extrabold ring-4 ring-emerald-500/10"
                        : "border-slate-100 hover:border-slate-200 bg-slate-50/50 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <svg
                      className="w-6 h-6 mb-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.5h-15V21m16.5-10.5v-3H4.5v3"
                      />
                    </svg>
                    <span className="text-xs">Bank Transfer</span>
                  </button>
                </div>
              </div>

              {/* Main Checkout Grid: Summary + Details */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Left Side: Summary and Totals */}
                <div className="rounded-3xl bg-slate-900 p-5 text-white flex flex-col justify-between space-y-6">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Ringkasan Pesanan
                    </h4>

                    <div className="mt-4 space-y-2 max-h-[140px] overflow-y-auto pr-1">
                      {cartItems.map((item) => (
                        <div
                          key={item.productId}
                          className="flex justify-between text-xs text-slate-300"
                        >
                          <span className="truncate max-w-[180px]">
                            {item.name} x {item.quantity}
                          </span>
                          <span>{formatCurrency(item.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-4 space-y-1.5 text-xs text-slate-400">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="text-white">
                        {formatCurrency(subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pajak</span>
                      <span className="text-white">{formatCurrency(tax)}</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-white border-t border-slate-800 pt-2 mt-2">
                      <span>Grand Total</span>
                      <span className="text-emerald-400">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Side: Payment Input Dynamic Fields */}
                <div className="rounded-3xl border border-slate-200 p-5 bg-slate-50/50 flex flex-col justify-between">
                  {/* CASH INPUT */}
                  {paymentMethod === "cash" && (
                    <div className="space-y-4">
                      <label className="block">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Nominal Tunai Dibayar
                        </span>
                        <input
                          type="number"
                          min="0"
                          autoFocus
                          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-lg font-black text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                          placeholder="0"
                          {...register("paidAmount")}
                        />
                        {errors.paidAmount ? (
                          <span className="mt-1 block text-xs text-red-500 font-bold">
                            {errors.paidAmount.message}
                          </span>
                        ) : null}
                      </label>

                      {/* Cash Shortcuts */}
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          Tombol Pecahan Cepat
                        </span>
                        <div className="mt-2.5 grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickCash("exact")}
                            className="rounded-xl bg-white border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/20 transition cursor-pointer"
                          >
                            Uang Pas
                          </button>
                          {[10000, 20000, 50000, 100000, 200000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => handleQuickCash(amt)}
                              className="rounded-xl bg-white border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/20 transition cursor-pointer"
                            >
                              {formatCurrency(amt).replace(",00", "")}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Change Output */}
                      <div className="rounded-2xl bg-emerald-50/60 p-4 border border-emerald-100 mt-4 flex items-center justify-between text-emerald-800">
                        <span className="text-xs font-bold">Kembalian</span>
                        <span className="text-lg font-black">
                          {formatCurrency(changeAmount)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* QRIS DYNAMIC MOCK */}
                  {paymentMethod === "qris" && (
                    <div className="space-y-4 text-center">
                      <p className="text-xs font-bold text-slate-500">
                        Scan QRIS untuk menyelesaikan pembayaran
                      </p>

                      {/* Stylized QR Mock SVG */}
                      <div className="mx-auto w-40 h-40 bg-white border-2 border-slate-200 p-2.5 rounded-2xl flex items-center justify-center shadow-sm relative overflow-hidden group">
                        <svg
                          className="w-full h-full text-slate-800"
                          viewBox="0 0 100 100"
                          fill="currentColor"
                        >
                          {/* Corner squares */}
                          <rect
                            x="0"
                            y="0"
                            width="28"
                            height="28"
                            fill="currentColor"
                          />
                          <rect
                            x="4"
                            y="4"
                            width="20"
                            height="20"
                            fill="white"
                          />
                          <rect
                            x="8"
                            y="8"
                            width="12"
                            height="12"
                            fill="currentColor"
                          />

                          <rect
                            x="72"
                            y="0"
                            width="28"
                            height="28"
                            fill="currentColor"
                          />
                          <rect
                            x="76"
                            y="4"
                            width="20"
                            height="20"
                            fill="white"
                          />
                          <rect
                            x="80"
                            y="8"
                            width="12"
                            height="12"
                            fill="currentColor"
                          />

                          <rect
                            x="0"
                            y="72"
                            width="28"
                            height="28"
                            fill="currentColor"
                          />
                          <rect
                            x="4"
                            y="76"
                            width="20"
                            height="20"
                            fill="white"
                          />
                          <rect
                            x="8"
                            y="80"
                            width="12"
                            height="12"
                            fill="currentColor"
                          />

                          {/* Simulated QR Pixels */}
                          <rect x="35" y="5" width="8" height="8" />
                          <rect x="50" y="10" width="12" height="6" />
                          <rect x="45" y="25" width="15" height="8" />
                          <rect x="5" y="35" width="10" height="15" />
                          <rect x="20" y="45" width="20" height="8" />
                          <rect x="8" y="55" width="12" height="12" />
                          <rect x="85" y="35" width="10" height="18" />
                          <rect x="70" y="48" width="12" height="12" />
                          <rect x="40" y="60" width="15" height="15" />
                          <rect x="65" y="75" width="20" height="8" />
                          <rect x="85" y="65" width="8" height="20" />
                          <rect x="35" y="85" width="22" height="10" />

                          {/* Tiny QR Center Logo Mock */}
                          <rect
                            x="42"
                            y="42"
                            width="16"
                            height="16"
                            fill="white"
                          />
                          <rect
                            x="45"
                            y="45"
                            width="10"
                            height="10"
                            fill="emerald-600"
                          />
                        </svg>
                        <div className="absolute inset-0 bg-emerald-900/5 backdrop-blur-[0.5px] opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-emerald-800 text-[10px] font-bold uppercase">
                          QRIS DYNAMIC
                        </div>
                      </div>

                      <div className="text-[10px] font-semibold text-slate-400">
                        Total Bayar:{" "}
                        <span className="font-extrabold text-slate-800">
                          {formatCurrency(grandTotal)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* BANK TRANSFER MOCK */}
                  {paymentMethod === "transfer" && (
                    <div className="space-y-4">
                      <div className="space-y-2.5 text-xs text-slate-600">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Rekening Tujuan
                        </span>
                        <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-inner flex items-center justify-between">
                          <div>
                            <p className="font-extrabold text-slate-900">
                              BANK BCA
                            </p>
                            <p className="font-mono text-slate-500 mt-0.5">
                              822-1090-880
                            </p>
                            <p className="text-[10px] text-slate-400">
                              a/n Tisan Retail Indo
                            </p>
                          </div>
                          <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                            Salin
                          </span>
                        </div>
                        <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-inner flex items-center justify-between">
                          <div>
                            <p className="font-extrabold text-slate-900">
                              BANK MANDIRI
                            </p>
                            <p className="font-mono text-slate-500 mt-0.5">
                              132-00-9988-1234
                            </p>
                            <p className="text-[10px] text-slate-400">
                              a/n Tisan Retail Indo
                            </p>
                          </div>
                          <span className="text-[10px] font-bold bg-orange-50 text-orange-700 px-2 py-0.5 rounded">
                            Salin
                          </span>
                        </div>
                      </div>

                      <label className="block mt-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Nomor Referensi Transfer
                        </span>
                        <input
                          type="text"
                          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                          placeholder="Contoh: TX-88219"
                          {...register("referenceNumber")}
                        />
                      </label>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting || cartItems.length === 0}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer shadow-lg shadow-emerald-600/10"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m4.5 12.75 6 6 9-13.5"
                      />
                    </svg>
                    <span>Checkout &amp; Simpan</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* Receipt Success Modal (Appears immediately after checkout) */}
      {isReceiptModalOpen && lastTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl flex flex-col p-6 max-h-[92vh]">
            {/* Header Status */}
            <div className="text-center mb-4">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 mb-2">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m4.5 12.75 6 6 9-13.5"
                  />
                </svg>
              </div>
              <h3 className="text-base font-black text-slate-900 leading-tight">
                Checkout Berhasil
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Struk belanja siap dicetak atau disimpan.
              </p>
            </div>

            {/* Scrollable Receipt View */}
            <div className="flex-1 overflow-y-auto border border-slate-200/80 bg-slate-50/50 p-5 rounded-2xl font-mono text-[11px] text-slate-700 shadow-inner relative mb-4">
              {/* Receipt Header */}
              <div className="text-center space-y-1">
                <p className="font-extrabold text-sm text-slate-900 uppercase">
                  TISAN RETAIL
                </p>
                <p className="text-[10px] text-slate-500">
                  Kav. 44, Merak St.
                </p>
                <p className="text-[10px] text-slate-400">
                  Tlp: +62 811-2233-4455
                </p>
              </div>

              {/* Separator */}
              <div className="my-3 border-t border-dashed border-slate-300" />

              {/* Order Meta Info */}
              <div className="space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>No. Struk:</span>
                  <span className="font-bold text-slate-900">
                    {lastTransaction.id}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Waktu:</span>
                  <span>{formatDateTime(lastTransaction.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir:</span>
                  <span>{lastTransaction.cashierName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Bayar:</span>
                  <span className="uppercase font-bold text-slate-800">
                    {lastTransaction.paymentMethod}
                  </span>
                </div>
                {lastTransaction.referenceNumber && (
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Reff:</span>
                    <span>{lastTransaction.referenceNumber}</span>
                  </div>
                )}
              </div>

              {/* Separator */}
              <div className="my-3 border-t border-dashed border-slate-300" />

              {/* Itemized List */}
              <div className="space-y-2">
                {lastTransaction.items.map((item) => (
                  <div key={item.productId} className="space-y-0.5">
                    <div className="flex justify-between text-slate-900 font-bold">
                      <span>{item.name}</span>
                      <span>{formatCurrency(item.subtotal)}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {item.quantity} x {formatCurrency(item.price)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Separator */}
              <div className="my-3 border-t border-dashed border-slate-300" />

              {/* Financial calculations */}
              <div className="space-y-1 font-bold">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(lastTransaction.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-900 text-xs font-black">
                  <span>Grand Total:</span>
                  <span>{formatCurrency(lastTransaction.grandTotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Dibayar:</span>
                  <span>{formatCurrency(lastTransaction.paidAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-800 font-black border-t border-dotted border-slate-300 pt-1 mt-1 font-mono">
                  <span>Kembalian:</span>
                  <span>{formatCurrency(lastTransaction.changeAmount)}</span>
                </div>
              </div>

              {/* Struk Footer */}
              <div className="mt-5 text-center text-[10px] text-slate-400 space-y-2">
                <p>Terima kasih atas kunjungan Anda!</p>
                {/* Barcode Mock */}
                <div className="mx-auto w-32 h-8 bg-white border border-slate-200 flex items-center justify-center p-1 rounded">
                  <div className="w-full h-full bg-repeating-linear-gradient flex gap-0.5">
                    <div className="w-[2px] bg-slate-950 h-full" />
                    <div className="w-[1px] bg-slate-950 h-full" />
                    <div className="w-[3px] bg-slate-950 h-full" />
                    <div className="w-[1px] bg-white h-full" />
                    <div className="w-[2px] bg-slate-950 h-full" />
                    <div className="w-[4px] bg-slate-950 h-full" />
                    <div className="w-[1px] bg-slate-950 h-full" />
                    <div className="w-[2px] bg-white h-full" />
                    <div className="w-[3px] bg-slate-950 h-full" />
                    <div className="w-[1px] bg-slate-950 h-full" />
                    <div className="w-[2px] bg-slate-950 h-full" />
                    <div className="w-[1px] bg-white h-full" />
                    <div className="w-[3px] bg-slate-950 h-full" />
                    <div className="w-[2px] bg-slate-950 h-full" />
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 mt-2">
              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  className="lucide lucide-printer-icon lucide-printer w-4 h-4"
                >
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6" />
                  <rect x="6" y="14" width="12" height="8" rx="1" />
                </svg>
                <span>Cetak Struk</span>
              </button>
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(false)}
                className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default PosPage;
