// ============================================
// Returns & Exchange Page
// ============================================

import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: `Returns & Exchange | ${BRAND.name}`,
  description: `${BRAND.name} returns and exchange policy. Learn how to return or exchange your order.`,
};

export default function ReturnsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 md:py-16">
      {/* Back button */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-faint hover:text-volt transition-colors mb-8"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to Home
      </Link>

      <h1 className="text-3xl md:text-5xl font-bold text-paper mb-2">
        Returns & Exchange
      </h1>
      <p className="text-faint text-sm mb-10">Last updated: July 2026</p>

      <div className="prose prose-invert prose-gray max-w-none space-y-8 text-paper text-sm md:text-base leading-relaxed">
        <p>
          At {BRAND.name}, customer satisfaction is our top priority. If you are not completely satisfied with your
          purchase, we&apos;re here to help. Please read our return and exchange policy carefully.
        </p>

        {/* Eligibility */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">✅ Return & Exchange Eligibility</h2>
          <ul className="list-disc list-inside space-y-2 text-muted">
            <li>Items must be returned within <strong className="text-paper">7 days</strong> of delivery.</li>
            <li>Pieces must be unworn and in original condition with all tags intact.</li>
            <li>Items must be in their original packaging.</li>
            <li>Sale items or items purchased with a coupon code are eligible for exchange only (not refund).</li>
          </ul>
        </section>

        {/* Non-returnable */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">🚫 Non-Returnable Items</h2>
          <ul className="list-disc list-inside space-y-2 text-muted">
            <li>Items that have been worn, washed, or altered.</li>
            <li>Items without original tags or packaging.</li>
            <li>Items returned after the 7-day return window.</li>
          </ul>
        </section>

        {/* How to Return */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">📦 How to Initiate a Return</h2>
          <ol className="list-decimal list-inside space-y-2 text-muted">
            <li>Contact us via our <Link href="/contact" className="text-volt hover:text-volt">Contact Page</Link> or email within 7 days of delivery.</li>
            <li>Provide your order number and reason for return/exchange.</li>
            <li>Our team will review your request and provide return instructions within 24–48 hours.</li>
            <li>Pack the item securely and ship it back using the provided instructions.</li>
          </ol>
        </section>

        {/* Exchange */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">🔄 Exchanges</h2>
          <p>
            We offer exchanges for a different size or color of the same product, subject to availability.
            If the requested item is out of stock, we will issue a store credit or refund as applicable.
            Exchange requests are processed within <strong className="text-paper">3–5 business days</strong> after
            we receive the returned item.
          </p>
        </section>

        {/* Refunds */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">💰 Refunds</h2>
          <ul className="list-disc list-inside space-y-2 text-muted">
            <li>Refunds are processed within <strong className="text-paper">5–7 business days</strong> after we receive and inspect the returned item.</li>
            <li>Refunds will be credited to the original payment method (UPI, card, etc.).</li>
            <li>For COD orders, refunds will be processed via bank transfer. You will be asked to provide your bank details.</li>
            <li>Shipping charges are non-refundable.</li>
          </ul>
        </section>

        {/* Damaged / Defective */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">⚠️ Damaged or Defective Products</h2>
          <p>
            If you receive a damaged, defective, or incorrect product, please contact us within{" "}
            <strong className="text-paper">48 hours</strong> of delivery with photos of the issue. We will arrange
            a free replacement or full refund at no additional cost to you.
          </p>
        </section>

        {/* Contact */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">📞 Need Help?</h2>
          <p>
            For any return or exchange queries, reach out to our team through our{" "}
            <Link href="/contact" className="text-volt hover:text-volt">Contact Page</Link>.
            We aim to respond within 24 hours.
          </p>
        </section>

        <div className="pt-8 border-t border-line">
          <p className="text-xs text-faint">
            {BRAND.name} reserves the right to modify this policy at any time without prior notice.
          </p>
        </div>
      </div>
    </div>
  );
}
