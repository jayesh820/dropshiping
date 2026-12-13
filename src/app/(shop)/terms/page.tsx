// ============================================
// Terms & Conditions
// ============================================

import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${BRAND.name}`,
  description: `Terms of service for using the ${BRAND.name} website and purchasing our products.`,
};

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 md:py-16">
      <h1 className="text-3xl md:text-4xl font-bold text-paper mb-2">
        Terms & Conditions
      </h1>
      <p className="text-sm text-faint mb-10">
        Last updated: {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="prose prose-invert prose-sm max-w-none space-y-8">
        <Section title="1. Acceptance of Terms">
          <p>
            By accessing and using the {BRAND.name} website (tryrix.in), you agree to
            be bound by these Terms & Conditions. If you do not agree, please
            do not use our services.
          </p>
        </Section>

        <Section title="2. Eligibility">
          <p>
            You must be at least 13 years old to create an account on {BRAND.name}.
            If you are under 18, you must have parental or guardian consent to
            make purchases.
          </p>
        </Section>

        <Section title="3. Account Responsibility">
          <p>
            You are responsible for maintaining the confidentiality of your
            account credentials. You agree to notify us immediately of any
            unauthorized use of your account. {BRAND.name} is not liable for any loss
            resulting from unauthorized account access.
          </p>
        </Section>

        <Section title="4. Products & Pricing">
          <ul>
            <li>All prices are listed in Indian Rupees (₹) and include applicable taxes unless stated otherwise.</li>
            <li>Product images are for illustration. Actual colors may vary slightly due to screen differences.</li>
            <li>We reserve the right to update prices without prior notice. The price at the time of order placement is final.</li>
            <li>Product availability is subject to stock. We may cancel orders if a product becomes unavailable.</li>
          </ul>
        </Section>

        <Section title="5. Orders & Payment">
          <ul>
            <li>Placing an order constitutes an offer to purchase. We reserve the right to accept or decline orders.</li>
            <li>Payment is processed securely via Razorpay. We do not store credit/debit card details.</li>
            <li>Orders are confirmed only after successful payment and order confirmation email.</li>
            <li>Guest checkout is available. Creating an account is not required for purchases.</li>
          </ul>
        </Section>

        <Section title="6. Shipping & Delivery">
          <ul>
            <li>We currently ship within India only.</li>
            <li>Shipping is free on orders above ₹999.</li>
            <li>Estimated delivery times are 5-7 business days for standard shipping.</li>
            <li>Delivery times may vary based on location and shipping partner availability.</li>
            <li>Risk of loss passes to you upon delivery to the shipping carrier.</li>
          </ul>
        </Section>

        <Section title="7. Returns & Exchanges">
          <ul>
            <li>We accept returns within 7 days of delivery for unworn items with original tags attached.</li>
            <li>Print-on-demand products are non-returnable unless defective.</li>
            <li>To initiate a return, contact us at returns@tryrix.in with your order number.</li>
            <li>Refunds will be processed within 7-10 business days after we receive the returned item.</li>
            <li>Shipping costs for returns are borne by the customer unless the item is defective.</li>
          </ul>
        </Section>

        <Section title="8. Coupon & Discount Codes">
          <ul>
            <li>Discount codes are subject to terms specified at the time of issue.</li>
            <li>Codes cannot be combined unless explicitly stated.</li>
            <li>{BRAND.name} reserves the right to void codes that are distributed or used in violation of their terms.</li>
            <li>Some codes may be assigned to specific customers and are non-transferable.</li>
          </ul>
        </Section>

        <Section title="9. Intellectual Property">
          <p>
            All content on the {BRAND.name} website — including logos, designs, text,
            graphics, and product images — is the property of {BRAND.name} and
            protected by Indian intellectual property laws. You may not
            reproduce, distribute, or create derivative works without our
            written permission.
          </p>
        </Section>

        <Section title="10. User Conduct">
          <p>You agree not to:</p>
          <ul>
            <li>Use the website for any unlawful purpose</li>
            <li>Attempt to gain unauthorized access to our systems</li>
            <li>Submit false or misleading information</li>
            <li>Interfere with the proper functioning of the website</li>
            <li>Post fraudulent reviews or manipulate ratings</li>
          </ul>
        </Section>

        <Section title="11. Limitation of Liability">
          <p>
            {BRAND.name} shall not be liable for any indirect, incidental, special,
            or consequential damages arising out of your use of our website or
            purchase of our products. Our total liability shall not exceed the
            amount you paid for the specific product giving rise to the claim.
          </p>
        </Section>

        <Section title="12. Governing Law">
          <p>
            These Terms shall be governed by and construed in accordance with
            the laws of India. Any disputes arising from these Terms shall be
            subject to the exclusive jurisdiction of the courts in Rajasthan,
            India.
          </p>
        </Section>

        <Section title="13. Changes to Terms">
          <p>
            We reserve the right to modify these Terms at any time. Changes
            will be posted on this page with an updated date. Continued use of
            the website after changes constitutes acceptance of the new Terms.
          </p>
        </Section>

        <Section title="14. Contact">
          <p>
            For questions about these Terms, contact us at:
          </p>
          <ul>
            <li>
              Email:{" "}
              <a
                href="mailto:legal@tryrix.in"
                className="text-volt hover:text-volt"
              >
                legal@tryrix.in
              </a>
            </li>
            <li>Website: tryrix.in</li>
          </ul>
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="text-lg font-bold text-paper mb-3">{title}</h2>
      <div className="text-muted leading-relaxed space-y-3">
        {children}
      </div>
    </div>
  );
}
