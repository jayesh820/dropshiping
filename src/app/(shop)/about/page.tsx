import Link from "next/link";
import Image from "next/image";
export const metadata = { title: "About Tryrix" };

export default function About() {
  return <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 md:grid-cols-2 md:py-24">
    <Image src="/tryrix-edit.webp" width={1536} height={1024} alt="Accessories on a sunlit stone shelf" />
    <div className="space-y-5 leading-7 text-muted">
      <h1 className="font-display text-5xl text-paper">About Tryrix</h1>
      <p>Tryrix is an online shop for everyday accessories and gifts. Browse by category, compare options and save favourites to your wishlist.</p>
      <p>We work with suppliers who may ship directly to you. Items in one order can arrive in separate packages. You can check your order status from your account.</p>
      <Link className="inline-block border-b text-volt" href="/shop">Explore the collection →</Link>
    </div>
  </section>;
}
