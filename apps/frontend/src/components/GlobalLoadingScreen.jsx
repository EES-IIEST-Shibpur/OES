import Image from 'next/image';

/**
 * GlobalLoadingScreen Component
 * Displayed during page refresh and initial load
 */
export default function GlobalLoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
      <div className="text-center">
        {/* Logo */}
        <div className="mb-6 flex justify-center">
          <Image
            src="/images/apticrack-stacked-color.svg"
            alt="AptiCrack"
            width={196}
            height={140}
            priority
          />
        </div>

        {/* Loading Text */}
        <h2 className="text-xl font-semibold text-gray-900">
          Loading...
        </h2>
      </div>
    </div>
  );
}
