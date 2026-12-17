export function validAddress(a: Record<string, unknown>) {
  return (
    !!a &&
    ["fullName", "phone", "line1", "city", "state", "pincode"].every(
      (k) =>
        typeof a[k] === "string" &&
        a[k].trim() &&
        a[k].length <= (k === "line1" ? 180 : 50),
    ) &&
    (a.line2 == null ||
      (typeof a.line2 === "string" && a.line2.length <= 150)) &&
    /^[1-9]\d{5}$/.test(String(a.pincode)) &&
    /^(?:\+?91)?[6-9]\d{9}$/.test(String(a.phone).replace(/[\s-]/g, ""))
  );
}
export function safeTracking(url: unknown) {
  if (typeof url !== "string" || url.length > 2048) return null;
  const parsed = URL.parse(url);
  return parsed?.protocol === "https:" && !parsed.username && !parsed.password
    ? parsed.href
    : null;
}
