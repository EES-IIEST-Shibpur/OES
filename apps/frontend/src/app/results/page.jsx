'use client';

import { Suspense } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ResultsContent from '@/components/results/ResultsContent';
import ResultsAttemptsListSkeleton from '@/components/skeletons/ResultsAttemptsListSkeleton';

export default function ResultsPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <Suspense fallback={<div className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-8 w-full"><ResultsAttemptsListSkeleton /></div>}>
        <ResultsContent />
      </Suspense>
      <Footer />
    </div>
  );
}
