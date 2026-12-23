import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { BUYER_ROLES } from "@/lib/roles";
import { captureBlocker } from "@/lib/captureAccess";
import { fail, handleError } from "@/lib/apiError";
import { publicGeoEvents, publicHistory } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

// The buyer's verification view. The seal code and origin weight are not sent:
// showing the expected answers would defeat the check.
export async function GET(req, { params }) {
  try {
    const { user, error, status, code } = await requireApprovedSupplyChainUser(BUYER_ROLES);
    if (error) return fail(error, status, { code });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Order not found.", 404);
    const o = await Quote.findOne({ _id: id, userId: user._id }).lean();
    if (!o) return fail("Order not found.", 404);
    await Quote.ensureOrderCodes([o]);
    return NextResponse.json({
      order: {
        _id: o._id,
        orderCode: o.buyerOrderCode,
        trackingCode: o.trackingCode,
        currentStage: o.currentStage || "order_received",
        status: o.status,
        items: o.items.map(({ productName, quantity }) => ({ productName, quantity })),
        stageHistory: publicHistory(o.stageHistory),
        geoEvents: publicGeoEvents(o.geoEvents),
        carrierDetails: o.carrierDetails,
        invoiceReady: o.totalOrderValue > 0,
        taxInvoice: !!o.invoiceNumber,
        dppActivated: !!o.dppActivated,
        verified: !!o.buyerVerifiedAt,
        underReview: !!o.disputeFrozen,
        verifyBlocker: captureBlocker(o, "BUYER_UNBOXING"),
      },
    });
  } catch (error) {
    return handleError(error, "Buyer order");
  }
}
