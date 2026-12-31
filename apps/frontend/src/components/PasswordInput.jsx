'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Password field with a show/hide button. Extra props go to the input. */
export default function PasswordInput({ className = '', ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-0 inset-y-0 w-11 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-800 cursor-pointer"
      >
        <Icon aria-hidden="true" className="w-4 h-4" />
      </button>
    </div>
  );
}
