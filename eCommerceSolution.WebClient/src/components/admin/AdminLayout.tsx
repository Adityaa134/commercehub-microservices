import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import Button from '../common/Button';

export function AdminLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
      isActive
        ? 'bg-[#EAEEFF] text-[#3355FF] font-semibold'
        : 'text-[#5F5E5A] hover:bg-[#FAF9F5] hover:text-[#16181C] font-medium'
    }`;

  const renderSidebar = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-white border-r border-[#E9E6DD] px-3.5 py-5">
      <Link
        to="/admin/products"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-2.5 mb-7"
      >
        <span className="w-8 h-8 rounded-lg bg-[#3355FF] text-white font-bold text-base flex items-center justify-center flex-shrink-0 shadow-sm">
          C
        </span>
        <div>
          <p className="text-sm font-bold text-[#16181C] leading-tight">CommerceHub</p>
          <p className="text-[11px] font-medium text-[#83887B] mt-0.5">Store admin</p>
        </div>
      </Link>

      <nav className="space-y-1 flex-1" aria-label="Admin navigation">
        <NavLink to="/admin/products" onClick={onNavigate} className={navLinkClass}>
          <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
          </svg>
          <span>Products</span>
        </NavLink>

        <NavLink to="/admin/categories" onClick={onNavigate} className={navLinkClass}>
          <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
          </svg>
          <span>Categories</span>
        </NavLink>

        <NavLink to="/admin/orders" onClick={onNavigate} className={navLinkClass}>
          <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
          </svg>
          <span>Orders</span>
        </NavLink>
      </nav>

      <div className="pt-4 mt-4 border-t border-[#E9E6DD]">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#5F5E5A] hover:bg-[#FAF9F5] hover:text-[#16181C] transition-colors"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          <span>Back to storefront</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f8f9fa] text-[#16181C]">
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-white border-b border-[#E9E6DD] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="none"
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open admin menu"
            className="p-2 -ml-2 rounded-lg text-[#16181C] hover:bg-[#FAF9F5]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </Button>
          <span className="text-sm font-bold text-[#16181C]">CommerceHub Admin</span>
        </div>

        <Link to="/" className="text-xs font-semibold text-[#3355FF] hover:underline">
          Storefront
        </Link>
      </header>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-[100dvh] shadow-xl">
            {renderSidebar(() => setIsMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      <aside className="hidden md:block w-60 flex-shrink-0">
        <div className="sticky top-0 h-screen">{renderSidebar()}</div>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export default AdminLayout;
