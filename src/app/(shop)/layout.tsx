import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CookieConsent from "@/components/ui/CookieConsent";
import Link from "next/link";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <>
    <div className="bg-paper text-bg text-center text-[10px] sm:text-xs tracking-[.06em] py-2.5">
      <Link href="/shipping">Delivery across India</Link>
      <span aria-hidden className="mx-3 text-blush-deep">✦</span>
      <Link href="/account/orders">Track your order</Link>
    </div>
    <Header />
    <main className="min-h-screen">{children}</main>
    <Footer />
    <CookieConsent />
  </>;
}
