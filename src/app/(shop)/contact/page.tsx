import { getStoreSettings } from "@/app/api/settings/store/route";
import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Contact Tryrix" };

export const dynamic="force-dynamic";
export default async function Contact() {
  const settings=await getStoreSettings();
  const email=settings.supportEmail||BRAND.email;
  const phone=settings.supportPhone;
  return <section className="mx-auto max-w-3xl px-6 py-14 md:py-24">
    <h1 className="font-display text-5xl leading-tight md:text-6xl">How can we help?</h1>
    <p className="mt-5 leading-7 text-muted">For product questions, returns or help with a delivery, email our team. If you’ve already ordered, include your order number.</p>
    <a className="mt-6 inline-flex items-center rounded-sm bg-paper px-6 py-4 text-sm font-medium text-bg hover:bg-volt" href={`mailto:${email}`}>{email} ↗</a>
    {phone && <p className="mt-4"><a href={"tel:"+phone.replace(/[^+0-9]/g,"")}>{phone}</a></p>}
    <div className="mt-12 divide-y divide-line border-y border-line">
      {[["/account/orders","Track an order"],["/shipping","Delivery information"],["/returns","Returns and exchanges"]].map(([url,title]) =>
        <Link key={url} href={url} className="flex items-center justify-between py-5 hover:text-volt">{title}<span aria-hidden>→</span></Link>)}
    </div>
  </section>;
}
