"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ShieldCheck, FileText, QrCode, Loader2 } from "lucide-react";
import MasterClockBadge from "@/components/MasterClockBadge";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import RegionalTrackingMap from "@/components/RegionalTrackingMap";
import SlaCountdown from "@/components/SlaCountdown";

export default function BuyerVerifyOrderPage({ params }) {
  const { id } = use(params);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOrder = async () => {
    try {
      const res = await fetch("/api/user/my-quotes", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.quotes)) {
        const found = data.quotes.find((q) => q._id === id || q.trackingCode === id);
        setOrder(found || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <Loader2 className="w-7 h-7 animate-spin text-[#4A6741]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-6 text-center">
        <div>
          <h1 className="text-xl font-bold text-[#1C1C1A]">Order Not Found</h1>
          <Link href="/user/profile" className="text-xs text-[#4A6741] underline mt-2 inline-block">
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-12 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C29B5D] font-bold">
              End Buyer Verification Portal
            </p>
            <h1 className="text-2xl font-bold text-[#1C1C1A]" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
              Order {order.buyerOrderCode || order.trackingCode}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SlaCountdown
              deadline={order.slaDispatchDeadline || order.targetCompletionDate}
              completed={order.currentStage === "delivered"}
            />
            <MasterClockBadge />
          </div>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[#9E9088] uppercase font-bold block">Tracking ID</span>
              <span className="font-mono font-bold text-[#4A6741]">{order.trackingCode}</span>
            </div>
            <div>
              <span className="text-[#9E9088] uppercase font-bold block">Expected Seal</span>
              <span className="font-mono font-bold text-[#1C1C1A]">{order.sealCode || "—"}</span>
            </div>
            <div>
              <span className="text-[#9E9088] uppercase font-bold block">Declared Weight</span>
              <span className="font-mono font-bold text-[#1C1C1A]">
                {order.declaredWeightKg ? `${order.declaredWeightKg} kg` : "—"}
              </span>
            </div>
            <div>
              <span className="text-[#9E9088] uppercase font-bold block">Origin</span>
              <span className="font-semibold text-[#1C1C1A]">KrisluxECO Bihar</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#F0E9DF]">
            <a
              href={`/api/orders/${order._id}/documents?type=buyer_invoice`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1C1C1A] text-white text-xs font-semibold rounded-lg hover:bg-black"
            >
              <FileText size={14} className="text-[#C29B5D]" /> Download Commercial / GST Invoice
            </a>
            {order.dppActivated && (
              <Link
                href={`/dpp/${order.trackingCode}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4A6741] text-white text-xs font-semibold rounded-lg hover:bg-[#3d5636]"
              >
                <QrCode size={14} /> View Digital Product Passport (DPP)
              </Link>
            )}
          </div>
        </div>

        <RegionalTrackingMap geoEvents={order.geoEvents} />

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-[#4A6741]" size={18} />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1A]">
              Destination Seal QR &amp; Live Unboxing Verification
            </h2>
          </div>
          <p className="text-xs text-[#6B6560]">
            Capture a live unboxing photo or video before opening the carton, enter the carton scale weight, and scan/enter the Seal QR code. Weight variance above 2.5% or a Seal mismatch triggers an automatic Escrow Freeze &amp; Red Alert.
          </p>

          <LiveCameraCapture
            orderId={order._id}
            checkpointStage="BUYER_UNBOXING"
            requireWeight
            requireSeal
            allowVideo
            onSuccess={() => loadOrder()}
          />
        </div>
      </div>
    </div>
  );
}
