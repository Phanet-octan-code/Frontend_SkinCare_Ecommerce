import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTranslation } from '../../i18n/LanguageContext';
import authService from '../../services/authService';
import Breadcrumbs from '../../components/navigation/Breadcrumbs';
import AccountNav from '../../components/navigation/AccountNav';
import Input from '../../components/forms/Input';
import CustomerAvatar from '../../components/auth/CustomerAvatar';
import { getCustomerAvatar, saveCustomerAvatar, compressImageFile } from '../../utils/customerAvatar';
import { User, Lock, Save, ShieldCheck, Camera, Upload, Trash2, CheckCircle2, Package, Award } from 'lucide-react';

export default function ProfilePage() {
  const { customer, updateCustomerState, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();

  // Profile fields
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  // Avatar fields & file input
  const [avatar, setAvatar] = useState(() => getCustomerAvatar(customer));
  const [avatarLoading, setAvatarLoading] = useState(false);
  const fileInputRef = useRef(null);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState(null);

  useEffect(() => {
    if (typeof refreshProfile === 'function') {
      refreshProfile().catch(() => {});
    }
  }, [refreshProfile]);

  useEffect(() => {
    if (customer) {
      setName(customer.name || '');
      setPhone(customer.phone || '');
      setAddress(customer.address || '');
      setAvatar(getCustomerAvatar(customer));
    }
  }, [customer]);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload a valid image file (JPG, PNG, or WebP).', 'warning');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      showToast('Image file size must be under 8MB.', 'warning');
      return;
    }

    setAvatarLoading(true);
    try {
      const compressedDataUrl = await compressImageFile(file, 400, 0.88);
      setAvatar(compressedDataUrl);
      saveCustomerAvatar(customer, compressedDataUrl);
      updateCustomerState({ ...customer, avatar: compressedDataUrl });

      try {
        await authService.updateProfile({
          name: name.trim() || customer.name,
          email: customer.email,
          avatar: compressedDataUrl,
        });
      } catch (apiErr) {
        console.warn('Backend avatar sync warning:', apiErr);
      }

      showToast('Profile photo updated successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to process image.', 'error');
    } finally {
      setAvatarLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarLoading(true);
    try {
      setAvatar(null);
      saveCustomerAvatar(customer, null);
      updateCustomerState({ ...customer, avatar: null });

      try {
        await authService.updateProfile({
          name: name.trim() || customer.name,
          email: customer.email,
          avatar: null,
        });
      } catch (apiErr) {
        console.warn('Backend avatar sync warning:', apiErr);
      }

      showToast('Profile photo removed.', 'info');
    } catch {
      showToast('Failed to remove profile photo.', 'error');
    } finally {
      setAvatarLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError(null);

    if (!name.trim()) {
      setProfileError('Full name is required.');
      return;
    }

    setProfileLoading(true);
    try {
      const res = await authService.updateProfile({
        name: name.trim(),
        email: customer.email,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        avatar: avatar || undefined,
      });

      const updated = res.customer || res.data?.customer || res.data;
      if (updated) {
        if (avatar && !updated.avatar) updated.avatar = avatar;
        updateCustomerState(updated);
      }
      showToast('Profile information successfully updated.', 'success');
    } catch (err) {
      setProfileError(err.userMessage || 'Failed to update profile information.');
      showToast(err.userMessage || 'Failed to update profile.', 'error');
    } finally {
      setProfileLoading(false);
    }
  };

  const hasExistingPassword = customer?.has_password !== false;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError(null);

    if (hasExistingPassword && !currentPassword) {
      setPwdError('Current password is required to authorize password updates.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password confirmation does not match.');
      return;
    }

    setPwdLoading(true);
    try {
      await authService.updatePassword({
        ...(hasExistingPassword ? { current_password: currentPassword } : {}),
        password: newPassword,
        password_confirmation: confirmPassword,
      });

      showToast('Your security credentials have been updated.', 'success');
      if (customer) {
        updateCustomerState({ ...customer, has_password: true });
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwdError(err.userMessage || 'Failed to change password. Please verify your current password.');
      showToast(err.userMessage || 'Password update failed.', 'error');
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="bg-[#FAF9F5] min-h-screen py-8 sm:py-12 md:py-14">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6">
        <Breadcrumbs
          items={[
            { label: t('account.client_portal') || 'Client Portal', link: '/account/profile' },
            { label: t('account.profile_security') || 'Profile & Security' },
          ]}
        />

        {/* Global Account Navigation Bar */}
        <AccountNav />

        {/* Compact Profile Photo & Quick Summary Strip */}
        <div className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-6 shadow-2xs mb-6 ui-enter-1 ui-card-interactive">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="relative shrink-0">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-[#EEF2EB] text-[#71856B] border-2 border-[#71856B]/20 flex items-center justify-center font-serif text-xl font-bold shadow-xs">
                  <CustomerAvatar
                    customer={customer}
                    src={avatar}
                    fallbackName={name || customer?.name}
                    twoLetterInitials
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarLoading}
                  className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#1F2520] hover:bg-[#71856B] text-white flex items-center justify-center shadow-sm border-2 border-white transition-transform duration-200 hover:scale-110 active:scale-95 cursor-pointer disabled:opacity-50"
                  title="Change Photo"
                  aria-label="Upload customer photo"
                >
                  <Camera size={13} />
                </button>
              </div>

              <div className="min-w-0">
                <h1 className="font-serif text-lg sm:text-xl font-semibold text-[#1F2520]">
                  {t('account.profile_photo') || 'Profile Photo'}
                </h1>
                <p className="text-xs text-[#7A8578] mt-0.5 mb-3">
                  Upload a photo or keep your Google / monogram avatar.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={avatarLoading}
                    className="px-4 py-1.5 rounded-full bg-[#1F2520] hover:bg-[#334135] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-all duration-200 active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Upload size={12} />
                    <span>{avatarLoading ? 'Uploading...' : (avatar ? 'Change Photo' : 'Upload Photo')}</span>
                  </button>

                  {avatar && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={avatarLoading}
                      className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#C55A48]/5 border border-[#ECE8DE] hover:border-[#C55A48]/50 text-[#5A6358] hover:text-[#C55A48] text-xs font-medium inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={12} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Clean Quick Account Badges */}
            {customer && (
              <div className="flex items-center gap-3 flex-wrap md:justify-end pt-3 md:pt-0 border-t md:border-t-0 border-[#F0ECE3]">
                <div className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] flex items-center gap-2">
                  <Award size={15} className="text-[#C29B38]" />
                  <div className="text-xs">
                    <div className="font-semibold text-[#1F2520]">{customer.membership_level || 'Bronze'} Tier</div>
                    <div className="text-[11px] text-[#8C9388]">{customer.membership_number || 'Member'}</div>
                  </div>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] flex items-center gap-2">
                  <Package size={15} className="text-[#71856B]" />
                  <div className="text-xs">
                    <div className="font-semibold text-[#1F2520]">{customer.completed_orders_count || 0} Orders</div>
                    <div className="text-[11px] text-[#71856B] inline-flex items-center gap-1">
                      <CheckCircle2 size={10} /> Verified
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Clean 2-Column Equal-Height Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: Personal Information */}
          <div className="rounded-2xl bg-white border border-[#ECE8DE] p-6 sm:p-7 shadow-2xs flex flex-col justify-between ui-enter-2 ui-card-interactive">
            <div>
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F2520] flex items-center gap-2">
                  <User size={18} className="text-[#71856B]" />
                  <span>{t('account.personal_info') || 'Personal Information'}</span>
                </h2>
                {customer?.auth_provider === 'google' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2EB] text-[#435C40] text-[10.5px] font-semibold">
                    Google Linked
                  </span>
                )}
              </div>

              {profileError && (
                <div className="p-3 rounded-xl bg-[#C55A48]/10 border border-[#C55A48]/20 text-[#C55A48] text-xs font-medium mb-4">
                  {profileError}
                </div>
              )}

              <form id="profile-info-form" onSubmit={handleProfileSubmit} className="space-y-4">
                <Input
                  label={t('account.full_name') || 'Full Name'}
                  name="name"
                  required
                  placeholder="e.g. Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <Input
                  label={t('account.phone_number') || 'Phone Number'}
                  name="phone"
                  placeholder="+855 12 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />

                <div>
                  <label className="block text-xs font-semibold text-[#1F2520] mb-1.5">
                    {t('account.email_address') || 'Email Address'}
                  </label>
                  <input
                    type="email"
                    disabled
                    value={customer?.email || ''}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#ECE8DE] bg-[#FAF9F5] text-xs sm:text-sm text-[#7A8578] cursor-not-allowed outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2520] mb-1.5">
                    {t('account.default_address') || 'Default Delivery Address'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. St. 214, Sangkat Boeung Keng Kang 1, Phnom Penh"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#ECE8DE] bg-white text-xs sm:text-sm text-[#1F2520] focus:border-[#71856B] focus:ring-2 focus:ring-[#71856B]/15 outline-none transition-all"
                  />
                </div>
              </form>
            </div>

            <div className="pt-6 mt-6 border-t border-[#F0ECE3]">
              <button
                type="submit"
                form="profile-info-form"
                disabled={profileLoading}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#1F2520] hover:bg-[#334135] text-white text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center justify-center gap-2 shadow-xs hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50"
              >
                <Save size={15} />
                <span>{profileLoading ? t('account.saving') || 'Saving...' : t('account.save_changes') || 'Save Changes'}</span>
              </button>
            </div>
          </div>

          {/* Card 2: Password & Security */}
          <div className="rounded-2xl bg-white border border-[#ECE8DE] p-6 sm:p-7 shadow-2xs flex flex-col justify-between ui-enter-3 ui-card-interactive">
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F2520] mb-5 flex items-center gap-2">
                <Lock size={18} className="text-[#71856B]" />
                <span>{t('account.security_password') || 'Security & Password'}</span>
              </h2>

              {pwdError && (
                <div className="p-3 rounded-xl bg-[#C55A48]/10 border border-[#C55A48]/20 text-[#C55A48] text-xs font-medium mb-4">
                  {pwdError}
                </div>
              )}

              <form id="profile-password-form" onSubmit={handlePasswordSubmit} className="space-y-4">
                {hasExistingPassword ? (
                  <Input
                    label={t('account.current_password') || 'Current Password'}
                    name="current_password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#EEF2EB]/80 border border-[#71856B]/20 text-[#435C40] text-xs leading-relaxed">
                    Signed in with Google. Set an optional password below if you also want to sign in with email.
                  </div>
                )}

                <Input
                  label={t('account.new_password') || 'New Password'}
                  name="new_password"
                  type="password"
                  required
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />

                <Input
                  label={t('account.confirm_password') || 'Confirm New Password'}
                  name="confirm_password"
                  type="password"
                  required
                  placeholder="Repeat new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </form>
            </div>

            <div className="pt-6 mt-6 border-t border-[#F0ECE3]">
              <button
                type="submit"
                form="profile-password-form"
                disabled={pwdLoading}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-white hover:bg-[#1F2520] border border-[#1F2520] text-[#1F2520] hover:text-white text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center justify-center gap-2 shadow-2xs hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck size={15} />
                <span>
                  {pwdLoading
                    ? t('account.updating') || 'Updating...'
                    : hasExistingPassword
                      ? t('account.update_password') || 'Update Password'
                      : 'Set Account Password'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
