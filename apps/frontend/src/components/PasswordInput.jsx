'use client';

import { useState } from 'react';
import { Eye, EyeOff, Key } from 'lucide-react';

/** Password field with a show/hide button. Extra props go to the input. */
export default function PasswordInput({ className = '', ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Key aria-hidden="true" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        className={`w-full pl-10 pr-11 border rounded-lg py-2 text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary) ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-0 inset-y-0 w-10 flex items-center justify-center text-gray-500 hover:text-gray-800 cursor-pointer"
      >
        <Icon aria-hidden="true" className="w-4 h-4" />
      </button>
    </div>
  );
}
