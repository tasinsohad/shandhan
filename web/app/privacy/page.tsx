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

const profileLink = (label: string) => (
  <Link href="/profile" className="font-semibold text-brand-ink hover:underline">{label}</Link>
);
const devLink = (label: string) => (
  <Link href="/developer" className="font-semibold text-brand-ink hover:underline">{label}</Link>
);

function PrivacyEn() {
  return (
    <>
      <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">Privacy Policy</h1>
      <p className="mt-2 text-[13px] text-muted">Last updated: 10 October 2026</p>

      <P>
        Sandhan (“we”, “us”) is an independent job-search aggregator. This policy explains what personal
        data we collect, why, where it is stored, and the choices you have. We aim to collect as little as
        possible and to be plain about it.
      </P>

      <H>What we collect</H>
      <P>
        Only what you give us. If you create an account, we store your <strong>email address</strong>. If you
        fill in a profile, we store the details you enter — your name, location, headline, experience level,
        education, skills, and job preferences — plus any jobs you choose to save. We do not ask for, and you
        should not enter, national ID numbers, financial information, or other sensitive identifiers.
      </P>
      <P>
        To decide which version of Sandhan to show (Bangladesh or Philippines), our hosting provider tells us
        the <strong>country</strong> your request comes from. We store only the resulting version (not your IP
        address or location) in a cookie and, if you have an account, on the account. In the Philippines
        version we also store how many searches you have made today, and, if you subscribe, your subscription
        dates and the <strong>payment reference number</strong> and note you send us. We never receive or
        store card or bank details.
      </P>

      <H>Why we use it</H>
      <P>
        To run the service you asked for: to sign you in, to let you save jobs, and to compute how well each
        listing matches your profile (the match score and the “what fits / gaps” breakdown). We process this
        data on the basis of your <strong>consent</strong>, which you give when you create an account and set
        up a profile, and to provide the service you request. We do not use it for advertising and we do not
        sell it.
      </P>

      <H>Where it is stored</H>
      <P>
        Account and profile data are stored with <strong>Supabase</strong>, whose servers are located in the
        United States, protected by row-level security so that each account can access only its own data.
        Aggregate, non-identifying usage statistics are collected via Vercel Analytics. By using Sandhan you
        consent to your data being processed on these services outside Bangladesh.
      </P>

      <H>Usage &amp; activity</H>
      <P>
        To operate, secure, and improve Sandhan, we log basic in-app activity — such as pages visited, searches
        run, and key actions (opening or applying to a listing, downloading a CV) — with timestamps. When you are
        signed in this is associated with your account; otherwise it is tied only to an anonymous browser id. We
        do not sell this data or use it for advertising, and it is covered by the same export/erase rights below.
      </P>

      <H>Job listings and third parties</H>
      <P>
        The job listings shown on Sandhan are aggregated from public job boards and remain the property of
        their respective owners. We link out to the original posting; we are not the source of that content
        and are not affiliated with those boards or employers.
      </P>

      <H>Your rights</H>
      <P>
        You can view and edit your profile at any time, <strong>export</strong> a copy of your data, or
        <strong> delete</strong> it — all from your {profileLink("profile page")}.
        Deleting removes your stored profile and saved jobs. Consistent with Bangladesh’s Personal Data
        Protection Act 2026, you may also contact us to access, correct, or erase your data.
      </P>

      <H>Retention</H>
      <P>
        We keep your data for as long as your account is active. When you delete your data it is removed from
        our database; some of it may also live in your own browser’s local storage, which you can clear at any
        time.
      </P>

      <H>Cookies &amp; local storage</H>
      <P>
        We use your browser’s local storage to remember your session and, for visitors without an account, to
        keep saved jobs on your device. One cookie, <code>sandhan-region</code>, remembers which version of the
        site you get. We do not use advertising or tracking cookies.
      </P>

      <H>Security</H>
      <P>
        We rely on Supabase’s authentication and row-level security and transmit data over HTTPS. No system is
        perfectly secure, but we take reasonable measures to protect your data.
      </P>

      <H>Changes &amp; contact</H>
      <P>
        We may update this policy; material changes will be reflected by the “last updated” date above. For any
        privacy question or request, contact the developer via the {devLink("developer page")}.
      </P>

      <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
        This policy is provided for transparency and is not legal advice.
      </p>
    </>
  );
}

