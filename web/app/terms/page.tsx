"use client";
import Link from "next/link";
import { PageHeader } from "../../components/PageHeader";
import { useT } from "../../lib/i18n";
import { BD_SOURCE_NAMES, PH_SOURCE_NAMES, SOURCE_NAMES } from "../../lib/sources";

// Every site Sandhan reads, grouped the way the two versions use them. Built
// from the live source list so this page can't fall out of date.
const INTL = SOURCE_NAMES.filter((n) => !BD_SOURCE_NAMES.includes(n) && !PH_SOURCE_NAMES.includes(n));
const BD_CIRCULARS = ["BD Jobs Careers", "bdjobs", "Skill Jobs"];
const PH_CIRCULARS = ["Kalibrr", "PhilJobNet"];

function SourceLists({ bn = false }: { bn?: boolean }) {
  const row = (label: string, names: readonly string[]) => (
    <li className="mt-1.5 text-[14px] leading-7 text-ink/80"><strong className="text-ink">{label}</strong> {names.join(", ")}.</li>
  );
  return (
    <ul className="mt-2 list-disc pl-5">
      {row(bn ? "বাংলাদেশ সংস্করণ — চাকরি:" : "Bangladesh version — jobs:", BD_SOURCE_NAMES)}
      {row(bn ? "বাংলাদেশ সংস্করণ — বিজ্ঞপ্তি:" : "Bangladesh version — circulars:", BD_CIRCULARS)}
      {row(bn ? "ফিলিপাইন সংস্করণ — চাকরি:" : "Philippines version — jobs:", PH_SOURCE_NAMES)}
      {row(bn ? "ফিলিপাইন সংস্করণ — বিজ্ঞপ্তি:" : "Philippines version — circulars:", PH_CIRCULARS)}
      {row(bn ? "দুই সংস্করণেই — আন্তর্জাতিক ও রিমোট:" : "Both versions — international and remote:", INTL)}
    </ul>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 text-[16px] font-bold tracking-[-0.01em] text-ink">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[14px] leading-7 text-ink/80">{children}</p>;
}

const devLink = (label: string) => (
  <Link href="/developer" className="font-semibold text-brand-ink hover:underline">{label}</Link>
);
const privacyLink = (label: string) => (
  <Link href="/privacy" className="font-semibold text-brand-ink hover:underline">{label}</Link>
);

function TermsEn() {
  return (
    <>
      <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">Terms of Use</h1>
      <p className="mt-2 text-[13px] text-muted">Last updated: 10 October 2026</p>

      <P>
        By using Sandhan you agree to these terms. If you do not agree, please do not use the service.
      </P>

      <H>What Sandhan is</H>
      <P>
        Sandhan is an independent tool that searches public job boards and shows the results in one place. It
        is free in Bangladesh and most other countries; visitors in the Philippines get a separate version with
        a free plan and a paid subscription (see below).
        It is <strong>not</strong> a job board itself and is <strong>not</strong> affiliated with, endorsed by,
        or sponsored by any company or job board it lists. Every listing links to the original posting — always
        verify details on the employer’s own page before applying.
      </P>

      <H>Sources we search</H>
      <P>
        Sandhan reads job listings from the sites below. Greenhouse, Ashby and Lever are hiring platforms: from
        those we read the public job boards of a selected list of employers. Each listing is shown with the name
        of its source and a link back to the original posting.
      </P>
      <SourceLists />
      <P>
        Sandhan is not affiliated with, endorsed by, or sponsored by any of these sites. All listings, logos
        and trademarks belong to their owners. If you operate one of these sites and want your listings
        removed, contact us through the {devLink("developer page")} and we will remove them promptly.
      </P>

      <H>The Philippines version and subscriptions</H>
      <P>
        Which version you see is decided by the country you visit from, and is then saved on your account. In
        the Philippines version an account is required to search. The free plan allows 3 searches per day and
        shows 3 results per search; match scores, the CV builder, saved jobs, email alerts and job circulars
        need a subscription.
      </P>
      <P>
        Subscriptions are paid directly to the operator using the instructions on the plans page, and are
        switched on by us after we confirm your payment. A subscription covers a fixed period, shown on the
        plans page once active, and ends on its end date. It does not renew automatically and nothing is
        charged again unless you pay again. If you have paid and your account has not been unlocked, contact
        us through the {devLink("developer page")}.
      </P>

      <H>Accounts</H>
      <P>
        In the Bangladesh version an account is optional and free. You are responsible for the accuracy of the information you provide and
        for activity under your account. Provide only information you are comfortable sharing, and do not enter
        sensitive identifiers such as national ID or financial details.
      </P>

      <H>Acceptable use</H>
      <P>
        Use Sandhan for your own personal job search. Do not attempt to disrupt, overload, scrape, or gain
        unauthorised access to the service, and do not use it for any unlawful purpose.
      </P>

      <H>Job content &amp; intellectual property</H>
      <P>
        Job listings and related content belong to their respective owners and are shown for convenience with a
        link to the source. We do not guarantee that any listing is accurate, current, available, or genuine.
        If you own content shown here and want it removed, contact us and we will act promptly.
      </P>

      <H>No warranty</H>
      <P>
        Sandhan is provided “as is”, without warranties of any kind. We do not guarantee that the service will
        be uninterrupted, error-free, or that listings will lead to employment.
      </P>

      <H>Limitation of liability</H>
      <P>
        To the fullest extent permitted by law, Sandhan and its developer are not liable for any loss or damage
        arising from your use of the service or reliance on any listing, including decisions made or actions
        taken based on information found here.
      </P>

      <H>Changes</H>
      <P>
        We may change or discontinue the service, or update these terms, at any time. Continued use after a
        change means you accept the updated terms.
      </P>

      <H>Governing law &amp; contact</H>
      <P>
        These terms are governed by the laws of Bangladesh. For any question, reach the developer via the {devLink("developer page")}.
        See also our {privacyLink("Privacy Policy")}.
      </P>

      <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
        These terms are provided for transparency and are not legal advice.
      </p>
    </>
  );
}

function TermsBn() {
  return (
    <>
      <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">ব্যবহারের শর্ত</h1>
      <p className="mt-2 text-[13px] text-muted">সর্বশেষ হালনাগাদ: ১০ অক্টোবর ২০২৬</p>

      <P>
        সন্ধান ব্যবহার করে আপনি এই শর্তগুলোতে সম্মত হচ্ছেন। সম্মত না হলে অনুগ্রহ করে সেবাটি ব্যবহার করবেন না।
      </P>

      <H>সন্ধান কী</H>
      <P>
        সন্ধান একটি ফ্রি, স্বাধীন টুল যা পাবলিক জব বোর্ড খুঁজে ফলাফল এক জায়গায় দেখায়। এটি নিজে কোনো জব বোর্ড
        <strong> নয়</strong> এবং তালিকাভুক্ত কোনো কোম্পানি বা জব বোর্ডের সাথে সম্পর্কিত, অনুমোদিত বা
        স্পন্সরকৃত <strong>নয়</strong>। প্রতিটি তালিকা মূল বিজ্ঞপ্তিতে লিংক করে — আবেদনের আগে সবসময়
        নিয়োগদাতার নিজস্ব পেজে বিস্তারিত যাচাই করুন।
      </P>

      <H>যেসব সোর্স আমরা খুঁজি</H>
      <P>
        সন্ধান নিচের সাইটগুলো থেকে চাকরির তালিকা পড়ে। Greenhouse, Ashby ও Lever হলো নিয়োগ প্ল্যাটফর্ম — সেখান
        থেকে আমরা নির্বাচিত কিছু নিয়োগদাতার পাবলিক জব বোর্ড পড়ি। প্রতিটি তালিকার সাথে তার সোর্সের নাম এবং মূল
        পোস্টের লিংক দেখানো হয়।
      </P>
      <SourceLists bn />
      <P>
        সন্ধান এসব সাইটের কোনোটির সাথে সম্পর্কিত, অনুমোদিত বা স্পন্সরকৃত নয়। সব তালিকা, লোগো ও ট্রেডমার্ক
        সেগুলোর মালিকদের। আপনি এসব সাইটের কোনোটি পরিচালনা করলে এবং আপনার তালিকা সরাতে চাইলে {devLink("ডেভেলপার পেজ")}-এর
        মাধ্যমে যোগাযোগ করুন, আমরা দ্রুত সরিয়ে দেব।
      </P>

      <H>ফিলিপাইন সংস্করণ ও সাবস্ক্রিপশন</H>
      <P>
        আপনি কোন দেশ থেকে ভিজিট করছেন তার ভিত্তিতে সংস্করণ ঠিক হয় এবং পরে তা আপনার অ্যাকাউন্টে সংরক্ষিত থাকে।
        বাংলাদেশ সংস্করণ ফ্রি। ফিলিপাইন সংস্করণে খুঁজতে অ্যাকাউন্ট লাগে; ফ্রি প্ল্যানে দিনে ৩টি সার্চ ও প্রতি
        সার্চে ৩টি ফলাফল দেখা যায়, বাকি সুবিধার জন্য সাবস্ক্রিপশন লাগে। সাবস্ক্রিপশনের টাকা সরাসরি অপারেটরকে দিতে
        হয়, পেমেন্ট নিশ্চিত হলে আমরা তা চালু করি; এটি নির্দিষ্ট মেয়াদের জন্য এবং নিজে থেকে নবায়ন হয় না।
      </P>

      <H>অ্যাকাউন্ট</H>
      <P>
        বাংলাদেশ সংস্করণে অ্যাকাউন্ট ঐচ্ছিক ও ফ্রি। আপনি যে তথ্য দেন তার সঠিকতা এবং আপনার অ্যাকাউন্টের অধীনে কার্যকলাপের জন্য আপনি
        দায়ী। শুধু যে তথ্য ভাগ করতে আপনি স্বাচ্ছন্দ্য বোধ করেন তা-ই দিন, এবং জাতীয় পরিচয়পত্র বা আর্থিক তথ্যের
        মতো সংবেদনশীল পরিচয়চিহ্ন দেবেন না।
      </P>

      <H>গ্রহণযোগ্য ব্যবহার</H>
      <P>
        সন্ধান আপনার নিজের ব্যক্তিগত চাকরি-অনুসন্ধানের জন্য ব্যবহার করুন। সেবাটিকে ব্যাহত করা, অতিরিক্ত চাপ দেওয়া,
        স্ক্র্যাপ করা বা অননুমোদিত প্রবেশের চেষ্টা করবেন না, এবং কোনো বেআইনি উদ্দেশ্যে ব্যবহার করবেন না।
      </P>

      <H>চাকরির কনটেন্ট ও মেধাস্বত্ব</H>
      <P>
        চাকরির তালিকা ও সংশ্লিষ্ট কনটেন্ট সেগুলোর নিজ নিজ মালিকদের এবং সুবিধার জন্য উৎসের লিংকসহ দেখানো হয়। কোনো
        তালিকা সঠিক, হালনাগাদ, উপলব্ধ বা আসল — এর কোনো নিশ্চয়তা আমরা দিই না। এখানে দেখানো কোনো কনটেন্ট আপনার হলে
        এবং তা সরাতে চাইলে আমাদের সাথে যোগাযোগ করুন, আমরা দ্রুত ব্যবস্থা নেব।
      </P>

      <H>কোনো ওয়ারেন্টি নেই</H>
      <P>
        সন্ধান “যেমন আছে তেমন” ভিত্তিতে দেওয়া হয়, কোনো ধরনের ওয়ারেন্টি ছাড়াই। সেবাটি বিরতিহীন বা ত্রুটিমুক্ত
        হবে, কিংবা তালিকাগুলো চাকরিতে পৌঁছে দেবে — এর নিশ্চয়তা আমরা দিই না।
      </P>

      <H>দায়ের সীমাবদ্ধতা</H>
      <P>
        আইন যতটা অনুমোদন করে ততটা সীমা পর্যন্ত, সেবাটি ব্যবহার বা কোনো তালিকার উপর নির্ভরতা থেকে উদ্ভূত কোনো
        ক্ষতির জন্য সন্ধান ও এর ডেভেলপার দায়ী নয়, এখানে পাওয়া তথ্যের ভিত্তিতে নেওয়া সিদ্ধান্ত বা পদক্ষেপসহ।
      </P>

      <H>পরিবর্তন</H>
      <P>
        আমরা যেকোনো সময় সেবা পরিবর্তন বা বন্ধ করতে পারি, কিংবা এই শর্তগুলো হালনাগাদ করতে পারি। পরিবর্তনের পরও
        ব্যবহার চালিয়ে যাওয়ার অর্থ আপনি হালনাগাদকৃত শর্ত মেনে নিচ্ছেন।
      </P>

      <H>প্রযোজ্য আইন ও যোগাযোগ</H>
      <P>
        এই শর্তগুলো বাংলাদেশের আইন দ্বারা পরিচালিত। যেকোনো প্রশ্নের জন্য {devLink("ডেভেলপার পেজ")}-এর মাধ্যমে
        ডেভেলপারের সাথে যোগাযোগ করুন। আমাদের {privacyLink("প্রাইভেসি পলিসি")}ও দেখুন।
      </P>

      <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
        এই শর্তগুলো স্বচ্ছতার জন্য দেওয়া হয়েছে এবং এটি আইনি পরামর্শ নয়।
      </p>
    </>
  );
}

export default function TermsPage() {
  const { lang } = useT();
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {lang === "bn" ? <TermsBn /> : <TermsEn />}
      </main>
    </div>
  );
}
