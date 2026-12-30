import { useState } from 'react';
import ProductSearch from '../products/ProductSearch';

export interface SearchBarProps {
  placeholder?: string;
  className?: string;
  value?: string;
  onChange?: (value: string) => void;
}

export function SearchBar({
  placeholder = 'Search products, brands and categories...',
  className = '',
  value,
  onChange,
}: SearchBarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  if (onChange) {
    return (
      <div className={`relative flex items-center w-full ${className}`}>
        <div className="flex items-center w-full bg-[#f8f9fa] focus-within:bg-white border border-neutral-200/90 focus-within:border-[#3355FF] focus-within:ring-2 focus-within:ring-[#3355FF]/10 text-[#16181C] rounded-xl py-2.5 px-3.5 transition-all">
          <svg
            className="w-4 h-4 text-neutral-400 mr-2.5 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent border-none outline-none text-sm text-[#16181C] placeholder-neutral-400"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search"
              className="ml-2 w-5 h-5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 text-neutral-600 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        onClick={() => setIsSearchOpen(true)}
        className={`relative flex items-center w-full cursor-pointer ${className}`}
      >
        <div className="flex items-center w-full bg-[#f8f9fa] hover:bg-neutral-100 border border-neutral-200/90 text-neutral-800 rounded-xl py-2 px-3.5 transition-colors shadow-2xs">
          <svg
            className="w-4 h-4 text-neutral-400 mr-2.5 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
          <span className="text-xs sm:text-sm text-neutral-400 select-none truncate">
            {placeholder}
          </span>
        </div>
      </div>

      <ProductSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        placeholder={placeholder}
      />
    </>
  );
}

export default SearchBar;
