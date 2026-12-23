"use client";

import { use, useEffect, useState } from "react";
import { Loader2, Truck } from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import ShipmentCard from "@/components/ShipmentCard";

export default function DriverPage({ params }) {
  const { token } = use(params);
  const [data, setData] = useState(null);
  const [closed, setClosed] = useState("");

  useEffect(() => {
    fetch(`/api/driver/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => setClosed(e.message || "Could not open this link. Check your internet and try again."));
  }, [token]);

  const captureUrl = `/api/driver/${token}/capture`;
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1C1A]">
      <PortalHeader title="Driver" name={data && [data.driver.name, data.driver.vehicleNumber].filter(Boolean).join(" · ")} showSignOut={false} home={`/driver/${token}`} />
      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {closed ? (
          <div role="status" className="bg-white border border-[#E8DDD0] rounded-2xl p-8 text-center space-y-3">
            <Truck size={30} className="mx-auto text-[#C29B5D]" />
            <p className="font-semibold">{closed}</p>
          </div>
        ) : !data ? (
          <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-[#4A6741]" /></div>
        ) : (
          <>
            <ShipmentCard
              shipment={data.shipment}
              updateUrl={`/api/driver/${token}`}
              captureProps={{ sessionUrl: captureUrl, uploadUrl: captureUrl }}
              canDeliver={data.shipment.shipmentCode.startsWith("KLX-")}
              onUpdated={(d) => (d.closed ? setClosed("Delivery recorded. Thank you! This link is now closed.") : setData((p) => ({ ...p, shipment: d.shipment })))}
            />
            <p className="text-xs text-center text-[#6B6560]">Link valid until {new Date(data.driver.expiresAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
          </>
        )}
      </main>
    </div>
  );
}
