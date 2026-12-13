// ============================================
// Shipping & Delivery Page
// ============================================

import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: `Shipping & Delivery | ${BRAND.name}`,
  description: `Learn about ${BRAND.name} shipping policy, delivery times, and tracking information.`,
};

export default function ShippingPage() {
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
        Shipping & Delivery
      </h1>
      <p className="text-faint text-sm mb-10">Last updated: July 2026</p>

      <div className="prose prose-invert prose-gray max-w-none space-y-8 text-paper text-sm md:text-base leading-relaxed">
        <p>
          At {BRAND.name}, we are committed to delivering your order to your doorstep
          with care and efficiency. Please review our shipping policy to understand how we handle your orders.
        </p>

        {/* Processing Time */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">📦 Processing Time</h2>
          <p>
            All orders are processed within <strong className="text-paper">1–3 business days</strong> (excluding
            Sundays and public holidays). You will receive a confirmation email with tracking details once your
            order has been dispatched.
          </p>
        </section>

        {/* Delivery Time */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">🚚 Shipping Methods & Delivery Time</h2>
          <p>
            <strong className="text-paper">Standard Delivery (Pan-India):</strong> Orders are delivered within{" "}
            <strong className="text-paper">7–10 business days</strong> after dispatch. Delivery timelines may vary
            slightly depending on your location and courier partner availability. For remote areas or locations
            with limited courier access, delivery may take a few additional days.
          </p>
        </section>

        {/* COD */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">💵 Cash on Delivery (COD)</h2>
          <ul className="list-disc list-inside space-y-2 text-muted">
            <li>We offer Cash on Delivery (COD) service across India.</li>
            <li>COD orders may be subject to additional verification before dispatch to ensure order authenticity.</li>
            <li>A small handling fee may apply for COD orders depending on your delivery location.</li>
          </ul>
        </section>

        {/* Shipping Charges */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">💰 Shipping Charges</h2>
          <ul className="list-disc list-inside space-y-2 text-muted">
            <li>We provide <strong className="text-volt">free standard delivery</strong> on all prepaid orders above <strong className="text-paper">₹999</strong>.</li>
            <li>For orders below this amount, a nominal shipping fee of <strong className="text-paper">₹49</strong> will be applied at checkout.</li>
            <li>COD orders may have an additional fee, which will be displayed at checkout.</li>
          </ul>
        </section>

        {/* Tracking */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">📍 Order Tracking</h2>
          <p>
            Once your order is shipped, you will receive a notification via email/SMS with your tracking number.
            You can track your shipment easily through the courier partner&apos;s tracking portal. The tracking number
            will be available in your order details once the order has been processed and shipped from our side.
          </p>
        </section>

        {/* Delivery Coverage */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">🗺️ Delivery Coverage</h2>
          <p>
            We currently deliver to all serviceable pincodes within India. If your area is not serviceable by our
            courier partners, our team will contact you to arrange an alternative solution.
          </p>
        </section>

        {/* Delays */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">⏳ Delays & Exceptions</h2>
          <p>
            While we strive to ensure timely delivery, delays may occur due to logistics issues, weather, strikes,
            or other unforeseen circumstances beyond our control. {BRAND.name} shall not be held liable for such delays,
            but our team will assist you in tracking your order and resolving any issues.
          </p>
        </section>

        {/* Wrong Address */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">📬 Wrong Address or Failed Delivery</h2>
          <p>
            Please ensure that your shipping address and contact details are accurate at the time of ordering.
            In case of wrong address, incomplete details, or repeated delivery attempts, the order may be returned
            to us. Re-shipping charges will apply in such cases.
          </p>
        </section>

        {/* Cancellation */}
        <section>
          <h2 className="text-xl font-bold text-paper mb-3">❌ Order Cancellations</h2>
          <p>
            Orders can be cancelled within <strong className="text-paper">12 hours</strong> of placing the order,
            before they are shipped. Once an order is shipped, it cannot be cancelled. Please contact our support
            team if you need to cancel an order.
          </p>
        </section>

        <div className="pt-8 border-t border-line">
          <p className="text-xs text-faint">
            For any shipping-related queries, reach out to us at{" "}
            <Link href="/contact" className="text-volt hover:text-volt">Contact Us</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
