"use client";
import Link from "next/link";
import { PageHeader } from "../../components/PageHeader";
import { useT } from "../../lib/i18n";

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
      <p className="mt-2 text-[13px] text-muted">Last updated: 7 October 2026</p>

      <P>
        By using Sandhan you agree to these terms. If you do not agree, please do not use the service.
      </P>

      <H>What Sandhan is</H>
      <P>
        Sandhan is a free, independent tool that searches public job boards and shows the results in one place.
        It is <strong>not</strong> a job board itself and is <strong>not</strong> affiliated with, endorsed by,
        or sponsored by any company or job board it lists. Every listing links to the original posting — always
        verify details on the employer’s own page before applying.
      </P>

      <H>Accounts</H>
      <P>
        An account is optional and free. You are responsible for the accuracy of the information you provide and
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
      <p className="mt-2 text-[13px] text-muted">সর্বশেষ হালনাগাদ: ৭ অক্টোবর ২০২৬</p>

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

      <H>অ্যাকাউন্ট</H>
      <P>
        অ্যাকাউন্ট ঐচ্ছিক ও ফ্রি। আপনি যে তথ্য দেন তার সঠিকতা এবং আপনার অ্যাকাউন্টের অধীনে কার্যকলাপের জন্য আপনি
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
