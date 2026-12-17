export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}
export async function addressesRequest(
  action?: string,
  address?: Partial<SavedAddress>,
): Promise<SavedAddress[]> {
  const r = await fetch("/api/account/addresses", {
    method: action ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: action ? JSON.stringify({ action, address }) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("Address request failed");
  return r.json();
}
export function checkoutAddress(a: SavedAddress) {
  return { ...a, line1: a.addressLine1, line2: a.addressLine2 || "" };
}
