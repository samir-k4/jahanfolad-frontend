import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiUrl } from "../api";
import { showToast } from "../utils";
import { getCleanErrorMessage } from "../utils/errorHandler";

const fmt = (value) => Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
const money = (value, currency) => `${fmt(value)} ${currency === "AFN" ? "؋" : "$"}`;
const inputClass = "h-9 min-w-0 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-800 outline-none focus:border-emerald-600";
const statusLabels = { paid: "تسویه‌شده", partial: "قسمتی", unpaid: "باقی‌دار" };

function ChartCard({ title, children, empty }) {
  return (
    <section className="w-full rounded-lg border border-gray-200 bg-white p-3">
      <h2 className="mb-3 font-bold text-gray-900">{title}</h2>
      {empty ? (
        <p className="py-6 text-center text-xs text-gray-500">اطلاعاتی پیدا نشد.</p>
      ) : (
        <div className="h-[380px] w-full">{children}</div>
      )}
    </section>
  );
}

const shortLabel = (value) => {
  const label = String(value || "بدون نام");
  return label.length > 18 ? `${label.slice(0, 18)}…` : label;
};

const chartTooltip = (value, name) => [fmt(value), name === "sales_amount" ? "مبلغ فروش" : name];

export default function SalesAnalyticsPage() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({
    from_date: "", to_date: "", status: "all", currency: "all", product_id: "",
    customer_id: "", sale_type: "", target_account: "", search: "",
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(apiUrl("/products")).then((res) => res.json()),
      fetch(apiUrl("/customers?per_page=1000")).then((res) => res.json()),
    ]).then(([productBody, customerBody]) => {
      setProducts(productBody?.data || productBody || []);
      setCustomers(customerBody?.data || customerBody || []);
    }).catch((error) => showToast.error(getCleanErrorMessage(error, "خطا در دریافت گزینه‌های تحلیل")));
  }, []);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== "" && value !== "all") params.set(key, value);
      });
      const res = await fetch(apiUrl(`/sales-invoices/analytics?${params.toString()}`), { headers: { Accept: "application/json" } });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || "خطا در دریافت تحلیل فروش");
      setReport(body);
    } catch (error) {
      showToast.error(getCleanErrorMessage(error, "خطا در دریافت تحلیل فروش"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAnalytics(); }, []);

  const summary = report?.summary;
  const trend = report?.trend || [];
  const statusBreakdown = report?.status_breakdown || [];
  const selectedCurrency = filters.currency === "all" ? null : filters.currency;
  const summaryAmount = (value) => selectedCurrency ? money(value, selectedCurrency) : "تفکیک‌شده بر اساس واحد";

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  return (
    <div className="w-full space-y-4 font-sans text-gray-800" dir="rtl">
      <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-bold text-gray-900"><BarChart3 size={19} className="text-emerald-700" /><span>تحلیل فروش</span></div>
          <p className="mt-1 text-xs leading-5 text-gray-500">خلاصه فروش، روند فاکتورها، محصولات، مشتریان و وضعیت پرداخت</p>
        </div>
        <Link to="/reports" className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 sm:w-auto"><ArrowRight size={15} />بازگشت به گزارش‌ها</Link>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <input className={inputClass} value={filters.from_date} onChange={(e) => updateFilter("from_date", e.target.value)} placeholder="از تاریخ: 1403/01/01" />
        <input className={inputClass} value={filters.to_date} onChange={(e) => updateFilter("to_date", e.target.value)} placeholder="تا تاریخ: 1403/12/29" />
        <select className={inputClass} value={filters.status} onChange={(e) => updateFilter("status", e.target.value)}><option value="all">همه وضعیت‌ها</option><option value="paid">کاملاً تسویه</option><option value="partial">تسویه قسمتی</option><option value="unpaid">باقی‌دار</option></select>
        <select className={inputClass} value={filters.currency} onChange={(e) => updateFilter("currency", e.target.value)}><option value="all">همه واحدها</option><option value="AFN">افغانی</option><option value="USD">دالر</option></select>
        <input className={inputClass} value={filters.search} onChange={(e) => updateFilter("search", e.target.value)} placeholder="جستجوی فاکتور، مشتری یا محصول" />
        <select className={inputClass} value={filters.product_id} onChange={(e) => updateFilter("product_id", e.target.value)}><option value="">همه محصولات</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select>
        <select className={inputClass} value={filters.customer_id} onChange={(e) => updateFilter("customer_id", e.target.value)}><option value="">همه مشتریان</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} ({customer.customer_code || customer.id})</option>)}</select>
        <input className={inputClass} value={filters.sale_type} onChange={(e) => updateFilter("sale_type", e.target.value)} placeholder="نوع فروش" />
        <input className={inputClass} value={filters.target_account} onChange={(e) => updateFilter("target_account", e.target.value)} placeholder="حساب مقصد" />
        <button type="button" onClick={loadAnalytics} disabled={loading} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"><RefreshCw size={14} className={loading ? "animate-spin" : ""} />تحلیل</button>
      </div>

      {loading && !report ? <div className="rounded-lg border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">در حال محاسبه...</div> : (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["فروش کل", summaryAmount(summary?.sales_amount)],
              ["دریافتی", summaryAmount(summary?.paid_amount)],
              ["باقی‌مانده", summaryAmount(summary?.remaining_amount)],
              ["تعداد فاکتور", fmt(summary?.invoice_count)],
              ["مقدار فروش", fmt(summary?.quantity)],
              ["مقدار قابل محاسبه", fmt(summary?.billable_quantity)],
              ["فروش افغانی", money(summary?.afn_sales_amount, "AFN")],
              ["فروش دالر", money(summary?.usd_sales_amount, "USD")],
            ].map(([label, value]) => <div key={label} className="rounded-lg border border-gray-200 bg-white p-3 shadow-2xs"><p className="text-[11px] font-medium text-gray-500">{label}</p><p className="mt-1 break-words font-mono text-base font-bold text-gray-900" dir="ltr">{summary ? value : "—"}</p></div>)}
          </div>

          <div className="grid grid-cols-1 gap-4">
            <ChartCard title="روند فروش به تاریخ فاکتور" empty={trend.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 10, right: 12, left: 12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={shortLabel} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} width={70} />
                  <Tooltip formatter={chartTooltip} labelFormatter={(label) => `تاریخ: ${label || "بدون تاریخ"}`} />
                  <Legend formatter={() => "مبلغ فروش"} />
                  <Line type="monotone" dataKey="sales_amount" name="sales_amount" stroke="#059669" strokeWidth={3} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
            <section className="rounded-lg border border-gray-200 bg-white p-3">
              <h2 className="mb-3 font-bold text-gray-900">وضعیت پرداخت</h2>
              {statusBreakdown.length === 0 ? <p className="py-6 text-center text-xs text-gray-500">اطلاعاتی پیدا نشد.</p> : <div className="space-y-3">{statusBreakdown.map((item) => <div key={item.status} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 p-3 text-xs"><span className="font-bold">{statusLabels[item.status] || item.status}</span><span>{fmt(item.invoice_count)} فاکتور</span><span className="font-mono" dir="ltr">{money(item.sales_amount, filters.currency === "AFN" ? "AFN" : "USD")}</span><span className="text-red-700 font-mono" dir="ltr">باقی: {fmt(item.remaining_amount)}</span></div>)}</div>}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <ChartCard title="پرفروش‌ترین محصولات" empty={!report?.products?.length}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report?.products || []} margin={{ top: 10, right: 20, left: 12, bottom: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="product_name" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={95} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} width={70} />
                  <Tooltip formatter={chartTooltip} labelFormatter={(label) => `محصول: ${label}`} />
                  <Legend formatter={() => "مبلغ فروش"} />
                  <Bar dataKey="sales_amount" name="sales_amount" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="مشتریان بر اساس مبلغ خرید" empty={!report?.customers?.length}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report?.customers || []} margin={{ top: 10, right: 12, left: 12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="customer_name" tick={{ fontSize: 11 }} tickFormatter={shortLabel} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={fmt} width={70} />
                  <Tooltip formatter={chartTooltip} labelFormatter={(label) => `مشتری: ${label}`} />
                  <Legend formatter={() => "مبلغ خرید"} />
                  <Line type="monotone" dataKey="sales_amount" name="sales_amount" stroke="#2563eb" strokeWidth={3} dot={{ r: 4, fill: "#2563eb" }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead><tr className="bg-slate-100 text-gray-700"><th className="border-l border-gray-200 px-3 py-2 text-right">محصول</th><th className="border-l border-gray-200 px-3 py-2 text-right">مشتری</th><th className="border-l border-gray-200 px-3 py-2 text-center">واحد</th><th className="border-l border-gray-200 px-3 py-2 text-center">فاکتورها</th><th className="border-l border-gray-200 px-3 py-2 text-center">مقدار</th><th className="border-l border-gray-200 px-3 py-2 text-center">قابل محاسبه</th><th className="px-3 py-2 text-center">مبلغ فروش</th></tr></thead>
              <tbody>{loading ? <tr><td colSpan={7} className="p-8 text-center text-gray-500">در حال محاسبه...</td></tr> : !report?.rows?.length ? <tr><td colSpan={7} className="p-8 text-center text-gray-500">برای این فیلتر اطلاعاتی پیدا نشد.</td></tr> : report.rows.map((row) => <tr key={`${row.product_id || row.product_name}-${row.customer_id || row.customer_name}-${row.currency}`} className="border-t border-gray-100 hover:bg-gray-50"><td className="max-w-[220px] whitespace-normal break-words px-3 py-2 font-bold text-gray-900">{row.product_name}</td><td className="max-w-[220px] whitespace-normal break-words px-3 py-2 text-gray-700">{row.customer_name}</td><td className="px-3 py-2 text-center font-mono">{row.currency}</td><td className="px-3 py-2 text-center font-mono">{fmt(row.invoice_count)}</td><td className="px-3 py-2 text-center font-mono">{fmt(row.quantity)}</td><td className="px-3 py-2 text-center font-mono">{fmt(row.billable_quantity)}</td><td className="px-3 py-2 text-center font-mono font-bold" dir="ltr">{money(row.sales_amount, row.currency)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
