import React from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../i18n/LanguageContext';
import CustomerAvatar from '../auth/CustomerAvatar';
import { User, MapPin, Package, Heart, Truck, LogOut, Sparkles, Camera } from 'lucide-react';

export default function AccountNav() {
  const { customer, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: t('account.profile_security') || 'Profile & Security', path: '/account/profile', icon: User },
    { label: t('account.order_history') || 'Orders', path: '/account/orders', icon: Package },
    { label: t('account.delivery_addresses') || 'Addresses', path: '/account/addresses', icon: MapPin },
    { label: 'Rewards', path: '/account/loyalty', icon: Sparkles },
    { label: 'Subscriptions', path: '/account/subscriptions', icon: Truck },
    { label: t('account.saved_wishlist') || 'Wishlist', path: '/wishlist', icon: Heart },
  ];

  return (
    <div className="mb-8 rounded-3xl bg-white border border-[#ECE8DE] shadow-2xs overflow-hidden ui-enter">
      {/* Unified Member Header Row */}
      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F0ECE3]">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link
            to="/account/profile"
            title="Edit Profile & Photo"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden bg-[#EEF2EB] text-[#4A5D45] border border-[#71856B]/25 flex items-center justify-center font-serif text-lg font-bold shrink-0 relative group no-underline hover:ring-2 hover:ring-[#71856B]/40 transition-all duration-200"
          >
            <CustomerAvatar customer={customer} twoLetterInitials />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200 text-white">
              <Camera size={15} />
            </div>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F2520] truncate">
                {customer?.name || 'Valued Member'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF2EB] text-[#435C40] border border-[#71856B]/20">
                <Sparkles size={11} className="text-[#C29B38]" />
                <span>{customer?.membership_level || 'Bronze'} Member</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#5A6358] truncate mt-0.5">
              {customer?.email}
              {customer?.membership_number ? ` • ${customer.membership_number}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-[#ECE8DE] hover:border-[#C55A48]/60 hover:bg-[#C55A48]/5 text-xs font-medium text-[#5A6358] hover:text-[#C55A48] transition-all duration-200 active:scale-95 self-start sm:self-center cursor-pointer shrink-0"
          title={t('account.sign_out')}
        >
          <LogOut size={13} />
          <span>{t('account.sign_out') || 'Sign Out'}</span>
        </button>
      </div>

      {/* Clean Tab Strip */}
      <nav
        aria-label="Account navigation"
        className="px-4 sm:px-6 py-2.5 bg-[#FAF9F5]/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-[13px] font-medium transition-all duration-200 whitespace-nowrap shrink-0 no-underline ${
                  isActive
                    ? 'bg-[#1F2520] text-white shadow-xs'
                    : 'text-[#5A6358] hover:text-[#1F2520] hover:bg-white'
                }`
              }
            >
              <Icon size={14} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
