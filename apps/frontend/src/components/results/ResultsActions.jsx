import { Download, Printer } from 'lucide-react';

const buttonClass =
  'inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-800 hover:bg-gray-50 transition cursor-pointer disabled:opacity-60';

export default function ResultsActions({ onPrint, onDownload, isPrinting = false }) {
  return (
    <div className="flex flex-wrap gap-3 border-t px-5 sm:px-8 py-4 print:hidden">
      <button type="button" onClick={onPrint} disabled={isPrinting} className={buttonClass}>
        <Printer aria-hidden="true" className="w-4 h-4" />Print
      </button>
      <button type="button" onClick={onDownload} className={buttonClass}>
        <Download aria-hidden="true" className="w-4 h-4" />Download report
      </button>
    </div>
  );
}
