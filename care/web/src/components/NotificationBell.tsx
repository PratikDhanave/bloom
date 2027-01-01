import { useState } from 'react';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);

  function handleBellClick() {
    setOpen((v) => !v);
  }

  return (
    <div className="relative">
      <button
        onClick={handleBellClick}
        aria-label="Notifications"
        className="relative p-1.5 rounded-full hover:bg-google-100 dark:hover:bg-gray-300 text-google-700 dark:text-gray-700"
      >
        {/* Bell SVG */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11
               a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67
               6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595
               1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
      </button>

      {/* Dropdown panel - Google Material style */}
      {open && (
        <div
          className="absolute right-0 top-8 z-40 w-64 rounded-xl shadow-lg border
                     bg-gray-100 border-gray-200 dark:bg-gray-200 dark:border-gray-300"
        >
          <div className="px-3 py-2 border-b border-google-200 dark:border-gray-200">
            <span className="text-sm font-medium text-google-700 dark:text-gray-700">
              Notifications
            </span>
          </div>
          <ul className="max-h-64 overflow-y-auto divide-y divide-google-100 dark:divide-gray-200">
            <li className="px-3 py-4 text-xs text-center text-google-400 dark:text-gray-500">
              No notifications yet. Enable daily reminders in Settings!
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}