import { NextResponse } from "next/server";
import Quote from "@/models/quote.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { fail, handleError } from "@/lib/apiError";
import { shipmentView } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, error, status, code } = await requireApprovedSupplyChainUser(["3pl"]);
    if (error) return fail(error, status, { code });
    const scope = user.role === "admin" ? { logisticsOrgId: { $ne: null } } : { logisticsOrgId: user._id };
    const orders = await Quote.find({ ...scope, currentStage: { $in: ["packed", "dispatched", "delivered"] } })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    return NextResponse.json({
      company: user.companyName || `${user.firstName} ${user.lastName}`,
      code: user.maskedCode || "",
      isAdminPreview: user.role === "admin",
      shipments: orders.map((o) => shipmentView(o, { fullAddress: true })),
    });
  } catch (error) {
    return handleError(error, "Logistics list");
  }
}
