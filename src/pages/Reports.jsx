import { BarChart3, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { usePagePerms } from "../components/common";

export default function Reports() {
  const { canView: canViewSales } = usePagePerms("sales");

  return (
    <div className="w-full space-y-5 font-sans text-gray-800" dir="rtl">
      <div className="border-b border-gray-200 pb-4">
        <div className="flex items-center gap-2.5">
          <FileText size={20} className="text-slate-700" />
          <h1 className="text-xl font-bold text-gray-900">گزارش‌ها</h1>
        </div>
        <p className="mt-1 text-xs font-medium text-gray-500">
          گزارش‌ها و تحلیل‌های سیستم
        </p>
      </div>

      {canViewSales && (
        <Link
          to="/reports/sales-analytics"
          className="flex max-w-md items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-2xs transition-colors hover:bg-emerald-100"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700">
            <BarChart3 size={20} />
          </span>
          <span>
            <span className="block text-sm font-bold">تحلیل فروش محصولات</span>
            <span className="mt-1 block text-xs text-emerald-800">
              تحلیل مقدار و مبلغ فروش بر اساس محصول، مشتری و تاریخ
            </span>
          </span>
        </Link>
      )}
    </div>
  );
}
