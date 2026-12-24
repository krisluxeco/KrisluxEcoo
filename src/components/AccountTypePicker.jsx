"use client";

const TYPES = [
  ["buyer", "Business buyer", "Hotel, shop, company or importer buying from KrisluxECO"],
  ["supplier", "Manufacturer or supplier", "I make or supply products and want to sell to KrisluxECO"],
];

/** "What describes you?" on signup, and once after a first Google sign-in. */
export default function AccountTypePicker({ value, onChange, disabled }) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-sm font-medium text-[#1C1C1A] mb-2">What describes you?</legend>
      {TYPES.map(([key, label, text]) => (
        <label key={key} className={`flex items-start gap-3 min-h-11 px-4 py-3 rounded-xl border cursor-pointer bg-white focus-within:ring-2 focus-within:ring-[#4A6741]/25 ${value === key ? "border-[#4A6741] bg-[#4A6741]/5" : "border-[#E8DDD0] hover:border-[#C8A97A]"}`}>
          <input type="radio" name="accountType" value={key} checked={value === key} onChange={() => onChange(key)} className="mt-1 accent-[#4A6741]" />
          <span>
            <span className="block text-sm font-medium text-[#1C1C1A]">{label}</span>
            <span className="block text-xs text-[#6B6560]">{text}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** Suppliers do not sign up: they apply first and get a private invite after samples pass. */
export function SupplierNote({ children }) {
  return (
    <div className="mt-4 p-4 rounded-xl border border-[#E8DDD0] bg-white text-sm text-[#1C1C1A] space-y-3">
      <p>You do not need an account to apply. Send us your workshop details and catalogue first. After your samples pass, we email you a private link to create your account and complete E-KYC.</p>
      {children}
    </div>
  );
}
