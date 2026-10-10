"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Lang = "en" | "bn";

// UI-chrome translations (English + Bengali). Job/circular content comes from the
// sources and isn't translated. Add keys here as more surfaces are localized.
const DICT: Record<string, { en: string; bn: string }> = {
  "nav.find": { en: "Find jobs", bn: "চাকরি খুঁজুন" },
  "nav.circulars": { en: "Circulars", bn: "বিজ্ঞপ্তি" },
  "nav.saved": { en: "Saved", bn: "সংরক্ষিত" },
  "nav.about": { en: "About", bn: "পরিচিতি" },
  "nav.cv": { en: "CV Builder", bn: "সিভি বিল্ডার" },
  "nav.profile": { en: "Profile", bn: "প্রোফাইল" },
  "nav.signin": { en: "Sign in", bn: "সাইন ইন" },
  "nav.signout": { en: "Sign out", bn: "সাইন আউট" },
  "nav.createAccount": { en: "Create account", bn: "অ্যাকাউন্ট খুলুন" },
  "account.signedInAs": { en: "Signed in as", bn: "সাইন ইন করেছেন" },

  "hero.eyebrow": { en: "Bengali for “the search”", bn: "সব চাকরি, এক অনুসন্ধানে" },
  "hero.title1": { en: "Every job board.", bn: "প্রতিটি জব বোর্ড।" },
  "hero.title2": { en: "One search.", bn: "এক অনুসন্ধানে।" },
  "hero.subtitle": {
    en: "Sandhan scans {count} free job boards at once — from Dhaka to fully remote — and streams fresh roles straight into your browser. No account needed to look.",
    bn: "সন্ধান একসাথে {count}টি ফ্রি জব বোর্ড খোঁজে — ঢাকা থেকে সম্পূর্ণ রিমোট পর্যন্ত — আর নতুন চাকরি সরাসরি আপনার ব্রাউজারে দেখায়। দেখতে কোনো অ্যাকাউন্ট লাগে না।"
  },
  "hero.popular": { en: "Popular", bn: "জনপ্রিয়" },

  "search.what": { en: "Job title, skill, or company", bn: "পদের নাম, দক্ষতা বা কোম্পানি" },
  "search.where": { en: "Dhaka, remote, anywhere", bn: "ঢাকা, রিমোট, যেকোনো জায়গা" },
  "search.button": { en: "Search", bn: "খুঁজুন" },
  "search.searching": { en: "Searching", bn: "খোঁজা হচ্ছে" },

  "toolbar.results": { en: "results", bn: "ফলাফল" },
  "toolbar.saved": { en: "saved", bn: "সংরক্ষিত" },
  "toolbar.sort": { en: "Sort", bn: "সাজান" },
  "toolbar.filters": { en: "Filters", bn: "ফিল্টার" },
  "sort.match": { en: "Best match", bn: "সেরা মিল" },
  "sort.relevance": { en: "Relevance", bn: "প্রাসঙ্গিকতা" },
  "sort.newest": { en: "Newest first", bn: "নতুন আগে" },

  // Filters
  "filters.title": { en: "Filters", bn: "ফিল্টার" },
  "filters.clearAll": { en: "Clear all", bn: "সব মুছুন" },
  "filters.workMode": { en: "Work mode", bn: "কাজের ধরন" },
  "filters.region": { en: "Region", bn: "অঞ্চল" },
  "filters.experience": { en: "Experience", bn: "অভিজ্ঞতা" },
  "level.Intern": { en: "Intern", bn: "ইন্টার্ন" },
  "level.Entry": { en: "Entry level", bn: "এন্ট্রি লেভেল" },
  "level.Mid": { en: "Mid level", bn: "মিড লেভেল" },
  "level.Senior": { en: "Senior", bn: "সিনিয়র" },
  "level.Lead": { en: "Lead / Manager", bn: "লিড / ম্যানেজার" },
  "filters.category": { en: "Category", bn: "ক্যাটাগরি" },
  "filters.source": { en: "Source", bn: "সোর্স" },
  "filters.showLess": { en: "Show less", bn: "কম দেখান" },
  "filters.showMore": { en: "Show {n} more", bn: "আরও {n}টি দেখান" },
  "filters.unavailable": { en: "Some sources were unavailable — showing results from the rest.", bn: "কিছু সোর্স পাওয়া যায়নি — বাকিগুলো থেকে ফলাফল দেখানো হচ্ছে।" },
  "opt.All": { en: "All", bn: "সব" },
  "mode.Remote": { en: "Remote", bn: "রিমোট" },
  "mode.Hybrid": { en: "Hybrid", bn: "হাইব্রিড" },
  "mode.Onsite": { en: "Onsite", bn: "অনসাইট" },

  // Home results chrome
  "home.noMatch": { en: "No roles match those filters", bn: "এই ফিল্টারে কোনো চাকরি নেই" },
  "home.noMatchHint": { en: "Try a broader title, clear the location, or reset the filters.", bn: "আরও সাধারণ শিরোনাম দিন, লোকেশন মুছুন, বা ফিল্টার রিসেট করুন।" },
  "home.noSaved": { en: "No saved roles yet", bn: "এখনো কোনো সংরক্ষিত চাকরি নেই" },
  "home.noSavedHint": { en: "Tap the bookmark on any role to keep it here for later.", bn: "যেকোনো চাকরিতে বুকমার্ক চাপলে সেটি এখানে জমা থাকবে।" },
  "home.clearFilters": { en: "Clear filters", bn: "ফিল্টার মুছুন" },
  "home.scanning": { en: "Scanning more sources…", bn: "আরও সোর্স খোঁজা হচ্ছে…" },
  "home.loadingMore": { en: "Loading more…", bn: "আরও লোড হচ্ছে…" },
  "home.savedRoles": { en: "Saved roles", bn: "সংরক্ষিত চাকরি" },
  "home.rolesWord": { en: "roles", bn: "চাকরি" },
  "home.profileBanner": { en: "Complete your profile to see how well each job matches you — skills, role, location & more.", bn: "প্রতিটি চাকরি আপনার সাথে কতটা মেলে দেখতে প্রোফাইল পূরণ করুন — দক্ষতা, পদ, লোকেশন ও আরও।" },
  "home.setup": { en: "Set up →", bn: "সেটআপ →" },
  "home.couldntReach": { en: "Couldn’t reach the job boards", bn: "জব বোর্ডে পৌঁছানো যায়নি" },
  "home.couldntReachHint": { en: "Check your connection and try again — the sources are public and sometimes rate-limit.", bn: "সংযোগ দেখে আবার চেষ্টা করুন — সোর্সগুলো পাবলিক এবং মাঝেমধ্যে সীমিত হয়।" },
  "home.retry": { en: "Retry search", bn: "আবার খুঁজুন" },

  // Job card chips
  "chip.match": { en: "match", bn: "মিল" },
  "chip.recommended": { en: "★ Recommended", bn: "★ সুপারিশকৃত" },
  "chip.new": { en: "New", bn: "নতুন" },

  // Job detail
  "detail.apply": { en: "Apply now", bn: "এখনই আবেদন করুন" },
  "detail.save": { en: "Save", bn: "সংরক্ষণ" },
  "detail.saved": { en: "Saved", bn: "সংরক্ষিত" },
  "detail.back": { en: "Back to results", bn: "ফলাফলে ফিরুন" },
  "detail.select": { en: "Select a role to see the details.", bn: "বিস্তারিত দেখতে একটি চাকরি বেছে নিন।" },
  "detail.howMatch": { en: "How you match", bn: "কতটা মেলে" },
  "detail.whatFits": { en: "What fits", bn: "যা মেলে" },
  "detail.gaps": { en: "Gaps", bn: "ঘাটতি" },
  "detail.noMatches": { en: "No direct matches yet.", bn: "এখনো সরাসরি মিল নেই।" },
  "detail.noGaps": { en: "Nothing missing — great fit.", bn: "কিছুই বাদ নেই — দারুণ মিল।" },
  "detail.skills": { en: "Skills & stack", bn: "দক্ষতা ও টুল" },
  "detail.about": { en: "About the role", bn: "চাকরি সম্পর্কে" },
  "detail.noDesc": { en: "No description preview available for this role. Open the posting to read the full details.", bn: "এই চাকরির বর্ণনা নেই। পূর্ণ বিবরণ পড়তে পোস্টটি খুলুন।" },
  "detail.sourceNote": { en: "From {source}. Always verify details on the employer’s page before applying.", bn: "সোর্স: {source}। আবেদনের আগে নিয়োগদাতার পেজে বিস্তারিত যাচাই করুন।" },
  "detail.newToday": { en: "New today", bn: "আজকের নতুন" },
  "detail.posted": { en: "Posted", bn: "প্রকাশিত" },
  "detail.region": { en: "Region", bn: "অঞ্চল" },
  "detail.category": { en: "Category", bn: "ক্যাটাগরি" },
  "detail.source": { en: "Source", bn: "সোর্স" },

  // Locked detail (signed-out)
  "locked.title": { en: "Create a free account to open this role", bn: "এই চাকরি খুলতে একটি ফ্রি অ্যাকাউন্ট খুলুন" },
  "locked.body": { en: "Sign up free to open full job details, company info, and the apply link — for every role on every board.", bn: "সব বোর্ডের প্রতিটি চাকরির পূর্ণ বিবরণ, কোম্পানির তথ্য ও আবেদন লিংক খুলতে ফ্রি সাইন আপ করুন।" },
  "locked.cta": { en: "Create free account", bn: "ফ্রি অ্যাকাউন্ট খুলুন" },
  "locked.freeNote": { en: "Browsing & searching are free — no account needed.", bn: "ব্রাউজ ও অনুসন্ধান ফ্রি — অ্যাকাউন্ট লাগে না।" },

  // Circulars page
  "circ.title": { en: "Job circulars — Bangladesh", bn: "চাকরির বিজ্ঞপ্তি — বাংলাদেশ" },
  "circ.intro": { en: "Government, bank, NGO, company and newspaper circulars, tracked and kept fresh. Tap any circular to open the original notice and apply.", bn: "সরকারি, ব্যাংক, এনজিও, কোম্পানি ও পত্রিকার বিজ্ঞপ্তি, নিয়মিত হালনাগাদ। মূল বিজ্ঞপ্তি খুলতে ও আবেদন করতে যেকোনোটিতে চাপুন।" },
  "circ.new": { en: "New", bn: "নতুন" },
  "circ.closesToday": { en: "Closes today", bn: "আজ শেষ" },
  "circ.closesTomorrow": { en: "Closes tomorrow", bn: "আগামীকাল শেষ" },
  "circ.closesIn": { en: "Closes in {n} days", bn: "{n} দিনে শেষ" },
  "circ.closed": { en: "Closed", bn: "শেষ" },
  "circ.loading": { en: "Loading circulars…", bn: "বিজ্ঞপ্তি লোড হচ্ছে…" },
  "circ.loadMore": { en: "Load more", bn: "আরও দেখুন" },
  "circ.none": { en: "No circulars yet", bn: "এখনো কোনো বিজ্ঞপ্তি নেই" },
  "circ.noneHint": { en: "New circulars are collected automatically — check back soon.", bn: "নতুন বিজ্ঞপ্তি স্বয়ংক্রিয়ভাবে যোগ হয় — একটু পরে দেখুন।" },
  "circ.couldntLoad": { en: "Couldn’t load circulars", bn: "বিজ্ঞপ্তি লোড করা যায়নি" },
  "circ.newSince": { en: "{n} new since your last visit", bn: "আপনার শেষ ভিজিটের পর {n}টি নতুন বিজ্ঞপ্তি" },
  "circ.disclaimer": { en: "Circulars are aggregated from public sources and link back to the original notice. Sandhan is an independent aggregator — always verify details on the official page before applying.", bn: "বিজ্ঞপ্তিগুলো পাবলিক সোর্স থেকে সংগৃহীত ও মূল বিজ্ঞপ্তিতে লিংক করা। সন্ধান একটি স্বাধীন অ্যাগ্রিগেটর — আবেদনের আগে অফিসিয়াল পেজে যাচাই করুন।" },
  "circ.unavailable": { en: "Circulars are not available right now.", bn: "এই মুহূর্তে বিজ্ঞপ্তি পাওয়া যাচ্ছে না।" },
  "circ.recent": { en: "Recent", bn: "সম্প্রতি" },
  "circ.today": { en: "Today", bn: "আজ" },
  "circ.yesterday": { en: "Yesterday", bn: "গতকাল" },
  "circ.daysAgo": { en: "{n} days ago", bn: "{n} দিন আগে" },
  "circ.wkAgo": { en: "{n} wk ago", bn: "{n} সপ্তাহ আগে" },
  "circ.moAgo": { en: "{n} mo ago", bn: "{n} মাস আগে" },
  "ctype.govt": { en: "Government", bn: "সরকারি" },
  "ctype.bank": { en: "Bank", bn: "ব্যাংক" },
  "ctype.ngo": { en: "NGO", bn: "এনজিও" },
  "ctype.company": { en: "Company", bn: "কোম্পানি" },
  "ctype.teacher": { en: "Teacher", bn: "শিক্ষক" },
  "ctype.defense": { en: "Defense", bn: "প্রতিরক্ষা" },
  "ctype.other": { en: "Other", bn: "অন্যান্য" },

  // About page
  "about.title": { en: "About Sandhan", bn: "সন্ধান পরিচিতি" },
  "about.lead": { en: "Sandhan — Bengali for “the search” — is a free tool that searches every job board at once, so you don’t have to open a dozen tabs.", bn: "সন্ধান — “অনুসন্ধান”-এর বাংলা — একটি ফ্রি টুল যা একসাথে সব জব বোর্ডে খোঁজে, যাতে আপনাকে ডজনখানেক ট্যাব খুলতে না হয়।" },
  "about.whatTitle": { en: "What it does", bn: "এটি কী করে" },
  "about.whatBody": { en: "Instead of checking each job site one by one, Sandhan runs your search across {count} free public job boards at the same time — from Bangladesh (bdjobs, Skill Jobs, job.com.bd and more) to fully remote boards worldwide — and streams the results into a single, de-duplicated list. Every role links straight to the original posting so you can apply at the source.", bn: "প্রতিটি জব সাইট আলাদা করে দেখার বদলে, সন্ধান একসাথে {count}টি ফ্রি পাবলিক জব বোর্ডে আপনার অনুসন্ধান চালায় — বাংলাদেশ (bdjobs, Skill Jobs, job.com.bd ও আরও) থেকে বিশ্বজুড়ে রিমোট বোর্ড পর্যন্ত — এবং ফলাফল একটি ডি-ডুপ্লিকেট করা তালিকায় দেখায়। প্রতিটি চাকরি সরাসরি মূল পোস্টে লিংক করা, যাতে আপনি সোর্সেই আবেদন করতে পারেন।" },
  "about.howTitle": { en: "How it works", bn: "কীভাবে কাজ করে" },
  "about.howBody": { en: "When you search, Sandhan queries all its sources live in your browser, removes duplicates of the same role cross-posted to several boards, and labels each listing as Remote, Hybrid, or Onsite so you can filter by how you want to work. There’s no crawler running in the background and nothing is pre-loaded — results are fetched only when you ask.", bn: "আপনি খুঁজলে সন্ধান আপনার ব্রাউজারে সরাসরি সব সোর্সে অনুসন্ধান করে, একই চাকরির ডুপ্লিকেট সরিয়ে দেয়, এবং প্রতিটি চাকরিকে রিমোট, হাইব্রিড বা অনসাইট হিসেবে চিহ্নিত করে যাতে আপনি পছন্দমতো ফিল্টার করতে পারেন। পেছনে কোনো ক্রলার চলে না এবং কিছুই আগে থেকে লোড করা থাকে না — আপনি চাইলেই কেবল ফলাফল আনা হয়।" },
  "about.matchTitle": { en: "Match scoring", bn: "ম্যাচ স্কোরিং" },
  "about.matchBody": { en: "Searching, viewing a job, and applying are always free and open to everyone — no account needed. Create a free account and set up a short profile — your skills, target role, experience, location, and preferences — to unlock the extras: personalized match scores with a “what fits / what’s missing” breakdown on every result, saved jobs synced across your devices, and email alerts when a new job or circular matches your profile.", bn: "অনুসন্ধান, চাকরি দেখা ও আবেদন করা সবসময় ফ্রি এবং সবার জন্য উন্মুক্ত — কোনো অ্যাকাউন্ট লাগে না। একটি ফ্রি অ্যাকাউন্ট তৈরি করে একটি ছোট প্রোফাইল সেট করুন — আপনার দক্ষতা, কাঙ্ক্ষিত পদ, অভিজ্ঞতা, লোকেশন ও পছন্দ — তাহলে পাবেন বাড়তি সুবিধা: প্রতিটি ফলাফলে ব্যক্তিগত ম্যাচ স্কোর ও “যা মেলে / যা বাদ”, সব ডিভাইসে সিঙ্ক করা সংরক্ষিত চাকরি, এবং আপনার প্রোফাইলের সাথে নতুন চাকরি বা বিজ্ঞপ্তি মিললে ইমেইল অ্যালার্ট।" },
  "about.bdTitle": { en: "Built for Bangladesh, and beyond", bn: "বাংলাদেশের জন্য, এবং তার বাইরেও" },
  "about.bdBody": { en: "Sandhan started with strong Bangladesh coverage and grew outward to global remote and company boards, so whether you’re job-hunting in Dhaka or looking for a remote role anywhere, one search covers it.", bn: "সন্ধান শক্তিশালী বাংলাদেশ কভারেজ দিয়ে শুরু করে বিশ্বজুড়ে রিমোট ও কোম্পানি বোর্ড পর্যন্ত বিস্তৃত হয়েছে, তাই আপনি ঢাকায় চাকরি খুঁজুন বা যেকোনো জায়গায় রিমোট চাকরি — এক অনুসন্ধানেই সব।" },
  "about.privacyTitle": { en: "Privacy & independence", bn: "প্রাইভেসি ও স্বাধীনতা" },
  "about.privacyBody": { en: "You can use Sandhan without an account, and it collects only what you choose to enter — you can export or delete your data anytime. Job listings are aggregated from public job boards and remain the property of their owners; Sandhan is an independent aggregator, not affiliated with or endorsed by any company or job board it lists. Always verify details on the employer’s page before applying.", bn: "অ্যাকাউন্ট ছাড়াই সন্ধান ব্যবহার করতে পারেন, এবং এটি কেবল আপনি যা দেন তা-ই সংগ্রহ করে — যেকোনো সময় আপনার তথ্য এক্সপোর্ট বা মুছে ফেলতে পারেন। চাকরির তালিকা পাবলিক জব বোর্ড থেকে সংগৃহীত এবং সেগুলোর মালিকদের সম্পত্তি; সন্ধান একটি স্বাধীন অ্যাগ্রিগেটর, তালিকাভুক্ত কোনো কোম্পানি বা জব বোর্ডের সাথে সম্পর্কিত নয়। আবেদনের আগে নিয়োগদাতার পেজে বিস্তারিত যাচাই করুন।" },
  "about.seePolicies": { en: "See our Privacy Policy and Terms of Use.", bn: "আমাদের প্রাইভেসি পলিসি ও ব্যবহারের শর্ত দেখুন।" },
  "about.startSearching": { en: "Start searching", bn: "খোঁজা শুরু করুন" },
  "about.builtBy": { en: "Built by Tasin Sohad →", bn: "তৈরি করেছেন তাসিন সোহাদ →" },
  "legal.privacy": { en: "Privacy Policy", bn: "প্রাইভেসি পলিসি" },
  "legal.terms": { en: "Terms of Use", bn: "ব্যবহারের শর্ত" },

  // Profile page
  "profile.title": { en: "Your profile", bn: "আপনার প্রোফাইল" },
  "profile.intro": { en: "Tell us about yourself and what you’re looking for. Sandhan uses this to score how well each job matches you — every result shows a match % and what fits or is missing.", bn: "নিজের সম্পর্কে ও আপনি কী খুঁজছেন তা জানান। সন্ধান এটি ব্যবহার করে প্রতিটি চাকরি আপনার সাথে কতটা মেলে তা নির্ণয় করে — প্রতিটি ফলাফলে ম্যাচ % এবং কী মিলছে বা বাদ আছে তা দেখানো হয়।" },
  "profile.introSync": { en: "Sign in to sync it across devices.", bn: "সব ডিভাইসে সিংক করতে সাইন ইন করুন।" },
  "profile.loading": { en: "Loading your profile…", bn: "আপনার প্রোফাইল লোড হচ্ছে…" },
  "profile.personal": { en: "Personal details", bn: "ব্যক্তিগত তথ্য" },
  "profile.fullName": { en: "Full name", bn: "পুরো নাম" },
  "profile.fullNamePh": { en: "Your name", bn: "আপনার নাম" },
  "profile.location": { en: "Location", bn: "অবস্থান" },
  "profile.locationPh": { en: "City, country", bn: "শহর, দেশ" },
  "profile.professional": { en: "Professional", bn: "পেশাগত" },
  "profile.professionalDesc": { en: "Your current or target role and experience.", bn: "আপনার বর্তমান বা কাঙ্ক্ষিত পদ ও অভিজ্ঞতা।" },
  "profile.headline": { en: "Headline", bn: "হেডলাইন" },
  "profile.headlineHint": { en: "current or target title", bn: "বর্তমান বা কাঙ্ক্ষিত পদবি" },
  "profile.headlinePh": { en: "e.g. Frontend Developer", bn: "যেমন ফ্রন্টএন্ড ডেভেলপার" },
  "profile.expLevel": { en: "Experience level", bn: "অভিজ্ঞতার স্তর" },
  "profile.years": { en: "Years of experience", bn: "অভিজ্ঞতার বছর" },
  "profile.yearsPh": { en: "e.g. 3", bn: "যেমন ৩" },
  "profile.roles": { en: "Roles you want", bn: "যে পদ চান" },
  "profile.enterToAdd": { en: "press Enter to add", bn: "যোগ করতে Enter চাপুন" },
  "profile.rolesPh": { en: "e.g. Software Engineer, Product Designer", bn: "যেমন সফটওয়্যার ইঞ্জিনিয়ার, প্রোডাক্ট ডিজাইনার" },
  "profile.education": { en: "Education", bn: "শিক্ষা" },
  "profile.highestEdu": { en: "Highest education", bn: "সর্বোচ্চ শিক্ষা" },
  "profile.eduPh": { en: "e.g. BSc in CSE — University of Chittagong", bn: "যেমন বিএসসি সিএসই — চট্টগ্রাম বিশ্ববিদ্যালয়" },
  "profile.skills": { en: "Skills", bn: "দক্ষতা" },
  "profile.skillsDesc": { en: "The biggest factor in matching — add the skills and tools you work with.", bn: "ম্যাচিংয়ের সবচেয়ে বড় বিষয় — আপনি যে দক্ষতা ও টুল ব্যবহার করেন তা যোগ করুন।" },
  "profile.skillsPh": { en: "e.g. React, TypeScript, Figma, SQL, SEO", bn: "যেমন React, TypeScript, Figma, SQL, SEO" },
  "profile.prefs": { en: "Preferences", bn: "পছন্দ" },
  "profile.prefsDesc": { en: "What you want in your next role.", bn: "পরবর্তী চাকরিতে আপনি যা চান।" },
  "profile.workMode": { en: "Work mode", bn: "কাজের ধরন" },
  "profile.regions": { en: "Preferred regions", bn: "পছন্দের অঞ্চল" },
  "profile.categories": { en: "Categories", bn: "ক্যাটাগরি" },
  "profile.saveErr": { en: "Couldn’t save to your account: {err}", bn: "আপনার অ্যাকাউন্টে সেভ করা যায়নি: {err}" },
  "profile.ready": { en: "Ready — this powers your match scores.", bn: "প্রস্তুত — এটি আপনার ম্যাচ স্কোর চালায়।" },
  "profile.addSkills": { en: "Add a few skills to enable match scores.", bn: "ম্যাচ স্কোর চালু করতে কয়েকটি দক্ষতা যোগ করুন।" },
  "profile.saved": { en: "Saved", bn: "সেভ হয়েছে" },
  "profile.save": { en: "Save profile", bn: "প্রোফাইল সেভ করুন" },
  "profile.dataTitle": { en: "Your data", bn: "আপনার তথ্য" },
  "profile.dataDesc": { en: "Download a copy of your data, or delete it. See our", bn: "আপনার তথ্যের একটি কপি ডাউনলোড করুন, বা মুছে ফেলুন। দেখুন আমাদের" },
  "profile.export": { en: "Export my data", bn: "আমার তথ্য এক্সপোর্ট করুন" },
  "profile.delete": { en: "Delete my data", bn: "আমার তথ্য মুছুন" },
  "profile.deleteConfirm": { en: "Delete your profile & saved jobs? This can’t be undone.", bn: "আপনার প্রোফাইল ও সেভ করা চাকরি মুছবেন? এটি ফেরানো যাবে না।" },
  "profile.confirmDelete": { en: "Confirm delete", bn: "মুছে ফেলা নিশ্চিত করুন" },
  "profile.deleting": { en: "Deleting…", bn: "মুছে ফেলা হচ্ছে…" },
  "profile.cancel": { en: "Cancel", bn: "বাতিল" },

  // Email alerts (profile)
  "alerts.title": { en: "Email alerts", bn: "ইমেইল অ্যালার্ট" },
  "alerts.desc": { en: "Get an email when a new job matches your profile. You can turn this off anytime.", bn: "আপনার প্রোফাইলের সাথে নতুন চাকরি মিললে ইমেইল পান। যেকোনো সময় বন্ধ করতে পারেন।" },
  "alerts.toggle": { en: "Email me when a job matches my profile", bn: "আমার প্রোফাইলের সাথে চাকরি মিললে ইমেইল করুন" },
  "alerts.on": { en: "On", bn: "চালু" },
  "alerts.off": { en: "Off", bn: "বন্ধ" },
  "alerts.signInNote": { en: "Sign in to receive email alerts.", bn: "ইমেইল অ্যালার্ট পেতে সাইন ইন করুন।" },
  "alerts.savedOn": { en: "Email alerts are on.", bn: "ইমেইল অ্যালার্ট চালু আছে।" },
  "alerts.savedOff": { en: "Email alerts are off.", bn: "ইমেইল অ্যালার্ট বন্ধ আছে।" },

  // Sign in / sign up modal
  "auth.createTitle": { en: "Create your account", bn: "আপনার অ্যাকাউন্ট তৈরি করুন" },
  "auth.welcome": { en: "Welcome back", bn: "আবার স্বাগতম" },
  "auth.cloudSub": { en: "Save jobs and sync them across your devices.", bn: "চাকরি সেভ করুন ও সব ডিভাইসে সিংক করুন।" },
  "auth.localSub": { en: "A free local account — your saved jobs stay in this browser.", bn: "একটি ফ্রি লোকাল অ্যাকাউন্ট — আপনার সেভ করা চাকরি এই ব্রাউজারেই থাকে।" },
  "auth.email": { en: "Email", bn: "ইমেইল" },
  "auth.password": { en: "Password", bn: "পাসওয়ার্ড" },
  "auth.pwPh": { en: "At least 6 characters", bn: "কমপক্ষে ৬ অক্ষর" },
  "auth.agreePre": { en: "I agree to the", bn: "আমি সম্মত আছি" },
  "auth.agreeMid": { en: "and", bn: "ও" },
  "auth.createBtn": { en: "Create account", bn: "অ্যাকাউন্ট তৈরি করুন" },
  "auth.signIn": { en: "Sign in", bn: "সাইন ইন" },
  "auth.haveAccount": { en: "Already have an account?", bn: "আগে থেকেই অ্যাকাউন্ট আছে?" },
  "auth.newHere": { en: "New here?", bn: "নতুন এসেছেন?" },
  "auth.createOne": { en: "Create one", bn: "তৈরি করুন" },
  "auth.close": { en: "Close", bn: "বন্ধ করুন" },
  "auth.invalidEmail": { en: "Enter a valid email.", bn: "একটি সঠিক ইমেইল দিন।" },
  "auth.pwShort": { en: "Password must be at least 6 characters.", bn: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" },
  "auth.mustAgree": { en: "Please agree to the Terms of Use and Privacy Policy to continue.", bn: "চালিয়ে যেতে ব্যবহারের শর্ত ও প্রাইভেসি পলিসিতে সম্মত হন।" },

  // Developer page
  "dev.worksWith": { en: "Works with", bn: "যা নিয়ে কাজ করেন" },
  "dev.getInTouch": { en: "Get in touch", bn: "যোগাযোগ করুন" },
  "dev.email": { en: "Email", bn: "ইমেইল" },
  "dev.website": { en: "Website", bn: "ওয়েবসাইট" },
  "dev.sandhanDesc": { en: "A free, no-account job search that queries {n} public boards in parallel — right in your browser — then dedupes and streams the results. Filter by work mode, region, category and source; save roles for later.", bn: "একটি ফ্রি, অ্যাকাউন্টহীন চাকরি-অনুসন্ধান যা আপনার ব্রাউজারেই একসাথে {n}টি পাবলিক বোর্ডে খোঁজে — এরপর ডুপ্লিকেট বাদ দিয়ে ফলাফল দেখায়। কাজের ধরন, অঞ্চল, ক্যাটাগরি ও সোর্স দিয়ে ফিল্টার করুন; পছন্দের চাকরি পরে দেখার জন্য সেভ করুন।" },
  "dev.sourcesLabel": { en: "{n} sources:", bn: "{n}টি সোর্স:" },
  "dev.open": { en: "Open Sandhan", bn: "সন্ধান খুলুন" },
  "dev.copyright": { en: "© {year} Sandhan · Developed by {name}. All rights reserved.", bn: "© {year} সন্ধান · তৈরি করেছেন {name}। সর্বস্বত্ব সংরক্ষিত।" },
  "dev.disclaimer": { en: "Sandhan aggregates job listings from public job boards; all listings and trademarks remain the property of their respective owners. This site is an independent project and is not affiliated with any company or board listed.", bn: "সন্ধান পাবলিক জব বোর্ড থেকে চাকরির তালিকা একত্র করে; সব তালিকা ও ট্রেডমার্ক সেগুলোর নিজ নিজ মালিকদের সম্পত্তি। এই সাইটটি একটি স্বাধীন প্রকল্প এবং তালিকাভুক্ত কোনো কোম্পানি বা বোর্ডের সাথে সম্পর্কিত নয়।" },

  // Install (PWA)
  "pwa.prompt": { en: "Install the Sandhan app", bn: "সন্ধান অ্যাপ ইনস্টল করুন" },
  "pwa.install": { en: "Install", bn: "ইনস্টল" },
  "pwa.dismiss": { en: "Not now", bn: "এখন নয়" }
};

type LangValue = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string };

const LangCtx = createContext<LangValue>({ lang: "en", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const s = localStorage.getItem("sandhan-lang");
      if (s === "bn" || s === "en") setLangState(s);
    } catch {}
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("sandhan-lang", l); } catch {}
    try { document.documentElement.lang = l; } catch {}
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const entry = DICT[key];
      let str = entry ? entry[lang] ?? entry.en : key;
      if (vars) str = str.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
      return str;
    },
    [lang]
  );

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useT = () => useContext(LangCtx);