function PrivacyBn() {
  return (
    <>
      <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">প্রাইভেসি পলিসি</h1>
      <p className="mt-2 text-[13px] text-muted">সর্বশেষ হালনাগাদ: ১০ অক্টোবর ২০২৬</p>

      <P>
        সন্ধান (“আমরা”) একটি স্বাধীন চাকরি-অনুসন্ধান অ্যাগ্রিগেটর। এই পলিসিতে ব্যাখ্যা করা হয়েছে আমরা কী
        ব্যক্তিগত তথ্য সংগ্রহ করি, কেন করি, কোথায় রাখি এবং আপনার কী কী পছন্দ আছে। আমরা যতটা সম্ভব কম তথ্য
        সংগ্রহ করার চেষ্টা করি এবং তা স্পষ্টভাবে জানাই।
      </P>

      <H>আমরা কী সংগ্রহ করি</H>
      <P>
        শুধু আপনি যা দেন তা-ই। অ্যাকাউন্ট তৈরি করলে আমরা আপনার <strong>ইমেইল ঠিকানা</strong> রাখি। প্রোফাইল
        পূরণ করলে আপনি যে তথ্য দেন তা রাখি — আপনার নাম, অবস্থান, হেডলাইন, অভিজ্ঞতার স্তর, শিক্ষা, দক্ষতা ও
        চাকরির পছন্দ — এবং আপনি যে চাকরিগুলো সেভ করেন। আমরা জাতীয় পরিচয়পত্র নম্বর, আর্থিক তথ্য বা অন্য
        সংবেদনশীল পরিচয়চিহ্ন চাই না, এবং আপনারও তা দেওয়া উচিত নয়।
      </P>
      <P>
        সন্ধানের কোন সংস্করণ (বাংলাদেশ বা ফিলিপাইন) দেখানো হবে তা ঠিক করতে আমাদের হোস্টিং প্রোভাইডার জানায় আপনার
        অনুরোধটি কোন <strong>দেশ</strong> থেকে এসেছে। আমরা শুধু সংস্করণটি (আপনার আইপি ঠিকানা বা অবস্থান নয়) একটি
        কুকিতে এবং অ্যাকাউন্ট থাকলে অ্যাকাউন্টে রাখি। ফিলিপাইন সংস্করণে আজ কতটি সার্চ করেছেন তা, এবং সাবস্ক্রাইব
        করলে সাবস্ক্রিপশনের তারিখ ও আপনার পাঠানো <strong>পেমেন্ট রেফারেন্স নম্বর</strong> রাখা হয়। আমরা কখনো
        কার্ড বা ব্যাংকের তথ্য পাই না বা রাখি না।
      </P>

      <H>কেন ব্যবহার করি</H>
      <P>
        আপনি যে সেবা চেয়েছেন তা চালাতে: আপনাকে সাইন ইন করাতে, চাকরি সেভ করতে দিতে এবং প্রতিটি তালিকা আপনার
        প্রোফাইলের সাথে কতটা মেলে তা নির্ণয় করতে (ম্যাচ স্কোর ও “কী মিলছে / বাদ আছে”)। আমরা এই তথ্য আপনার
        <strong> সম্মতির</strong> ভিত্তিতে প্রক্রিয়া করি, যা আপনি অ্যাকাউন্ট তৈরি ও প্রোফাইল সেট আপ করার সময়
        দেন, এবং আপনার চাওয়া সেবা দিতে। আমরা এটি বিজ্ঞাপনে ব্যবহার করি না এবং বিক্রিও করি না।
      </P>

      <H>কোথায় সংরক্ষিত হয়</H>
      <P>
        অ্যাকাউন্ট ও প্রোফাইল তথ্য <strong>Supabase</strong>-এ রাখা হয়, যার সার্ভার যুক্তরাষ্ট্রে অবস্থিত,
        রো-লেভেল সিকিউরিটি দিয়ে সুরক্ষিত যাতে প্রতিটি অ্যাকাউন্ট কেবল নিজের তথ্যই দেখতে পারে। সামগ্রিক,
        পরিচয়হীন ব্যবহারের পরিসংখ্যান Vercel Analytics-এর মাধ্যমে সংগ্রহ করা হয়। সন্ধান ব্যবহার করে আপনি
        বাংলাদেশের বাইরে এসব সেবায় আপনার তথ্য প্রক্রিয়াকরণে সম্মতি দিচ্ছেন।
      </P>

      <H>ব্যবহার ও কার্যকলাপ</H>
      <P>
        সন্ধান পরিচালনা, সুরক্ষা ও উন্নত করতে আমরা অ্যাপের মৌলিক কার্যকলাপ লগ করি — যেমন কোন পেজ দেখা হয়েছে,
        কী অনুসন্ধান করা হয়েছে, এবং গুরুত্বপূর্ণ পদক্ষেপ (কোনো তালিকা খোলা বা আবেদন, সিভি ডাউনলোড) — সময়সহ।
        সাইন ইন অবস্থায় এটি আপনার অ্যাকাউন্টের সাথে যুক্ত থাকে; নইলে কেবল একটি পরিচয়হীন ব্রাউজার আইডির সাথে।
        আমরা এই তথ্য বিক্রি করি না বা বিজ্ঞাপনে ব্যবহার করি না, এবং নিচের এক্সপোর্ট/মুছে ফেলার অধিকার এতেও প্রযোজ্য।
      </P>

      <H>চাকরির তালিকা ও তৃতীয় পক্ষ</H>
      <P>
        সন্ধানে দেখানো চাকরির তালিকাগুলো পাবলিক জব বোর্ড থেকে সংগৃহীত এবং সেগুলোর নিজ নিজ মালিকদের সম্পত্তি।
        আমরা মূল বিজ্ঞপ্তিতে লিংক করি; আমরা ওই কনটেন্টের উৎস নই এবং ওই বোর্ড বা নিয়োগদাতাদের সাথে সম্পর্কিত
        নই।
      </P>

      <H>আপনার অধিকার</H>
      <P>
        আপনি যেকোনো সময় আপনার প্রোফাইল দেখতে ও সম্পাদনা করতে পারেন, তথ্যের একটি কপি <strong>এক্সপোর্ট</strong>
        করতে পারেন, বা <strong>মুছে</strong> ফেলতে পারেন — সবই আপনার {profileLink("প্রোফাইল পেজ")} থেকে।
        মুছে ফেললে আপনার সংরক্ষিত প্রোফাইল ও সেভ করা চাকরি সরে যায়। বাংলাদেশের পার্সোনাল ডেটা প্রোটেকশন অ্যাক্ট
        ২০২৬ অনুসারে, আপনি আমাদের সাথে যোগাযোগ করে আপনার তথ্য দেখা, সংশোধন বা মুছে ফেলার অনুরোধও করতে পারেন।
      </P>

      <H>সংরক্ষণকাল</H>
      <P>
        আপনার অ্যাকাউন্ট সক্রিয় থাকা পর্যন্ত আমরা আপনার তথ্য রাখি। তথ্য মুছে ফেললে তা আমাদের ডেটাবেস থেকে সরে
        যায়; কিছু তথ্য আপনার নিজের ব্রাউজারের লোকাল স্টোরেজেও থাকতে পারে, যা আপনি যেকোনো সময় ক্লিয়ার করতে
        পারেন।
      </P>

      <H>কুকি ও লোকাল স্টোরেজ</H>
      <P>
        আমরা আপনার সেশন মনে রাখতে ব্রাউজারের লোকাল স্টোরেজ ব্যবহার করি এবং অ্যাকাউন্ট ছাড়া ভিজিটরদের জন্য সেভ
        করা চাকরি আপনার ডিভাইসে রাখি। <code>sandhan-region</code> নামের একটি কুকি মনে রাখে আপনি সাইটের কোন
        সংস্করণ পাবেন। আমরা কোনো বিজ্ঞাপন বা ট্র্যাকিং কুকি ব্যবহার করি না।
      </P>

      <H>নিরাপত্তা</H>
      <P>
        আমরা Supabase-এর অথেনটিকেশন ও রো-লেভেল সিকিউরিটির ওপর নির্ভর করি এবং HTTPS-এর মাধ্যমে তথ্য পাঠাই। কোনো
        সিস্টেমই পুরোপুরি নিরাপদ নয়, তবে আপনার তথ্য রক্ষায় আমরা যুক্তিসঙ্গত ব্যবস্থা নিই।
      </P>

      <H>পরিবর্তন ও যোগাযোগ</H>
      <P>
        আমরা এই পলিসি হালনাগাদ করতে পারি; গুরুত্বপূর্ণ পরিবর্তন উপরের “সর্বশেষ হালনাগাদ” তারিখে প্রতিফলিত হবে।
        প্রাইভেসি সংক্রান্ত যেকোনো প্রশ্ন বা অনুরোধের জন্য {devLink("ডেভেলপার পেজ")}-এর মাধ্যমে যোগাযোগ করুন।
      </P>

      <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
        এই পলিসি স্বচ্ছতার জন্য দেওয়া হয়েছে এবং এটি আইনি পরামর্শ নয়।
      </p>
    </>
  );
}

export default function PrivacyPage() {
  const { lang } = useT();
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {lang === "bn" ? <PrivacyBn /> : <PrivacyEn />}
      </main>
    </div>
  );
}
