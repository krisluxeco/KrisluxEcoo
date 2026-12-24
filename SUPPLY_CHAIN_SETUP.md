# Supply chain tracker: setup and daily use

## Settings to add before going live

| Variable | Why |
| --- | --- |
| `COMPANY_LEGAL_NAME`, `COMPANY_ADDRESS` | Printed on every document |
| `COMPANY_GSTIN`, `COMPANY_DEFAULT_HSN` | Without these, buyer invoices are marked PROFORMA |
| `WEBHOOK_SECRET_SAFEXPRESS`, `_SHIPROCKET`, `_DELHIVERY`, `_DHL` | One per courier. Updates from a courier are refused until its secret is set |
| `RESEND_API_KEY`, `RESEND_FROM`, `ADMIN_EMAIL` | Emails to partners, buyers and admin |
| `NEXT_PUBLIC_SITE_URL`, `AUTH_URL` | Must be the live https address. Camera and GPS only work on https |
| `CRON_SECRET` | A long random value. Without it, the daily late-order emails do not run |

Courier webhook address: `https://YOUR-SITE/api/webhooks/3pl/{safexpress|shiprocket|delhivery|dhl}`, with the secret in the `x-api-key` header.

In Cloudinary, turn on "Allow delivery of PDF and ZIP files" (Settings, Security) so admins can open KYC PDFs.

## How an order moves

1. **Partner** signs up, opens `/onboarding/kyc`, uploads documents.
2. **Admin** approves in *KYC Approvals*. The partner gets a code such as KLX-MFR-001.
3. **Admin** marks the quote Approved, opens it in *Production*, checks the buyer's notes for names and logos, saves payment terms, assigns the workshop.
4. **Workshop** accepts in `/manufacturer`. The first payment becomes due and the dispatch countdown starts.
5. **Workshop** makes the goods, prints the seal label, records live QC (photo, weight, seal, GPS).
6. **Admin** approves QC, then dispatches by courier, logistics partner or driver link.
7. **Buyer** verifies delivery by live video, seal and weight. A difference above 2.5% or a wrong seal puts payments on hold.
8. **Admin** pays from the bank and records the UTR, or resolves the dispute.

## Good to know

- The app records payments. It does not move money.
- The pickup payment (25% on big orders) needs a carrier scan, a handover photo or a receipt recorded by an admin.
- KYC checks the GSTIN format, check digit and PAN match. An admin must confirm the business on the GST portal.
- Workshops never see the buyer or the buyer's price. Buyers never see the workshop or the seal code.
- Orders already in production before this release keep the old flow, without QC and payment gates.
