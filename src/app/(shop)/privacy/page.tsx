// ============================================
// Privacy Policy
// ============================================

import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Privacy Policy — ${BRAND.name}`,
  description: `Learn how ${BRAND.name} collects, uses, and protects your personal information.`,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 md:py-16">
      <h1 className="text-3xl md:text-4xl font-bold text-paper mb-2">
        Privacy Policy
      </h1>
      <p className="text-sm text-faint mb-10">
        Last updated: {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="prose prose-invert prose-sm max-w-none space-y-8">
        <Section title="1. Information We Collect">
          <p>
            At {BRAND.name}, we collect information you provide directly to us when
            you create an account, make a purchase, subscribe to our newsletter,
            or contact us. This includes:
          </p>
          <ul>
            <li>Name and email address</li>
            <li>Shipping and billing address</li>
            <li>Phone number</li>
            <li>Payment information (processed securely via Razorpay — we never store card details)</li>
            <li>Order history and preferences</li>
          </ul>
          <p>
            We also automatically collect certain information when you visit our
            website, including your IP address, browser type, device
            information, and browsing behavior through cookies and similar
            technologies.
          </p>
        </Section>

        <Section title="2. How We Use Your Information">
          <p>We use the information we collect to:</p>
          <ul>
            <li>Process and fulfill your orders</li>
            <li>Send order confirmation and shipping updates via email</li>
            <li>Create and manage your account</li>
            <li>Send promotional communications (with your consent)</li>
            <li>Improve our website and services</li>
            <li>Detect and prevent fraud</li>
            <li>Comply with legal obligations</li>
          </ul>
        </Section>

        <Section title="3. Information Sharing">
          <p>
            We do not sell your personal information. We share your information
            only with:
          </p>
          <ul>
            <li>
              <strong>Payment processors</strong> (Razorpay) for secure payment
              handling
            </li>
            <li>
              <strong>Shipping partners</strong> for order delivery
            </li>
            <li>
              <strong>Email service providers</strong> (Resend) for
              transactional emails
            </li>
            <li>
              <strong>Analytics tools</strong> to understand site usage (anonymized data)
            </li>
          </ul>
          <p>
            All third-party service providers are required to protect your
            information and use it only for the purposes we specify.
          </p>
        </Section>

        <Section title="4. Cookies">
          <p>
            We use essential cookies for authentication and site functionality.
            Optional analytics cookies help us understand how visitors use our
            site. You can control cookie preferences via the cookie consent
            banner or your browser settings.
          </p>
          <p>Types of cookies we use:</p>
          <ul>
            <li><strong>Essential:</strong> Authentication, cart, session management</li>
            <li><strong>Analytics:</strong> Anonymous usage data to improve our site</li>
            <li><strong>Preferences:</strong> Your language, currency, and display settings</li>
          </ul>
        </Section>

        <Section title="5. Data Security">
          <p>
            We implement industry-standard security measures to protect your
            data, including encryption in transit (HTTPS/TLS), secure
            authentication via Supabase Auth, and parameterized database queries
            to prevent injection attacks. Payment data is processed by
            Razorpay (PCI DSS compliant) and never stored on our servers.
          </p>
        </Section>

        <Section title="6. Your Rights">
          <p>You have the right to:</p>
          <ul>
            <li>Access your personal data</li>
            <li>Correct inaccurate information</li>
            <li>Delete your account and associated data</li>
            <li>Opt out of promotional emails</li>
            <li>Withdraw cookie consent</li>
          </ul>
          <p>
            To exercise any of these rights, contact us at{" "}
            <a
              href="mailto:privacy@tryrix.in"
              className="text-volt hover:text-volt"
            >
              privacy@tryrix.in
            </a>
            .
          </p>
        </Section>

        <Section title="7. Data Retention">
          <p>
            We retain your personal information for as long as your account is
            active or as needed to provide services. Order records are retained
            for 7 years for tax and legal compliance. You can request account
            deletion at any time.
          </p>
        </Section>

        <Section title="8. Children&apos;s Privacy">
          <p>
            Our services are not directed to individuals under 13. We do not
            knowingly collect information from children under 13. If you believe
            we have collected such information, please contact us immediately.
          </p>
        </Section>

        <Section title="9. Changes to This Policy">
          <p>
            We may update this privacy policy from time to time. We will notify
            you of any material changes by posting the new policy on this page
            and updating the &quot;Last updated&quot; date.
          </p>
        </Section>

        <Section title="10. Contact Us">
          <p>
            For questions about this privacy policy or our data practices,
            contact us at:
          </p>
          <ul>
            <li>
              Email:{" "}
              <a
                href="mailto:privacy@tryrix.in"
                className="text-volt hover:text-volt"
              >
                privacy@tryrix.in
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
