"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { api, useToast } from "@/components/admin/ui";
import { Layers, Plus, Trash2, Edit3, Check, Loader2, Search, X } from "lucide-react";

const EMPTY_FORM = {
  _id: null,
  pretitle: "Contract Procurement",
  title: "",
  subtitle: "Collection",
  order: 0,
  active: true,
  productIds: [],
};

export default function AdminHomeLayersPage() {
  const [layers, setLayers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, say] = useToast();

  const loadData = async () => {
    try {
      const res = await fetch("/api/admin/home-layers", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setLayers(data.layers || []);
        setProducts(data.products || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/home-layers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!ignore && data) {
          setLayers(data.layers || []);
          setProducts(data.products || []);
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const openNew = () => {
    setForm({ ...EMPTY_FORM, order: layers.length });
    setProductSearch("");
    setModalOpen(true);
  };

  const openEdit = (layer) => {
    setForm({
      _id: layer._id,
      pretitle: layer.pretitle || "",
      title: layer.title || "",
      subtitle: layer.subtitle || "",
      order: layer.order ?? 0,
      active: layer.active !== false,
      productIds: (layer.productIds || []).map(String),
    });
    setProductSearch("");
    setModalOpen(true);
  };

  const toggleProduct = (id) => {
    const strId = String(id);
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(strId)
        ? prev.productIds.filter((p) => p !== strId)
        : [...prev.productIds, strId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const method = form._id ? "PUT" : "POST";
      const res = await fetch("/api/admin/home-layers", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save layer");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      say(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this Home page layer?")) return;
    try {
      await api(`/api/admin/home-layers?id=${encodeURIComponent(id)}`, "DELETE");
      say("Layer deleted");
      await loadData();
    } catch (err) {
      say(err.message, true);
    }
  };

  const toggleActive = async (layer) => {
    try {
      await api("/api/admin/home-layers", "PUT", { _id: layer._id, active: !layer.active });
      await loadData();
    } catch (err) {
      say(err.message, true);
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {toast}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-[#1C1C1A]"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Home Page Product Layers
          </h1>
          <p className="text-xs text-[#6B6560] mt-1">
            Create custom product showcase layers for the Home page and pick the exact products to display in each layer.
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-semibold uppercase tracking-wider rounded-lg cursor-pointer"
        >
          <Plus size={15} /> Add New Layer
        </button>
      </div>

      {layers.length === 0 ? (
        <div className="bg-white border border-[#ECE6DF] rounded-2xl p-10 text-center space-y-2">
          <Layers size={28} className="mx-auto text-[#C8A97A]" />
          <p className="text-sm font-semibold text-[#1C1C1A]">No custom Home layers yet</p>
          <p className="text-xs text-[#6B6560]">
            The Home page currently shows the default <strong>Wholesale Architectural Collection</strong>. Add layers here to customize or add more product sections!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {layers.map((layer) => (
            <div
              key={layer._id}
              className="bg-white border border-[#ECE6DF] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E8DDD0] text-[#8C6D3B]">
                    Order #{layer.order ?? 0}
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#9E9088]">
                    {layer.pretitle}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-[#1C1C1A]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                  {layer.title} <span className="italic text-[#C8A97A]">{layer.subtitle}</span>
                </h2>
                <p className="text-xs text-[#6B6560]">
                  {(layer.productIds || []).length} selected product{(layer.productIds || []).length === 1 ? "" : "s"}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(layer)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    layer.active
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-gray-100 text-gray-500 border-gray-200"
                  }`}
                >
                  {layer.active ? "Visible" : "Hidden"}
                </button>
                <button
                  onClick={() => openEdit(layer)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#FAF7F2] border border-[#E8DDD0] hover:border-[#4A6741] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Edit3 size={13} /> Edit &amp; Pick Products
                </button>
                <button
                  onClick={() => handleDelete(layer._id)}
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  aria-label="Delete layer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal for Creating / Editing a Layer */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#ECE6DF] bg-[#FAF7F2] flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#1C1C1A]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                {form._id ? "Edit Home Layer" : "Create Home Layer"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#9E9088] hover:text-[#1C1C1A]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B6560] mb-1">
                    Pre-title
                  </label>
                  <input
                    type="text"
                    value={form.pretitle}
                    onChange={(e) => setForm({ ...form, pretitle: e.target.value })}
                    placeholder="e.g. Contract Procurement"
                    className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B6560] mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Hospitality & Resort"
                    className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B6560] mb-1">
                    Italic Subtitle
                  </label>
                  <input
                    type="text"
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    placeholder="e.g. Collection"
                    className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="w-32">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B6560] mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    value={form.order}
                    onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                    className="w-full text-xs px-3 py-2 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1C1C1A] cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="w-4 h-4 accent-[#4A6741]"
                  />
                  Visible on Home Page
                </label>
              </div>

              {/* Product Picker */}
              <div className="space-y-3 pt-2 border-t border-[#ECE6DF]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1C1C1A]">
                    Select Products for This Layer ({form.productIds.length} selected)
                  </span>
                  <div className="relative w-full sm:w-64">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9E9088]" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Filter products..."
                      className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {filteredProducts.map((p) => {
                    const checked = form.productIds.includes(String(p._id));
                    return (
                      <div
                        key={p._id}
                        onClick={() => toggleProduct(p._id)}
                        className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? "bg-[#4A6741]/10 border-[#4A6741]"
                            : "bg-[#FAF7F2] border-[#E8DDD0] hover:border-[#C8A97A]"
                        }`}
                      >
                        <div className="w-10 h-10 rounded overflow-hidden bg-white border border-[#E8DDD0] shrink-0">
                          {p.images?.[0]?.url && (
                            <Image
                              src={p.images[0].url}
                              alt={p.name}
                              width={40}
                              height={40}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#1C1C1A] truncate">{p.name}</p>
                          <p className="text-[10px] text-[#6B6560] truncate">
                            {p.category} · ₹{p.discountPrice ?? p.price}
                          </p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded flex items-center justify-center border ${
                            checked ? "bg-[#4A6741] border-[#4A6741] text-white" : "bg-white border-[#E8DDD0]"
                          }`}
                        >
                          {checked && <Check size={12} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#ECE6DF]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E8DDD0] text-xs font-semibold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-bold uppercase tracking-wider rounded-lg disabled:opacity-50"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  Save Layer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
