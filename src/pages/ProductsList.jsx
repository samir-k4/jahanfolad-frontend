import { useState, useEffect, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Info, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  ProductCategoryFormModal,
  ProductDetailsModal,
  ProductFormModal,
} from "../components/products";
import TooltipButton from "../components/common/TooltipButton";
import { formatProductName } from "../utils/productFormat";
import { showToast } from "../utils/toast";
import { getCleanErrorMessage } from "../utils/errorHandler";
import { apiFetch, apiList } from "../api";
import { useAuth } from "../context/AuthContext";
import useDebounce from "../hooks/useDebounce";
const includes = (value, term) =>
  String(value ?? "").toLowerCase().includes(term);
const CATEGORY_TONES = [
  {
    header: "bg-blue-50",
  },
  {
    header: "bg-cyan-50",
  },
  {
    header: "bg-emerald-50",
  },
  {
    header: "bg-amber-50",
  },
  {
    header: "bg-violet-50",
  },
  {
    header: "bg-rose-50",
  },
  {
    header: "bg-teal-50",
  },
];
export default function ProductsList() {
  const { t } = useTranslation("products");
  const { can } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [formMode, setFormMode] = useState(null);
  const [editProduct, setEditProduct] = useState(null);
  const [editCategory, setEditCategory] = useState(null);
  const [detailsProduct, setDetailsProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [productsData, categoriesData] = await Promise.all([
        apiList("/products?include_inactive=true"),
        apiList("/product-categories"),
      ]);
      setProducts(productsData);
      setCategories(categoriesData);
    } catch (err) {
      setError(t("messages.fetchProductsError"));
      showToast.error(t("messages.fetchProductsError"));
    } finally {
      setLoading(false);
    }
  }, [t]);
  useEffect(() => {
    loadData();
  }, [loadData]);
  const closeForm = () => {
    setFormMode(null);
    setEditProduct(null);
  };
  const handleSaved = () => {
    closeForm();
    loadData();
  };
  const handleCategorySaved = () => {
    setEditCategory(null);
    loadData();
  };
  const handleToggleActive = async (product) => {
    const isActive = product.is_active !== false;
    const nextIsActive = !isActive;
    try {
      await apiFetch(`/products/${product.id}`, {
        method: "PATCH",
        body: { is_active: nextIsActive },
      });
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, is_active: nextIsActive } : item,
        ),
      );
      setDetailsProduct((current) =>
        current?.id === product.id
          ? { ...current, is_active: nextIsActive }
          : current,
      );
      showToast.success(
        t(nextIsActive ? "messages.activateSuccess" : "messages.deactivateSuccess"),
      );
    } catch (err) {
      showToast.error(
        getCleanErrorMessage(err, t("messages.updateStatusError")),
      );
    }
  };
  const deleteProduct = async (target) => {
    if (!target || deletingProduct) return;
    setDeletingProduct(true);
    try {
      const result = await apiFetch(`/products/${target.id}`, {
        method: "DELETE",
      });
      showToast.success(result?.message || t("messages.deleteSuccess"));
    } catch (err) {
      const stockLocations = err?.data?.stock_by_branch;
      const stockDetails = Array.isArray(stockLocations)
        ? stockLocations
            .map(({ branch_name, quantity }) =>
              t("messages.deleteBlockedStockLocation", {
                branch: branch_name,
                quantity,
              }),
            )
            .join("، ")
        : "";
      const hiddenStockDetails = err?.data?.has_unlisted_stock
        ? t("messages.deleteBlockedUnlistedStock")
        : "";
      const errorMessage = getCleanErrorMessage(err, t("messages.deleteError"));
      showToast.error(
        [errorMessage, stockDetails, hiddenStockDetails]
          .filter(Boolean)
          .join(" "),
      );
    } finally {
      setDeletingProduct(false);
      void loadData();
    }
  };
  const handleDeleteProduct = (target, alreadyConfirmed = false) => {
    if (!target) return;
    closeForm();
    if (alreadyConfirmed) {
      void deleteProduct(target);
      return;
    }
    const formattedName = formatProductName(target.name);
    setProducts((prev) => prev.filter((p) => p.id !== target.id));
    showToast.undo(t("messages.deleteUndo", { name: formattedName }), {
      duration: 4000,
      onUndo: () => {
        void loadData();
        showToast.info(t("messages.deleteCancelled", { name: formattedName }));
      },
      onConfirm: () => deleteProduct(target),
    });
  };
  const filteredCategories = useMemo(() => {
    const term = debouncedSearchTerm.trim().toLowerCase();
    return categories
      .map((category) => {
        const categoryProducts = products.filter(
          (product) => String(product.category_id) === String(category.id),
        );
        const matched = categoryProducts.filter((product) => {
          const isActive = product.is_active !== false;
          if (statusFilter === "active" && !isActive) return false;
          if (statusFilter === "inactive" && isActive) return false;
          if (!term) return true;
          return (
            includes(product.name, term) ||
            includes(category.name, term) ||
            includes(category.unit, term) ||
            includes(product.weight, term)
          );
        });
        return { ...category, products: matched };
      })
      .filter((category) => category.products.length > 0);
  }, [categories, products, debouncedSearchTerm, statusFilter]);
  const visibleProductCount = filteredCategories.reduce(
    (count, category) => count + category.products.length,
    0,
  );
  if (loading) {
    return (
      <div className="space-y-4 font-sans" dir="rtl">
        <div className="h-16 animate-pulse rounded-sm bg-gray-100" />
        <div className="h-14 animate-pulse rounded-sm bg-gray-100" />
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-sm border border-gray-200 bg-gray-50"
            />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div
        className="flex flex-col items-center gap-3 rounded-card border border-gray-200 bg-gray-50 p-10 text-center font-sans"
        dir="rtl"
      >
        <p className="font-bold text-gray-700">
          {t("list.fetchErrorPrefix")} {error}
        </p>
        <button
          type="button"
          onClick={loadData}
          className="rounded-btn border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-100"
        >
          {t("list.retry")}
        </button>
      </div>
    );
  }
  return (
    <div className="w-full space-y-5 font-sans" dir="rtl">
      <header className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-gray-900">
            {t("page.title")}
          </h1>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            {t("page.subtitle")}
          </p>
        </div>
        {can("products", "create") && (
          <button
            type="button"
            onClick={() => setFormMode("create")}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-btn bg-slate-800 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-900"
          >
            <Plus size={17} />
            {t("list.addProductButton")}
          </button>
        )}
      </header>

      <section
        className="space-y-3 rounded-card border border-gray-200 bg-white p-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0"
        aria-label={t("list.filtersLabel")}
      >
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="search"
            aria-label={t("list.searchLabel")}
            placeholder={t("list.searchPlaceholder")}
            className="w-full rounded-input border border-gray-200 bg-white py-2.5 pr-10 pl-10 text-sm text-gray-900 outline-none transition focus:border-slate-500"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label={t("list.clearSearch")}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 transition-colors hover:text-gray-700"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-btn border border-gray-200 bg-gray-50 p-1">
          {["all", "active", "inactive"].map((filter) => {
            const selected = statusFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={selected}
                onClick={() => setStatusFilter(filter)}
                className={`rounded-btn px-3 py-2 text-xs font-bold transition-colors ${
                  selected
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {t(`list.filters.${filter}`)}
              </button>
            );
          })}
        </div>

        <p
          className="shrink-0 text-xs font-semibold text-gray-500"
          aria-live="polite"
        >
          {t("list.visibleProducts", { count: visibleProductCount })}
        </p>
      </section>

      {filteredCategories.length > 0 ? (
        <div className="space-y-3">
          {filteredCategories.map((category) => {
            const unit = category.unit || "کارتن";
            const tone =
              CATEGORY_TONES[
                Math.abs(Number(category.id) || 0) % CATEGORY_TONES.length
              ];
            return (
              <section
                key={category.id}
                className="overflow-hidden rounded-card border border-gray-200 bg-white"
              >
                <header
                  className={`flex flex-col gap-3 border-b border-gray-200 ${tone.header} px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5`}
                >
                  <div className="flex min-w-0 items-center">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-gray-900">
                        {category.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                        <span>
                          {t("list.categoryUnitLabel")}:{" "}
                          <strong className="font-semibold text-gray-700">
                            {unit}
                          </strong>
                        </span>
                        <span>
                          {t("list.productsCount", {
                            count: category.products.length,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                  {can("products", "edit") && (
                    <button
                      type="button"
                      onClick={() => setEditCategory(category)}
                      className="self-end rounded-btn border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 sm:self-auto"
                    >
                      {t("list.tooltipEditCategory")}
                    </button>
                  )}
                </header>

                <div className="overflow-x-auto">
                  <table
                    className="w-full min-w-[820px] border-collapse text-right"
                    dir="rtl"
                  >
                    <thead>
                      <tr className="text-xs font-bold text-gray-600">
                        <th scope="col" className="w-12 border-l border-gray-200 px-2 py-2 text-center">
                          {t("list.colIndex")}
                        </th>
                        <th scope="col" className="min-w-[250px] border-l border-gray-200 px-3 py-2">
                          {t("list.colProduct")}
                        </th>
                        <th scope="col" className="w-32 border-l border-gray-200 px-2 py-2 text-center">
                          {t("insertModal.weightFieldLabel")}
                        </th>
                        <th scope="col" className="w-28 border-l border-gray-200 px-2 py-2 text-center">
                          {t("list.colUnit")}
                        </th>
                        <th scope="col" className="w-32 border-l border-gray-200 px-2 py-2 text-center">
                          {t("list.colThreshold")}
                        </th>
                        <th scope="col" className="w-24 border-l border-gray-200 px-2 py-2 text-center">
                          {t("list.colStatus")}
                        </th>
                        <th scope="col" className="w-28 border-l border-gray-200 px-2 py-2 text-center">
                          {t("list.colActions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-gray-700">
                      {category.products.map((product, index) => {
                        const isActive = product.is_active !== false;
                        const isVariable = product.weight_type === "variable";
                        const stockUnit = isVariable ? "کیلوگرم" : unit;
                        const displayName = formatProductName(
                          product,
                          category.name,
                        );
                        return (
                          <tr
                            key={product.id}
                            className="border-t border-gray-200"
                          >
                            <td className="border-l border-gray-200 px-2 py-1.5 text-center font-mono text-xs text-gray-500">
                              {index + 1}
                            </td>
                            <td className="border-l border-gray-200 px-3 py-1.5">
                              <span
                                dir="auto"
                                title={displayName}
                                className="block max-w-[380px] truncate text-xs font-semibold leading-5 text-gray-900"
                              >
                                {displayName}
                              </span>
                            </td>
                            <td className="border-l border-gray-200 px-2 py-1.5 text-center">
                              <span
                                dir="auto"
                                className="text-xs font-medium text-gray-700"
                              >
                                {isVariable
                                  ? t("insertModal.weightTypes.variable")
                                  : product.weight ||
                                    t("table.emptyValue", { ns: "common" })}
                              </span>
                            </td>
                            <td className="border-l border-gray-200 px-2 py-1.5 text-center text-xs text-gray-600">
                              {unit}
                            </td>
                            <td className="border-l border-gray-200 px-2 py-1.5 text-center">
                              <span
                                dir="auto"
                                className="text-xs text-gray-700"
                              >
                                {product.low_stock_threshold ?? 10} {stockUnit}
                              </span>
                            </td>
                            <td className="border-l border-gray-200 px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  can("products", "edit") &&
                                  handleToggleActive(product)
                                }
                                disabled={!can("products", "edit")}
                                aria-label={t(
                                  isActive
                                    ? "list.deactivateButton"
                                    : "list.activateButton",
                                )}
                                className={`inline-flex items-center rounded-badge border border-gray-200 px-2 py-0.5 text-[11px] font-semibold disabled:cursor-default ${
                                  isActive
                                    ? "bg-gray-100 text-gray-700"
                                    : "bg-white text-gray-500"
                                }`}
                              >
                                {t(
                                  isActive
                                    ? "list.activeStatus"
                                    : "list.inactiveStatus",
                                )}
                              </button>
                            </td>
                            <td className="border-l border-gray-200 px-2 py-1.5">
                              <div className="flex items-center justify-center gap-1">
                                <TooltipButton
                                  icon={<Info size={14} />}
                                  ariaLabel={t("list.detailsButton")}
                                  tooltip={t("list.detailsButton")}
                                  onClick={() =>
                                    setDetailsProduct({ ...product, category })
                                  }
                                  className="border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
                                />
                                {can("products", "edit") && (
                                  <TooltipButton
                                    icon={<Pencil size={14} />}
                                    ariaLabel={t("list.tooltipEdit")}
                                    tooltip={t("list.tooltipEdit")}
                                    onClick={() => {
                                      setEditProduct(product);
                                      setFormMode("edit");
                                    }}
                                    className="border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
                                  />
                                )}
                                {can("products", "delete") && (
                                  <TooltipButton
                                    icon={<Trash2 size={14} />}
                                    ariaLabel={t("editModal.deleteButton")}
                                    tooltip={t("editModal.deleteButton")}
                                    onClick={() =>
                                      handleDeleteProduct(product)
                                    }
                                    className="border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
                                  />
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-card border border-dashed border-gray-200 bg-white px-5 py-12 text-center">
          <p className="text-sm font-bold text-gray-800">
            {t("list.emptyTitle")}
          </p>
          <p className="mt-1 max-w-md text-sm leading-6 text-gray-500">
            {t("list.emptyDescription")}
          </p>
          {(searchTerm || statusFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
              }}
              className="mt-4 rounded-btn border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50"
            >
              {t("list.clearFilters")}
            </button>
          )}
        </div>
      )}
      <ProductFormModal
        mode={formMode === "edit" ? "edit" : "create"}
        isOpen={Boolean(formMode)}
        onClose={closeForm}
        product={editProduct}
        categories={categories}
        onSaved={handleSaved}
        onDelete={can("products", "delete") ? handleDeleteProduct : undefined}
      />
      <ProductCategoryFormModal
        isOpen={Boolean(editCategory)}
        category={editCategory}
        onClose={() => setEditCategory(null)}
        onSaved={handleCategorySaved}
      />
      <ProductDetailsModal
        product={detailsProduct}
        onClose={() => setDetailsProduct(null)}
      />
    </div>
  );
}
