"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Loader2, ExternalLink, Settings2, Plus, Trash2, Factory, CheckCircle2, X } from "lucide-react";

export default function AdminCustomDesigns() {
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [promotingId, setPromotingId] = useState(null);

  // Config Modal State
  const [configOpen, setConfigOpen] = useState(false);
  const [configLoading, setConfigLoading] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState("");
  const [categories, setCategories] = useState([]);
  const [customProducts, setCustomProducts] = useState([]);
  const [catalogSuggestions, setCatalogSuggestions] = useState({ categories: [], products: [] });
  const [materialTypes, setMaterialTypes] = useState([]);
  const [quantityTiers, setQuantityTiers] = useState([]);
  const [extraCategories, setExtraCategories] = useState([]);
  const [categoryOverrides, setCategoryOverrides] = useState([]);
  const [selectedOverrideCat, setSelectedOverrideCat] = useState("");
  const [newCategoryInput, setNewCategoryInput] = useState("");

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/custom-designs", { cache: "no-store" });
        const data = await res.json();
        if (!ignore && res.ok && data?.requests) {
          setRequests(data.requests);
        } else if (!ignore && !res.ok) {
          setError(data?.error || "Failed to load");
        }
      } catch (err) {
        if (!ignore) setError(err.message);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, []);

  const openConfigModal = async () => {
    setConfigOpen(true);
    setConfigLoading(true);
    setConfigSavedMsg("");
    try {
      const cfgRes = await fetch("/api/admin/custom-design-config", { cache: "no-store" });
      const data = await cfgRes.json();
      if (cfgRes.ok && data.config) {
        const cfgCats =
          data.config.categories && data.config.categories.length > 0
            ? data.config.categories
            : data.config.extraCategories || [];
        setCategories(cfgCats);
        setCustomProducts(data.config.customProducts || []);
        setMaterialTypes(data.config.materialTypes || []);
        setQuantityTiers(data.config.quantityTiers || []);
        setExtraCategories(data.config.extraCategories || []);
        setCategoryOverrides(data.config.categoryOverrides || []);
        if (!selectedOverrideCat && cfgCats.length > 0) {
          setSelectedOverrideCat(cfgCats[0]);
        }
      }
      if (data.catalogSuggestions) {
        setCatalogSuggestions(data.catalogSuggestions);
      }
    } catch (err) {
      console.error("Failed to load config:", err);
    } finally {
      setConfigLoading(false);
    }
  };

  const saveConfig = async () => {
    setConfigSaving(true);
    setConfigSavedMsg("");
    try {
      const res = await fetch("/api/admin/custom-design-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories,
          customProducts,
          materialTypes,
          quantityTiers,
          extraCategories: categories,
          categoryOverrides,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save configuration");
      setCategories(data.config.categories || []);
      setCustomProducts(data.config.customProducts || []);
      setMaterialTypes(data.config.materialTypes || []);
      setQuantityTiers(data.config.quantityTiers || []);
      setExtraCategories(data.config.extraCategories || []);
      setCategoryOverrides(data.config.categoryOverrides || []);
      setConfigSavedMsg("Saved! Only these options will appear on Custom Design.");
    } catch (err) {
      alert(err.message);
    } finally {
      setConfigSaving(false);
    }
  };

  const updateStatus = async (id, newStatus) => {
    try {
      const res = await fetch(`/api/admin/custom-designs/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");

      setRequests((prev) =>
        prev.map((r) => (r._id === id ? { ...r, status: newStatus } : r))
      );
      if (selectedRequest && selectedRequest._id === id) {
        setSelectedRequest((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const promoteToSupplyChain = async (id) => {
    setPromotingId(id);
    try {
      const res = await fetch(`/api/admin/custom-designs/${id}/promote`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send to supply chain");

      const updatedReq = data.request;
      setRequests((prev) =>
        prev.map((r) => (r._id === id ? { ...r, ...updatedReq } : r))
      );
      if (selectedRequest && selectedRequest._id === id) {
        setSelectedRequest((prev) => ({ ...prev, ...updatedReq }));
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setPromotingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#C8A97A]" />
      </div>
    );
  }

  if (error) {
    return <div className="p-6 text-red-500">{error}</div>;
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1
            className="text-2xl font-semibold text-[#1C1C1A]"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Custom Design Requests
          </h1>
          <p className="text-xs text-[#6B6560] mt-1">
            Review bespoke commissions, configure material &amp; preparation day ranges, and promote to Supply Chain.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={openConfigModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E8DDD0] hover:border-[#4A6741] text-[#1C1C1A] text-xs font-semibold uppercase tracking-wider rounded-lg shadow-xs transition-colors"
          >
            <Settings2 size={15} className="text-[#4A6741]" />
            Form &amp; Lead-Time Settings
          </button>
          <Link
            href="/admin/production?view=custom_designs"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-semibold uppercase tracking-wider rounded-lg transition-colors"
          >
            <Factory size={15} />
            Supply Chain View
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#ECE6DF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF7F2] text-[#9E9088] text-xs uppercase tracking-wider border-b border-[#ECE6DF]">
                <th className="px-5 py-4 font-semibold">Date</th>
                <th className="px-5 py-4 font-semibold">Customer</th>
                <th className="px-5 py-4 font-semibold">Product &amp; Category</th>
                <th className="px-5 py-4 font-semibold">Material &amp; Qty</th>
                <th className="px-5 py-4 font-semibold">Prep Range</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {requests.map((req) => (
                <tr key={req._id} className="border-b border-[#ECE6DF] hover:bg-[#FAF7F2]/50 transition-colors">
                  <td className="px-5 py-4 text-[#6B6560] whitespace-nowrap">
                    {new Date(req.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-[#1C1C1A]">{req.name}</div>
                    <div className="text-xs text-[#6B6560] truncate max-w-[160px]">{req.email}</div>
                    <div className="text-xs text-[#9E9088]">{req.phone || "No phone"}</div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-[#1C1C1A] max-w-[200px] truncate">
                      {req.productName || "Bespoke Commission"}
                    </div>
                    <div className="text-xs text-[#6B6560] max-w-[200px] truncate">
                      {req.category || "—"}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="text-xs text-[#1C1C1A] max-w-[180px] truncate" title={req.material}>
                      {req.material || "—"}
                    </div>
                    <div className="text-xs text-[#9E9088] max-w-[180px] truncate">
                      {req.quantity || "—"}
                    </div>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    {req.prepDayRange ? (
                      <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-md bg-[#F4EFE6] text-[#4A6741] border border-[#E8DDD0]">
                        {req.prepDayRange}
                      </span>
                    ) : (
                      <span className="text-xs text-[#9E9088]">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={req.status}
                      onChange={(e) => updateStatus(req._id, e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full outline-none cursor-pointer border ${
                        req.status === "Pending"
                          ? "bg-amber-100 text-amber-800 border-amber-200"
                          : req.status === "Reviewed"
                          ? "bg-blue-100 text-blue-800 border-blue-200"
                          : "bg-green-100 text-green-800 border-green-200"
                      }`}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Reviewed">Reviewed</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </td>
                  <td className="px-5 py-4 text-right whitespace-nowrap space-x-3">
                    {req.linkedQuoteId ? (
                      <Link
                        href="/admin/production?view=custom_designs"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <CheckCircle2 size={14} /> In Supply Chain
                      </Link>
                    ) : (
                      <button
                        onClick={() => promoteToSupplyChain(req._id)}
                        disabled={promotingId === req._id}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D3B] hover:text-[#1C1C1A] disabled:opacity-50"
                      >
                        {promotingId === req._id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Factory size={13} />
                        )}
                        Send to Supply Chain
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedRequest(req)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4A6741] hover:text-[#3a5233] transition-colors"
                    >
                      View <ExternalLink size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-[#9E9088]">
                    No custom design requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for viewing request details */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#ECE6DF] flex items-center justify-between bg-[#FAF7F2]">
              <h3
                className="text-lg font-semibold text-[#1C1C1A]"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Request Details
              </h3>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-[#9E9088] hover:text-[#1C1C1A]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-1">Customer Name</p>
                  <p className="text-sm text-[#1C1C1A] font-medium">{selectedRequest.name}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-1">Submitted On</p>
                  <p className="text-sm text-[#1C1C1A]">
                    {new Date(selectedRequest.createdAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-1">Email</p>
                  <a href={`mailto:${selectedRequest.email}`} className="text-sm text-[#4A6741] hover:underline">
                    {selectedRequest.email}
                  </a>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-1">Phone</p>
                  <p className="text-sm text-[#1C1C1A]">{selectedRequest.phone || "Not provided"}</p>
                </div>
              </div>

              {/* Structured Commission Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-[#FAF7F2] border border-[#ECE6DF] rounded-xl text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Product / Variant</p>
                  <p className="text-[#1C1C1A] font-semibold mt-0.5">{selectedRequest.productName || "Bespoke"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Category</p>
                  <p className="text-[#1C1C1A] font-medium mt-0.5">{selectedRequest.category || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Material Type</p>
                  <p className="text-[#1C1C1A] font-medium mt-0.5">{selectedRequest.material || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Dimensions</p>
                  <p className="text-[#1C1C1A] font-medium mt-0.5">{selectedRequest.dimensions || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Quantity</p>
                  <p className="text-[#1C1C1A] font-medium mt-0.5">{selectedRequest.quantity || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#9E9088] font-semibold">Prep Day Range</p>
                  <p className="text-[#4A6741] font-bold mt-0.5">{selectedRequest.prepDayRange || "—"}</p>
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-2">
                  Design Description &amp; Requirements
                </p>
                <div className="bg-[#FAF7F2] border border-[#ECE6DF] p-4 rounded-xl text-[#1C1C1A] text-sm whitespace-pre-wrap leading-relaxed">
                  {selectedRequest.description}
                </div>
              </div>

              {selectedRequest.imageUrl && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9E9088] font-semibold mb-2">
                    Reference Image
                  </p>
                  <div className="rounded-xl overflow-hidden border border-[#ECE6DF] inline-block">
                    <Image
                      width={800}
                      height={800}
                      src={selectedRequest.imageUrl}
                      alt="Reference"
                      className="max-w-full max-h-64 object-contain"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#ECE6DF] bg-gray-50 flex flex-wrap items-center justify-between gap-3 mt-auto">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#9E9088] uppercase tracking-wider">Status:</span>
                <select
                  value={selectedRequest.status}
                  onChange={(e) => updateStatus(selectedRequest._id, e.target.value)}
                  className="text-sm font-medium px-3 py-1.5 rounded-lg border border-[#ECE6DF] outline-none"
                >
                  <option value="Pending">Pending</option>
                  <option value="Reviewed">Reviewed</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                {selectedRequest.linkedQuoteId ? (
                  <Link
                    href="/admin/production?view=custom_designs"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-emerald-800 transition-colors"
                  >
                    <Factory size={14} /> View in Supply Chain
                  </Link>
                ) : (
                  <button
                    onClick={() => promoteToSupplyChain(selectedRequest._id)}
                    disabled={promotingId === selectedRequest._id}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4A6741] text-white text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-[#3d5636] transition-colors disabled:opacity-50"
                  >
                    {promotingId === selectedRequest._id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Factory size={14} />
                    )}
                    Send to Supply Chain
                  </button>
                )}
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2 bg-[#1C1C1A] text-white text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-black transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal for configuring Material Types, Quantity Tiers + Day Ranges, and Extra Categories */}
      {configOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#ECE6DF] flex items-center justify-between bg-[#FAF7F2]">
              <div>
                <h3
                  className="text-lg font-semibold text-[#1C1C1A]"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  Custom Design Form &amp; Lead-Time Settings
                </h3>
                <p className="text-xs text-[#6B6560]">
                  Only the Categories, Product Names, Material Types, and Quantity Tiers added here will appear on the Custom Design page.
                </p>
              </div>
              <button onClick={() => setConfigOpen(false)} className="text-[#9E9088] hover:text-[#1C1C1A]">
                <X size={18} />
              </button>
            </div>

            {configLoading ? (
              <div className="p-12 flex items-center justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />
              </div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-8">
                {/* Categories for Custom Design */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                      Custom Design Categories
                    </h4>
                    {catalogSuggestions.categories.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCategories((prev) =>
                            Array.from(new Set([...prev, ...catalogSuggestions.categories]))
                          )
                        }
                        className="text-xs font-semibold text-[#4A6741] hover:underline"
                      >
                        + Import Store Categories
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {categories.map((cat, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-xs bg-[#FAF7F2] border border-[#E8DDD0] px-2.5 py-1 rounded-full"
                      >
                        {cat}
                        <button
                          type="button"
                          onClick={() => setCategories((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[#9E9088] hover:text-rose-500"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                    {categories.length === 0 && (
                      <span className="text-xs text-[#9E9088]">No categories added yet.</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      placeholder="Add category (e.g. Planters, Baskets, Furniture)..."
                      className="flex-1 text-xs px-3 py-2 border border-[#E8DDD0] rounded-lg focus:outline-none focus:border-[#4A6741]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newCategoryInput.trim();
                        if (val && !categories.includes(val)) {
                          setCategories((prev) => [...prev, val]);
                          if (!selectedOverrideCat) setSelectedOverrideCat(val);
                          setNewCategoryInput("");
                        }
                      }}
                      className="px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] text-xs font-semibold rounded-lg hover:border-[#4A6741]"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Products & Color Variants for Custom Design */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                      Product Names &amp; Color Variants
                    </h4>
                    <div className="flex items-center gap-3">
                      {catalogSuggestions.products.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomProducts((prev) => {
                              const existing = new Set(prev.map((p) => `${p.name}|${p.color}`));
                              const additions = catalogSuggestions.products.filter(
                                (p) => !existing.has(`${p.name}|${p.color}`)
                              );
                              return [...prev, ...additions];
                            })
                          }
                          className="text-xs font-semibold text-[#4A6741] hover:underline"
                        >
                          + Import Store Products
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setCustomProducts((prev) => [
                            ...prev,
                            { name: "", category: categories[0] || "", color: "" },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6741] hover:underline"
                      >
                        <Plus size={14} /> Add Product
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {customProducts.map((prod, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={prod.name}
                          onChange={(e) =>
                            setCustomProducts((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p))
                            )
                          }
                          placeholder="Product name"
                          className="col-span-5 text-xs px-3 py-2 border border-[#E8DDD0] rounded-lg focus:outline-none focus:border-[#4A6741]"
                        />
                        <select
                          value={prod.category}
                          onChange={(e) =>
                            setCustomProducts((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, category: e.target.value } : p))
                            )
                          }
                          className="col-span-4 text-xs px-2.5 py-2 border border-[#E8DDD0] rounded-lg bg-[#FAF7F2]"
                        >
                          <option value="">All Categories</option>
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={prod.color}
                          onChange={(e) =>
                            setCustomProducts((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, color: e.target.value } : p))
                            )
                          }
                          placeholder="Color / Variant"
                          className="col-span-2 text-xs px-2.5 py-2 border border-[#E8DDD0] rounded-lg focus:outline-none focus:border-[#4A6741]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCustomProducts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 p-2 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center"
                          aria-label="Remove product"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {customProducts.length === 0 && (
                      <p className="text-xs text-[#9E9088]">
                        No custom design products added yet. Users will see &quot;Other / Specify Product &amp; Color Name&quot;.
                      </p>
                    )}
                  </div>
                </div>

                {/* Material Types */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                      Material Types
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setMaterialTypes((prev) => [...prev, { name: "", description: "", active: true }])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6741] hover:underline"
                    >
                      <Plus size={14} /> Add Material
                    </button>
                  </div>
                  <div className="space-y-2">
                    {materialTypes.map((mat, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={mat.name}
                          onChange={(e) =>
                            setMaterialTypes((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                            )
                          }
                          placeholder="Material name (e.g. Water Hyacinth Stem Fibre)"
                          className="flex-1 text-xs px-3 py-2 border border-[#E8DDD0] rounded-lg focus:outline-none focus:border-[#4A6741]"
                        />
                        <button
                          type="button"
                          onClick={() => setMaterialTypes((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                          aria-label="Remove material"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quantity Tiers & Prep Day Ranges */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                      Quantity Tiers &amp; Preparation Day Ranges
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantityTiers((prev) => [
                          ...prev,
                          { label: "", minDays: 7, maxDays: 14, active: true },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6741] hover:underline"
                    >
                      <Plus size={14} /> Add Quantity Tier
                    </button>
                  </div>
                  <div className="space-y-2">
                    {quantityTiers.map((tier, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={tier.label}
                          onChange={(e) =>
                            setQuantityTiers((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, label: e.target.value } : t))
                            )
                          }
                          placeholder="e.g. 1 – 5 Units (Bespoke Commission)"
                          className="col-span-6 text-xs px-3 py-2 border border-[#E8DDD0] rounded-lg focus:outline-none focus:border-[#4A6741]"
                        />
                        <div className="col-span-2 flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={tier.minDays}
                            onChange={(e) =>
                              setQuantityTiers((prev) =>
                                prev.map((t, i) => (i === idx ? { ...t, minDays: Number(e.target.value) } : t))
                              )
                            }
                            className="w-full text-xs px-2 py-2 border border-[#E8DDD0] rounded-lg"
                            title="Min Days"
                          />
                        </div>
                        <div className="col-span-3 flex items-center gap-1.5">
                          <span className="text-xs text-[#9E9088]">to</span>
                          <input
                            type="number"
                            min={1}
                            value={tier.maxDays}
                            onChange={(e) =>
                              setQuantityTiers((prev) =>
                                prev.map((t, i) => (i === idx ? { ...t, maxDays: Number(e.target.value) } : t))
                              )
                            }
                            className="w-full text-xs px-2 py-2 border border-[#E8DDD0] rounded-lg"
                            title="Max Days"
                          />
                          <span className="text-xs text-[#9E9088]">days</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQuantityTiers((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 p-2 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center"
                          aria-label="Remove tier"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Per-Category Lead Times & Material Overrides */}
                <div className="pt-4 border-t border-[#ECE6DF]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                        Per-Category Lead Times &amp; Materials (Optional Override)
                      </h4>
                      <p className="text-[11px] text-[#6B6560]">
                        Customize preparation day ranges or allowed materials for a specific category. Leave empty to use global defaults.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mb-4">
                    <select
                      value={selectedOverrideCat}
                      onChange={(e) => setSelectedOverrideCat(e.target.value)}
                      className="flex-1 text-xs px-3 py-2 border border-[#E8DDD0] rounded-lg bg-[#FAF7F2] focus:outline-none focus:border-[#4A6741]"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    {selectedOverrideCat &&
                      !categoryOverrides.some(
                        (ov) => ov.category.toLowerCase() === selectedOverrideCat.toLowerCase()
                      ) && (
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryOverrides((prev) => [
                              ...prev,
                              {
                                category: selectedOverrideCat,
                                quantityTiers: quantityTiers.map((q) => ({ ...q })),
                                materialTypes: [],
                              },
                            ])
                          }
                          className="px-3 py-2 bg-[#4A6741] text-white text-xs font-semibold rounded-lg hover:bg-[#3d5636]"
                        >
                          Enable Custom Rules
                        </button>
                      )}
                  </div>

                  {(() => {
                    const ovIdx = categoryOverrides.findIndex(
                      (ov) => ov.category.toLowerCase() === selectedOverrideCat.toLowerCase()
                    );
                    if (ovIdx === -1) return null;
                    const ov = categoryOverrides[ovIdx];
                    const updateOv = (patch) =>
                      setCategoryOverrides((prev) =>
                        prev.map((item, i) => (i === ovIdx ? { ...item, ...patch } : item))
                      );

                    return (
                      <div className="p-4 bg-[#FAF7F2] border border-[#E8DDD0] rounded-xl space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1C1C1A]">{ov.category}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCategoryOverrides((prev) => prev.filter((_, i) => i !== ovIdx))
                            }
                            className="text-xs text-rose-600 hover:underline font-medium"
                          >
                            Reset to Global Default
                          </button>
                        </div>

                        {/* Category Quantity Tiers */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6560]">
                              Quantity Tiers &amp; Days for {ov.category}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateOv({
                                  quantityTiers: [
                                    ...(ov.quantityTiers || []),
                                    { label: "", minDays: 7, maxDays: 14, active: true },
                                  ],
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6741] hover:underline"
                            >
                              <Plus size={13} /> Add Tier
                            </button>
                          </div>
                          {(ov.quantityTiers || []).map((tier, tIdx) => (
                            <div key={tIdx} className="grid grid-cols-12 gap-2 items-center">
                              <input
                                type="text"
                                value={tier.label}
                                onChange={(e) =>
                                  updateOv({
                                    quantityTiers: ov.quantityTiers.map((t, i) =>
                                      i === tIdx ? { ...t, label: e.target.value } : t
                                    ),
                                  })
                                }
                                placeholder="Quantity label"
                                className="col-span-6 text-xs px-2.5 py-1.5 bg-white border border-[#E8DDD0] rounded-lg"
                              />
                              <input
                                type="number"
                                min={1}
                                value={tier.minDays}
                                onChange={(e) =>
                                  updateOv({
                                    quantityTiers: ov.quantityTiers.map((t, i) =>
                                      i === tIdx ? { ...t, minDays: Number(e.target.value) } : t
                                    ),
                                  })
                                }
                                className="col-span-2 text-xs px-2 py-1.5 bg-white border border-[#E8DDD0] rounded-lg"
                              />
                              <div className="col-span-3 flex items-center gap-1">
                                <span className="text-xs text-[#9E9088]">to</span>
                                <input
                                  type="number"
                                  min={1}
                                  value={tier.maxDays}
                                  onChange={(e) =>
                                    updateOv({
                                      quantityTiers: ov.quantityTiers.map((t, i) =>
                                        i === tIdx ? { ...t, maxDays: Number(e.target.value) } : t
                                      ),
                                    })
                                  }
                                  className="w-full text-xs px-2 py-1.5 bg-white border border-[#E8DDD0] rounded-lg"
                                />
                                <span className="text-xs text-[#9E9088]">d</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateOv({
                                    quantityTiers: ov.quantityTiers.filter((_, i) => i !== tIdx),
                                  })
                                }
                                className="col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Category Allowed Materials */}
                        <div>
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B6560] mb-1.5">
                            Allowed Materials (Leave all unchecked to allow all)
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {materialTypes.map((mat) => {
                              const checked = (ov.materialTypes || []).includes(mat.name);
                              return (
                                <label key={mat.name} className="flex items-center gap-2 text-xs text-[#1C1C1A] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      const next = checked
                                        ? (ov.materialTypes || []).filter((m) => m !== mat.name)
                                        : [...(ov.materialTypes || []), mat.name];
                                      updateOv({ materialTypes: next });
                                    }}
                                    className="rounded border-[#E8DDD0] text-[#4A6741]"
                                  />
                                  <span className="truncate">{mat.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            <div className="px-6 py-4 border-t border-[#ECE6DF] bg-[#FAF7F2] flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-emerald-700">{configSavedMsg}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setConfigOpen(false)}
                  className="px-4 py-2 border border-[#E8DDD0] bg-white text-xs font-semibold rounded-lg"
                >
                  Close
                </button>
                <button
                  onClick={saveConfig}
                  disabled={configSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-bold uppercase tracking-wider rounded-lg disabled:opacity-50"
                >
                  {configSaving && <Loader2 size={14} className="animate-spin" />}
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
