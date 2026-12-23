"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Loader2, QrCode, ShieldAlert } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import LiveCameraCapture from "@/components/LiveCameraCapture";
import RegionalTrackingMap from "@/components/RegionalTrackingMap";
import { usePolling } from "@/lib/useServerClock";
import { STAGE_INFO } from "@/lib/trackingStages";

const btn = "inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border border-[#E8DDD0] bg-white hover:bg-[#FAF7F2]";

export default function BuyerVerifyOrderPage({ params }) {
  const { id } = use(params);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/user/orders/${id}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) return setError({ text: d.error, kyc: d.code === "KYC_REQUIRED", login: res.status === 401 });
      setOrder(d.order);
      setError(null);
    } catch {
      setError({ text: "Could not load the order. Check your connection." });
    }
  }, [id]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  usePolling(load, 30000);

  const doc = (type) => `/api/orders/${id}/documents?type=${type}`;
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title="Your order" name={order?.orderCode} home="/user/profile" showSignOut={false} />
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <Link href="/user/profile?tab=orders" className="text-sm font-medium text-[#4A6741] hover:underline">Back to my orders</Link>

        {!order && !error && <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>}
        {error && !order && (
          <div className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center space-y-4">
            <p className="font-medium">{error.text}</p>
            {error.kyc && <Link href="/onboarding/kyc" className="inline-block px-5 py-2.5 rounded-lg bg-[#4A6741] text-white text-sm font-semibold">Open business KYC</Link>}
            {error.login && <Link href={`/login?callbackUrl=/user/orders/${id}/verify`} className="inline-block px-5 py-2.5 rounded-lg bg-[#4A6741] text-white text-sm font-semibold">Sign in</Link>}
          </div>
        )}

        {order && (
          <>
            <section className="bg-white border border-[#E8DDD0] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h1 className="text-xl font-serif font-bold">{STAGE_INFO[order.currentStage].title}</h1>
                  <p className="text-sm text-[#6B6560]">Tracking ID {order.trackingCode}</p>
                </div>
              </div>
              <ul className="text-sm divide-y divide-[#F0E9DF]">
                {order.items.map((i, n) => <li key={n} className="py-2 flex justify-between gap-3"><span>{i.productName}</span><span className="font-semibold">{i.quantity} pcs</span></li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                {order.invoiceReady && <a href={doc("buyer_invoice")} className={btn}><FileText size={15} /> {order.taxInvoice ? "Tax invoice" : "Proforma invoice"}</a>}
                {["dispatched", "delivered"].includes(order.currentStage) && <a href={doc("packing_list")} className={btn}><FileText size={15} /> Packing list</a>}
                {order.dppActivated && <Link href={`/dpp/${order.trackingCode}`} className={btn}><QrCode size={15} /> Product passport</Link>}
              </div>
            </section>

            {order.verified ? (
              <section className="rounded-2xl p-5 bg-emerald-50 border border-emerald-200 text-emerald-900 flex gap-3">
                <CheckCircle2 className="shrink-0" size={20} /><p className="text-sm font-medium">This delivery is verified. Thank you!</p>
              </section>
            ) : order.underReview ? (
              <section className="rounded-2xl p-5 bg-rose-50 border border-rose-200 text-rose-900 flex gap-3">
                <ShieldAlert className="shrink-0" size={20} /><p className="text-sm font-medium">This delivery is under review. Please keep the cartons and packaging as they are. Our team will contact you.</p>
              </section>
            ) : (
              <section className="bg-white border border-[#E8DDD0] rounded-2xl p-5 space-y-4">
                <h2 className="font-semibold">Verify your delivery before opening</h2>
                {order.verifyBlocker ? (
                  <p className="text-sm text-[#6B6560]">{order.verifyBlocker}</p>
                ) : (
                  <>
                    <ol className="text-sm space-y-1.5 list-decimal list-inside">
                      <li>Weigh the sealed cartons and note the total weight.</li>
                      <li>Record a video showing the unbroken seal while you open the carton.</li>
                      <li>Scan the seal QR, enter the weight and submit.</li>
                    </ol>
                    <p className="text-sm text-[#6B6560]">If the seal or weight does not match, payment to the maker stops automatically and our team steps in.</p>
                    <LiveCameraCapture orderId={order._id} checkpointStage="BUYER_UNBOXING" mode="VIDEO" requireWeight requireSeal submitLabel="Verify delivery" onSuccess={() => setTimeout(load, 4000)} />
                  </>
                )}
              </section>
            )}

            <RegionalTrackingMap geoEvents={order.geoEvents} />
          </>
        )}
      </main>
    </div>
  );
}
