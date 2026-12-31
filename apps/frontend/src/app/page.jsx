"use client";

import { useContext } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart2,
  Timer,
  ShieldCheck,
  Sigma,
  Award,
  RefreshCw,
  ArrowRight,
  UserPlus,
  ClipboardCheck,
  Clock,
  LineChart,
  CheckCircle2,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomeLeaderboard from "@/components/HomeLeaderboard";
import { AuthContext } from "@/context/AuthContext";

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useContext(AuthContext);

  return (
    <main className="flex flex-col min-h-screen bg-gray-50 text-gray-900">
      <Navbar />

      {/* HERO */}
      <section className="relative flex flex-col items-center justify-center text-center px-6 pt-20 pb-24 bg-linear-to-b from-[#ECFAE5] via-white to-gray-50 overflow-hidden border-b border-green-100">
        {/* Subtle decorative shapes */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#75B06F]/10 blur-3xl" />
          <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-200/25 blur-3xl" />
        </div>

        <div className="max-w-3xl relative z-10">
          <div className="mb-5 inline-flex items-center gap-2 bg-white border border-green-200 text-green-800 text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#75B06F]" />
            EES IIEST Shibpur • Weekly Aptitude Test Series
          </div>

          <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tight text-gray-900">
            Ace Placement Aptitude With{" "}
            <span className="text-[#5a9454]">AptiCrack</span>
          </h1>

          <p className="mt-5 text-base md:text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Compete in timed weekly mock exams built for campus placements, internships, and
            competitive tests—with real-time saving, fair server-side timers, and detailed answer reviews.
          </p>

          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            {!isLoading && isAuthenticated ? (
              <>
                <button
                  onClick={() => router.push("/dashboard")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#75B06F] text-white text-sm font-semibold hover:bg-[#5e9658] shadow-sm transition cursor-pointer"
                >
                  Go to Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => router.push("/results")}
                  className="px-6 py-3 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer"
                >
                  View My Results
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => router.push("/signup")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#75B06F] text-white text-sm font-semibold hover:bg-[#5e9658] shadow-sm transition cursor-pointer"
                >
                  Get Started Free
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => router.push("/login")}
                  className="px-6 py-3 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer"
                >
                  Sign In
                </button>
              </>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-gray-500 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#75B06F]" /> Single, Multiple &amp; Numerical Questions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#75B06F]" /> Refresh-Safe Auto-Saving
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#75B06F]" /> Fair Backend Timer
            </span>
          </div>
        </div>
      </section>

      {/* HALL OF EXCELLENCE LEADERBOARD */}
      <HomeLeaderboard />

      {/* FEATURES */}
      <section className="bg-white border-y border-gray-200 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900">
              Built for Fair, Realistic Exam Practice
            </h2>
            <p className="mt-2 text-sm md:text-base text-gray-600">
              Everything you need to simulate real online assessments without distractions.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Feature
              icon={Timer}
              title="Server-Controlled Timer"
              text="Strict backend timing with drift-free countdown and automatic submission when time ends."
            />
            <Feature
              icon={RefreshCw}
              title="Refresh & Offline Safe"
              text="Saved answers persist incrementally and queued answers sync automatically when reconnected."
            />
            <Feature
              icon={Sigma}
              title="Math & Diagram Ready"
              text="Clean textbook math rendering and zoomable high-resolution charts for data interpretation sets."
            />
            <Feature
              icon={BarChart2}
              title="Detailed Answer Review"
              text="After the exam window closes, inspect scores, accuracy, correct solutions, and download reports."
            />
            <Feature
              icon={ShieldCheck}
              title="Secure Exam Integrity"
              text="HttpOnly JWT sessions and locked result visibility keep every test fair for all students."
            />
            <Feature
              icon={Award}
              title="Hall of Excellence"
              text="Top performers from each session are featured on the public leaderboard."
            />
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-6xl mx-auto px-6 py-16 w-full">
        <div className="text-center max-w-xl mx-auto mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">How It Works</h2>
          <p className="mt-2 text-sm md:text-base text-gray-600">
            Four simple steps from sign-up to detailed performance review.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Step
            number="01"
            title="Create Account"
            text="Sign up, verify your email, and complete your academic profile."
            icon={UserPlus}
          />
          <Step
            number="02"
            title="Join a Live Exam"
            text="View scheduled weekly tests on your dashboard and review instructions."
            icon={ClipboardCheck}
          />
          <Step
            number="03"
            title="Take the Test"
            text="Answer MCQ, MSQ, and numerical questions under timed conditions."
            icon={Clock}
          />
          <Step
            number="04"
            title="Review Results"
            text="Once the window closes, analyze your score and every question."
            icon={LineChart}
          />
        </div>
      </section>

      <Footer />
    </main>
  );
}

function Feature({ icon: Icon, title, text }) {
  return (
    <div className="p-6 bg-gray-50 rounded-xl border border-gray-200 hover:border-green-300 hover:bg-white hover:shadow-md transition">
      <div className="w-10 h-10 rounded-lg bg-[#ECFAE5] flex items-center justify-center mb-4">
        <Icon className="w-5 h-5 text-[#5a9454]" />
      </div>
      <h3 className="font-semibold text-gray-900 mb-1.5">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
    </div>
  );
}

function Step({ number, title, text, icon: Icon }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 text-center shadow-xs hover:shadow-md transition">
      <div className="w-12 h-12 rounded-full bg-[#ECFAE5] flex items-center justify-center mx-auto mb-3">
        <Icon className="w-6 h-6 text-[#5a9454]" />
      </div>
      <div className="text-xs font-bold tracking-widest text-[#75B06F] uppercase mb-1">
        Step {number}
      </div>
      <h3 className="font-semibold text-gray-900 mb-1.5">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
    </div>
  );
}
