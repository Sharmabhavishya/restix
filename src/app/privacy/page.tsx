import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { Contents, ProsePage } from "@/components/prose-page";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  robots: { index: true, follow: true },
};

const SECTIONS: [string, string][] = [
  ["scope", "1. About this policy"],
  ["collect", "2. Information we collect"],
  ["visible", "3. What other people can see"],
  ["use", "4. How we use information"],
  ["sharing", "5. Who we share it with"],
  ["cookies", "6. Cookies and analytics"],
  ["retention", "7. How long we keep it"],
  ["choices", "8. Your choices and rights"],
  ["security", "9. Security"],
  ["eligibility", "10. Age and eligibility"],
  ["changes", "11. Changes and contact"],
];

export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy Policy"
      intro="We collect only what we need to run the exchange. We don't sell your data, and we don't use advertising or third-party tracking."
      updated="20 December 2026"
    >
      <Contents items={SECTIONS} />

      <h2 id="scope">1. About this policy</h2>
      <p>
        ResTix (&quot;ResTix&quot;, &quot;we&quot;, &quot;us&quot;) runs an exchange where verified college students list event tickets
        they can no longer use and connect with other students who want them. This policy explains what personal information we
        handle when you use ResTix, why we handle it, who can see it, how long we keep it and the choices you have.
      </p>
      <p>
        ResTix is an independent service. It is not operated or endorsed by any university, college or event organiser unless an event
        page on ResTix says so.
      </p>

      <h2 id="collect">2. Information we collect</h2>
      <table className="stack-table">
        <thead>
          <tr>
            <th>Information</th>
            <th>Where it comes from</th>
            <th>Why we need it</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Your name and email address</td>
            <td>Your Google account, when you sign in with Google</td>
            <td>To confirm you have an approved college email and to create your account. Your name is refreshed from Google when you sign in, unless the ResTix owner has locked a corrected name on your account.</td>
          </tr>
          <tr>
            <td>WhatsApp number (optional)</td>
            <td>You, on your account page or when sending a request</td>
            <td>So the other person can contact you once a seller accepts a request</td>
          </tr>
          <tr>
            <td>Listings: event, ticket type and format, quantity, prices, meetup area and notes</td>
            <td>You, when you list a ticket</td>
            <td>To show what is available</td>
          </tr>
          <tr>
            <td>Requests and offers: your message, quantity, offers and counter-offers, and the agreed price</td>
            <td>You, when you ask about a ticket or bargain</td>
            <td>To connect buyers and sellers and record what they agree</td>
          </tr>
          <tr>
            <td>Saved listings and the events you mark &quot;I want a ticket&quot;, with how many you want and your top price if you give them</td>
            <td>You</td>
            <td>To keep your watchlist and to show sellers totals: how many people are looking and what they would pay, never who</td>
          </tr>
          <tr>
            <td>Whether you want email alerts, and a record of the alerts we sent (what kind and when, not the text)</td>
            <td>You, with the switch on your account page or beside a request</td>
            <td>
              To email you about requests, replies, offers and tickets you want. On when you join, until you turn it off; accounts made before 16
              December 2026 have it off until they turn it on. Separately, we send a welcome email when you first join and a sign-in
              confirmation email at most once every 7 days (subject to daily email limits), so you would notice a sign-in that wasn&apos;t you.
            </td>
          </tr>
          <tr>
            <td>College requests: the college&apos;s name, its email ending and, if you give it, your email address</td>
            <td>Anyone, on the sign-in or home page, without an account</td>
            <td>To add the college and to tell you when it is added</td>
          </tr>
          <tr>
            <td>Event suggestions</td>
            <td>You, when you suggest an event</td>
            <td>So an admin can review and add it</td>
          </tr>
          <tr>
            <td>Outcomes: whether a handover happened, didn&apos;t happen or was disputed</td>
            <td>You and the other person, after contact</td>
            <td>For a person&apos;s track record and for overall totals. A buyer&apos;s number of completed handovers is shown to sellers they send a request to.</td>
          </tr>
          <tr>
            <td>Reports, appeals and moderation records</td>
            <td>You, other users and our moderators</td>
            <td>To deal with problems, review decisions and keep a record of every moderation action</td>
          </tr>
          <tr>
            <td>Usage events, such as a page viewed, a listing created or a request sent</td>
            <td>Our own systems, as you use ResTix</td>
            <td>To understand how ResTix is used and to fix problems</td>
          </tr>
          <tr>
            <td>Rate-limit counters</td>
            <td>Our own systems</td>
            <td>To stop spam and abuse</td>
          </tr>
        </tbody>
      </table>
      <p>
        We do not collect government ID, Aadhaar numbers, ID card photos, payment details, contact lists or your location. ResTix does
        not process payments, so we never ask for bank details, card details or UPI PINs.
      </p>

      <h2 id="visible">3. What other people can see</h2>
      <ul>
        <li>
          <strong>Other signed-in students at your college</strong> see your name on your listings, your live listings, when you
          joined, how quickly you usually reply to requests, and how many handovers both sides confirmed as completed. If you list
          a ticket for an event that is open to other colleges, students from those colleges who can see the listing also see
          this, and your college&apos;s name. You can limit a listing to chosen colleges.
        </li>
        <li>
          <strong>A seller you send a request to</strong> sees your name, your message, the quantity you asked for and any offer you
          make.
        </li>
        <li>
          <strong>Your WhatsApp number stays private until a seller accepts a request.</strong> Only then can the two people in that
          request see the numbers they chose to share. No other student can.
        </li>
        <li>
          <strong>No other student sees your email address.</strong>
        </li>
        <li>
          <strong>The ResTix team</strong> (our platform owner and college moderators) can see account details such as names and email addresses, and what an
          account did (its listings, requests, agreed prices and reports), to run the service and keep it safe. College moderators stay
          scoped to their own college. Only the platform owner can see WhatsApp numbers on accounts, export account details for our
          records, change or remove any ticket, stop a deal, and move, reopen or delete an account. When settling a dispute or problem, the
          platform owner can also open the full conversation transcript (messages, offers, shared numbers and outcomes) on{" "}
          <code>/admin/deals</code>. Every such change, every export and every transcript review is recorded in our moderation audit log
          (transcript views are logged at most once every 10 minutes per deal), and exported details are never sold or used for advertising.
        </li>
        <li>
          Saved listings are visible only to you. &quot;I want a ticket&quot; marks are only ever shown as a count, never with names.
        </li>
        <li>
          Reports are private. The person you report is not told who reported them, although the circumstances can sometimes make it
          obvious.
        </li>
      </ul>

      <h2 id="use">4. How we use information</h2>
      <p>We use personal information only to run and protect ResTix:</p>
      <ul>
        <li>to sign you in and check that your email address is eligible;</li>
        <li>to publish listings and send requests, offers and contact details to the right person;</li>
        <li>to show sellers&apos; track records and overall totals;</li>
        <li>to review reports and appeals, and to prevent fraud, spam, harassment and impersonation;</li>
        <li>to enforce our <Link href="/terms">Terms of Service</Link>;</li>
        <li>to understand how the service is used and to fix problems;</li>
        <li>to meet our legal obligations.</li>
      </ul>
      <p>We do not sell personal information and we do not use it for advertising.</p>

      <h2 id="sharing">5. Who we share it with</h2>
      <p>We share personal information only:</p>
      <ul>
        <li>
          with the companies that run our infrastructure: Supabase (database and sign-in) and Vercel (hosting). They process data on
          our behalf, only to provide their services, and may do so outside India;
        </li>
        <li>with Google, when you choose to sign in with your Google account;</li>
        <li>
          with the email provider that delivers our emails (Google, through Gmail): your address and the time for welcome or throttled
          sign-in confirmation emails, and, while alerts are on, the event, price and first name in the alert. Emails never contain a
          phone number or the text of a message;
        </li>
        <li>
          when the law requires it, or when it is reasonably necessary to protect someone&apos;s safety or to stop fraud or abuse.
        </li>
      </ul>
      <p>
        If you move a conversation to WhatsApp or another app, that app&apos;s own privacy policy applies to what you share there.
      </p>

      <h2 id="cookies">6. Cookies and analytics</h2>
      <p>We use our own basic analytics. There are no advertising cookies and no third-party trackers.</p>
      <ul>
        <li>
          <strong>Sign-in cookies</strong> keep you signed in. They are strictly necessary, and ResTix won&apos;t work without them.
        </li>
        <li>
          <strong><code>restix_aid</code></strong> is an analytics cookie with a random id, used to count visits from people who
          aren&apos;t signed in. It lasts 180 days. It is not set at all if your browser sends Global Privacy Control or Do Not Track.
        </li>
      </ul>
      <p>
        When you are signed in, usage events are linked to your account. They hold the kind of event and a few counts, never the text
        of your searches, messages or listings.
      </p>
      <p>
        We don&apos;t store IP addresses with your account or your usage events. For visitors who are not signed in, the network
        address is used briefly as a spam-limit key and deleted within two days. Our hosting provider keeps standard request logs,
        which include IP addresses, for a short period to run and secure the service.
      </p>

      <h2 id="retention">7. How long we keep it</h2>
      <ul>
        <li>Account information, listings, requests and messages: for as long as your account exists, and after you close it, for as long as we may need them to deal with problems, reports or legal requests about it. A closed account&apos;s WhatsApp number stays locked to that closed record so it cannot be reused on another account unless the owner reopens or permanently deletes the account.</li>
        <li>Usage events: 18 months, then deleted automatically.</li>
        <li>Rate-limit counters: deleted automatically after two days.</li>
        <li>The record of alerts sent: 60 days.</li>
        <li>An email address left with a college request: deleted once the request is answered, or after 180 days.</li>
        <li>Backups: deleted information can remain in backups for up to about 30 days.</li>
        <li>
          Reports and the moderation audit log: kept after an account is closed, so that past safety decisions stay accurate.
        </li>
      </ul>

      <h2 id="choices">8. Your choices and rights</h2>
      <ul>
        <li>
          <strong>See and update your details.</strong> Your <Link href="/account">Account page</Link> shows your details and lets you
          change or remove your WhatsApp number. Your name comes from your Google account, so to change it, change it there and sign in
          again (unless the ResTix owner has set a locked display name on your account; in that case, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>).
        </li>
        <li>
          <strong>Delete your account.</strong> From your Account page, type &quot;delete my account&quot;. Your account is closed
          at once: you are signed out, your listings come down, open requests close and our emails stop. We keep its records
          (account details, listings, requests, messages, offers, outcomes and your WhatsApp number) so that problems, reports and legal
          requests about it can still be handled and the same number stays locked against reuse. To reopen or permanently erase a closed
          account, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the same email address.
        </li>
        <li>
          <strong>Browse without the analytics cookie</strong> by turning on Global Privacy Control or Do Not Track in your browser.
          This applies while you are signed out.
        </li>
      </ul>
      <p>
        These choices sit alongside your rights under India&apos;s Digital Personal Data Protection Act, 2023, and nothing in this
        policy limits them.
      </p>

      <h2 id="security">9. Security</h2>
      <p>
        Access to data is restricted at the database level, so each person can reach only what they are allowed to see. Moderator
        actions are logged, and limits are in place to stop spam and automated abuse. No system is perfectly secure, so never put
        passwords, OTPs, UPI PINs, QR codes or booking references in a listing or message. ResTix will never ask you for them.
      </p>

      <h2 id="eligibility">10. Age and eligibility</h2>
      <p>
        ResTix is for college students with an approved college email account. If you are under 18, use ResTix only with the consent of
        a parent or guardian. If you think a child&apos;s information has reached us without that consent, report it from the relevant
        listing and we will look into it.
      </p>

      <h2 id="changes">11. Changes and contact</h2>
      <p>
        We will update this policy when our services or data practices change, and change the date at the top. Where the law requires
        notice or consent for a change, we will give it.
      </p>
      <p>
        For privacy questions, account reopening, permanent deletion or other requests, email us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. To manage your details or close your account, use your{" "}
        <Link href="/account">Account page</Link>. To raise a concern about a listing or another user, use Report on the listing. To
        challenge a moderation decision, use Appeal on your Account page. See also our <Link href="/terms">Terms of Service</Link> and{" "}
        <Link href="/safety">Safety guidelines</Link>.
      </p>
    </ProsePage>
  );
}
