import Link from "next/link";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import QRCode from "qrcode";
import { getSiteUrl } from "@/lib/mailer";
import { ShieldCheck, Leaf, CheckCircle2, Lock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DigitalProductPassportPage({ params }) {
  const { code } = await params;
  await connectDb();

  // Public page: load only what may be shown. The passport opens after delivery is verified.
  const order = await Quote.findOne({ trackingCode: code.toUpperCase(), dppActivated: true })
    .select("trackingCode items assignedManufacturer deliveredAt dppActivated")
    .populate("assignedManufacturer", "workshopDetails.artisanCluster maskedCode")
    .lean();

  if (!order) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-2xl font-bold text-[#1C1C1A]">Digital Product Passport Not Found</h1>
          <p className="text-xs text-[#6B6560]">
            There is no active passport for <span className="font-mono font-bold">{code}</span>. Passports open once the delivery has been verified.
          </p>
          <Link href="/" className="inline-block text-xs text-[#4A6741] underline">
            Return to KrisluxECO
          </Link>
        </div>
      </div>
    );
  }

  const qcProofs = await QcMediaVault.find({ orderId: order._id })
    .select("checkpointStage sha256Checksum serverTimestamp")
    .sort({ serverTimestamp: 1 })
    .lean();

  const qr = await QRCode.toDataURL(`${getSiteUrl()}/dpp/${order.trackingCode}`, { width: 480, margin: 2 });

  return (
    <div className="min-h-screen bg-[#FAF7F2] pt-32 pb-14 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-[#0D140F] text-[#FAF8F5] rounded-2xl p-8 border border-[#C29B5D]/30 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C29B5D] font-bold">
              KrisluxECO Digital Product Passport (DPP)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1 rounded-full bg-white/10 text-emerald-300">
              {order.dppActivated ? <CheckCircle2 size={13} /> : <Lock size={13} />}
              {order.dppActivated ? "Verified & Active" : "In Production Pipeline"}
            </span>
          </div>

          <h1 className="text-3xl font-light" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            Consignment <span className="italic text-[#C29B5D]">{order.trackingCode}</span>
          </h1>
          <p className="text-xs text-[#FAF8F5]/70 mt-2">
            Handmade natural-fibre products, checked before dispatch and verified by the buyer on delivery.
          </p>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs shadow-sm">
          {order.assignedManufacturer?.workshopDetails?.artisanCluster && (
            <div>
              <span className="text-[#6B6560] uppercase font-bold block">Made in</span>
              <span className="font-semibold text-[#1C1C1A] mt-1 block">{order.assignedManufacturer.workshopDetails.artisanCluster}</span>
            </div>
          )}
          {order.assignedManufacturer?.maskedCode && (
            <div>
              <span className="text-[#6B6560] uppercase font-bold block">Maker code</span>
              <span className="font-mono font-bold text-[#4A6741] mt-1 block">{order.assignedManufacturer.maskedCode}</span>
            </div>
          )}
          <div>
            <span className="text-[#6B6560] uppercase font-bold block">Scan to share</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code for this passport" className="w-28 h-28 mt-1" />
          </div>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Leaf className="text-[#4A6741]" size={18} />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1A]">
              Products and materials
            </h2>
          </div>
          <ul className="divide-y divide-[#F0E9DF] text-xs">
            {(order.items || []).map((item, idx) => (
              <li key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#1C1C1A]">{item.productName}</span>
                  {(item.category || item.material || item.dimensions) && (
                    <span className="block text-[11px] text-[#6B6560]">
                      {[item.category, item.material, item.dimensions].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </div>
                <span className="font-mono font-bold">{item.quantity} pcs</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-[#E8DDD0] rounded-2xl p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-[#C29B5D]" size={18} />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1A]">
              Quality check records
            </h2>
          </div>
          {qcProofs.length === 0 ? (
            <p className="text-xs text-[#9E9088]">QC checkpoints will appear here as live proofs are vaulted.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {qcProofs.map((p, idx) => (
                <li key={idx} className="p-3 bg-[#FAF7F2] border border-[#E8DDD0] rounded-lg">
                  <div className="flex justify-between font-semibold text-[#1C1C1A]">
                    <span>{p.checkpointStage.replace(/_/g, " ")}</span>
                    <span className="font-mono text-[11px] text-[#6B6560]">
                      {new Date(p.serverTimestamp).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#4A6741] mt-1 break-all">
                    SHA-256: {p.sha256Checksum}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
