import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from './Button';

export function NotFound() {
  const location = useLocation();
  const navigate = useNavigate();

  const requestedUrl = `${location.pathname}${location.search}`;

  return (
    <div className="min-h-[65vh] w-full flex items-center justify-center px-4 sm:px-6 py-14 sm:py-20">
      <div className="w-full max-w-lg flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#EAEEFF] text-[#3355FF] flex items-center justify-center">
          <svg
            className="w-7 h-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14" />
            <path d="m7.5 4.27 9-5.15" />
            <path d="M3.29 7 12 12l8.71-5" />
            <path d="M12 22V12" />
            <circle cx="18.5" cy="15.5" r="2.5" />
            <path d="M20.27 17.27 22 19" />
          </svg>
        </div>

        <p className="mt-5 text-[11px] sm:text-xs font-bold tracking-[0.12em] uppercase text-[#3355FF]">
          ERROR 404
        </p>

        <h1 className="mt-2 text-2xl sm:text-4xl font-bold text-[#16181C] tracking-tight">
          Page not found
        </h1>

        <p className="mt-3 text-sm sm:text-base text-[#5F5E5A] max-w-md leading-relaxed">
          The page you’re looking for doesn’t exist or may have been moved.
        </p>

        <div className="mt-5 inline-block max-w-full px-3.5 py-1.5 rounded-lg bg-[#EFECE6] text-[#5F5E5A] font-mono text-xs sm:text-sm break-all">
          {requestedUrl}
        </div>

        <Button
          type="button"
          variant="dark"
          size="md"
          onClick={() => navigate('/')}
          className="mt-7 px-6 py-3 rounded-xl text-sm font-semibold shadow-xs hover:bg-neutral-800 transition-colors"
        >
          Browse products
        </Button>
      </div>
    </div>
  );
}

export default NotFound;
