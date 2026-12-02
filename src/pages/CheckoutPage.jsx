import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTranslation } from '../i18n/LanguageContext';
import orderService from '../services/orderService';
import addressService from '../services/addressService';
import Breadcrumbs from '../components/navigation/Breadcrumbs';
import Input from '../components/forms/Input';
import { resolveImageUrl, handleImageError, DEFAULT_FALLBACK_IMAGE } from '../utils/imageUrl';
import {
  ShieldCheck,
  CreditCard,
  QrCode,
  Banknote,
  Lock,
  CheckCircle2,
  Tag,
  Clock,
  X,
  Truck,
  MapPin,
  Minus,
  Plus,
  Trash2,
  ChevronDown,
  ShoppingBag,
} from 'lucide-react';

const DEFAULT_ZONES = [
  {
    code: 'phnom_penh',
    name: 'Phnom Penh Urban Express',
    name_km: 'រាជធានីភ្នំពេញ (ដឹកជញ្ជូនរហ័ស)',
    estimated_delivery: '1–2 Business Days',
    estimated_delivery_km: '១-២ ថ្ងៃធ្វើការ',
    standard_fee: 1.5,
    free_shipping_threshold: 40.0,
  },
  {
    code: 'provinces',
    name: 'Provincial Express Delivery',
    name_km: 'តាមបណ្ដាខេត្តទូទាំងប្រទេស',
    estimated_delivery: '2–4 Business Days',
    estimated_delivery_km: '២-៤ ថ្ងៃធ្វើការ',
    standard_fee: 3.0,
    free_shipping_threshold: 60.0,
  },
  {
    code: 'vip_express',
    name: 'VIP Same-Day Dispatch (Phnom Penh)',
    name_km: 'សេវាពិសេសក្នុងថ្ងៃតែមួយ (ភ្នំពេញ)',
    estimated_delivery: 'Within 3–4 Hours',
    estimated_delivery_km: 'ក្នុងរយៈពេល ៣-៤ ម៉ោង',
    standard_fee: 4.5,
    free_shipping_threshold: 999.0,
  },
];

export default function CheckoutPage() {
  const {
    items,
    subtotal,
    promoDiscount,
    memberDiscount,
    couponDiscount,
    tax,
    taxPercent,
    shippingFee: defaultShippingFee,
    appliedCoupon,
    appliedCouponCode,
    applyCoupon,
    removeCoupon,
    updateQty,
    removeFromCart,
    clearCart,
    hasOutOfStockItems,
  } = useCart();

  const { format, exchangeRate, currency, shippingZones } = useCurrency();
  const { isAuthenticated, customer } = useAuth();
  const { showToast } = useToast();
  const { t, language } = useTranslation();
  const navigate = useNavigate();

  // Saved addresses for authenticated customer
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('new');

  // Customer Contact & Shipping Form
  const [formData, setFormData] = useState({
    name: customer?.name || '',
    email: customer?.email || '',
    phone: customer?.phone || '',
    address_line1: customer?.address || '',
    city: 'Phnom Penh',
    notes: '',
  });

  const [selectedZoneCode, setSelectedZoneCode] = useState('phnom_penh');
  const [paymentType, setPaymentType] = useState('qr'); // 'qr' | 'card' | 'cash'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Collapsible promo / referral / points drawer (auto-open if coupon already applied)
  const [showPerks, setShowPerks] = useState(() => Boolean(appliedCoupon || appliedCouponCode));
  const [couponInput, setCouponInput] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [redeemPointsInput, setRedeemPointsInput] = useState('');

  // Card inputs
  const [cardData, setCardData] = useState({
    cardholderName: '',
    cardNumber: '',
    expiryDate: '',
    cvv: '',
  });

  // Payment verification modal state
  const [activePaymentOrder, setActivePaymentOrder] = useState(null);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [paymentCountdown, setPaymentCountdown] = useState(300);

  const idempotencyKeyRef = useRef(null);

  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `IDEMP-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }
  }, []);

  // Redirect if cart is empty and no active payment modal
  useEffect(() => {
    if (items.length === 0 && !activePaymentOrder) {
      navigate('/cart');
    }
  }, [items, activePaymentOrder, navigate]);

  // Load saved addresses for authenticated customer
  useEffect(() => {
    if (!isAuthenticated) return;

    addressService
      .getAddresses()
      .then((res) => {
        const addrs = Array.isArray(res?.data) ? res.data : [];
        if (addrs.length > 0) {
          setSavedAddresses(addrs);
          const defaultAddr = addrs.find((a) => a.is_default) || addrs[0];
          setSelectedAddressId(defaultAddr.id);
          setFormData((prev) => ({
            ...prev,
            name: defaultAddr.recipient_name || customer?.name || prev.name,
            email: customer?.email || prev.email,
            phone: defaultAddr.phone || customer?.phone || prev.phone,
            address_line1: defaultAddr.address_line1 || prev.address_line1,
            city: defaultAddr.city || 'Phnom Penh',
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            name: customer?.name || prev.name,
            email: customer?.email || prev.email,
            phone: customer?.phone || prev.phone,
            address_line1: customer?.address || prev.address_line1,
          }));
        }
      })
      .catch(() => {});
  }, [isAuthenticated, customer]);

  // KHQR Countdown Timer
  useEffect(() => {
    if (!activePaymentOrder || paymentVerified || paymentType !== 'qr') return;
    const interval = setInterval(() => {
      setPaymentCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activePaymentOrder, paymentVerified, paymentType]);

  const availableZones = useMemo(
    () => (Array.isArray(shippingZones) && shippingZones.length > 0 ? shippingZones : DEFAULT_ZONES),
    [shippingZones]
  );

  // Sync shipping fee & total dynamically when selecting a delivery zone
  const effectiveShippingFee = useMemo(() => {
    const zone = availableZones.find((z) => z.code === selectedZoneCode);
    if (!zone) return defaultShippingFee;
    const threshold = Number(zone.free_shipping_threshold) || 9999;
    if (subtotal >= threshold) return 0;
    return Number(zone.standard_fee) || 0;
  }, [availableZones, selectedZoneCode, subtotal, defaultShippingFee]);

  const effectiveTotal = useMemo(() => {
    const netAfterDiscounts = Math.max(0, subtotal - promoDiscount - memberDiscount - couponDiscount);
    return Number((netAfterDiscounts + tax + effectiveShippingFee).toFixed(2));
  }, [subtotal, promoDiscount, memberDiscount, couponDiscount, tax, effectiveShippingFee]);

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
    [items]
  );

  const handleAddressSelect = (id) => {
    setSelectedAddressId(id);
    if (id !== 'new') {
      const addr = savedAddresses.find((a) => a.id === id);
      if (addr) {
        setFormData((prev) => ({
          ...prev,
          name: addr.recipient_name || prev.name,
          phone: addr.phone || prev.phone,
          address_line1: addr.address_line1 || '',
          city: addr.city || 'Phnom Penh',
        }));
      }
    } else {
      setFormData((prev) => ({
        ...prev,
        address_line1: '',
        city: 'Phnom Penh',
      }));
    }
  };

  const handleInputChange = (field, val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleApplyCouponCheckout = async () => {
    if (!couponInput.trim()) return;
    setIsApplyingCoupon(true);
    const success = await applyCoupon(couponInput);
    setIsApplyingCoupon(false);
    if (success) setCouponInput('');
  };

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Full recipient name is required';
    if (!formData.phone.trim()) errs.phone = 'Contact phone number is required';
    if (!formData.address_line1.trim()) errs.address_line1 = 'Delivery address is required';
    if (!formData.city.trim()) errs.city = 'City or province is required';

    if (!isAuthenticated) {
      if (!formData.email.trim()) {
        errs.email = 'Email address is required for order receipt';
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        errs.email = 'Please enter a valid email address';
      }
    }

    if (paymentType === 'card') {
      if (!cardData.cardholderName.trim()) errs.cardholderName = 'Cardholder name is required';
      if (!cardData.cardNumber.trim() || cardData.cardNumber.replace(/\s/g, '').length < 15) {
        errs.cardNumber = 'Valid 16-digit card number is required';
      }
      if (!cardData.expiryDate.trim()) errs.expiryDate = 'Expiration (MM/YY) is required';
      if (!cardData.cvv.trim() || cardData.cvv.length < 3) errs.cvv = 'Security CVV is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (hasOutOfStockItems) {
      showToast('Please remove or adjust out-of-stock items first.', 'warning');
      return;
    }

    if (!validate()) {
      showToast('Please fill in all required delivery and payment fields.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const fullAddressString = `${formData.address_line1.trim()}, ${formData.city.trim()}, Cambodia (Recipient: ${formData.name.trim()}, Phone: ${formData.phone.trim()})`;

      const payload = {
        items: items.map((item) => ({
          product_id: item.bundle_id ? null : (item.product_id || item.id),
          bundle_id: item.bundle_id || null,
          qty: Math.max(1, Number(item.qty) || 1),
        })),
        shipping_address: fullAddressString,
        shipping_zone_code: selectedZoneCode,
        currency,
        payment_type: paymentType,
        order_notes: formData.notes ? formData.notes.trim() : null,
        coupon_code: appliedCoupon?.code || appliedCouponCode || null,
        referral_code: referralCodeInput ? referralCodeInput.trim() : null,
        redeem_points: Number(redeemPointsInput) || 0,
        idempotency_key: idempotencyKeyRef.current,
      };

      if (!isAuthenticated) {
        payload.guest_name = formData.name.trim();
        payload.guest_email = formData.email.trim();
        payload.guest_phone = formData.phone.trim();
      }

      const res = await orderService.checkout(payload, idempotencyKeyRef.current);
      const createdOrder = res?.order || res?.data;

      if (!createdOrder) {
        throw new Error('Could not retrieve created order details from server.');
      }

      if (paymentType === 'cash') {
        clearCart();
        showToast(`Order #${createdOrder.invoice_number} confirmed!`, 'success');
        navigate('/order-success', {
          state: { order: createdOrder, invoiceNumber: createdOrder.invoice_number },
        });
        return;
      }

      setActivePaymentOrder(createdOrder);
      setPaymentCountdown(300);
      setPaymentVerified(false);
    } catch (err) {
      const message =
        err.response?.data?.message || err.userMessage || 'Could not complete your order. Please check stock and try again.';
      showToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!activePaymentOrder) return;
    setIsVerifyingPayment(true);

    try {
      const transactionRef =
        paymentType === 'qr' ? `KHQR-TXN-${Date.now()}` : `CARD-GATEWAY-${Date.now()}`;

      const verifyRes = await orderService.verifyPayment(
        activePaymentOrder.id || activePaymentOrder.invoice_number,
        paymentType,
        transactionRef
      );

      if (verifyRes?.success) {
        const verifiedOrder = verifyRes?.order || activePaymentOrder;
        setPaymentVerified(true);
        clearCart();
        showToast('Payment verified successfully!', 'success');

        setTimeout(() => {
          navigate('/order-success', {
            state: { order: verifiedOrder, invoiceNumber: verifiedOrder.invoice_number },
          });
        }, 1000);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Payment verification failed. Please try again.';
      showToast(msg, 'error');
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  const formatCountdown = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="bg-[#FAF9F5] min-h-screen py-8 sm:py-12">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: 'Shopping Bag', link: '/cart' },
            { label: 'Checkout' },
          ]}
        />

        {/* Clean Page Header */}
        <header className="mb-7 ui-enter">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2520] tracking-tight">
            Checkout &amp; Order Settlement
          </h1>
          <p className="text-xs sm:text-sm text-[#5A6358] mt-1">
            Review your items, enter delivery details, and complete payment on one simple page.
          </p>
        </header>

        <form onSubmit={handleSubmitOrder}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* ─── LEFT COLUMN: SIMPLE 3-STEP DELIVERY & PAYMENT ─── */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: CONTACT & DELIVERY ADDRESS */}
              <section className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-7 shadow-2xs ui-enter-1">
                <div className="flex items-center gap-3 mb-5">
                  <span className="w-7 h-7 rounded-full bg-[#EEF2EB] text-[#435C40] text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1F2520]">
                      Contact &amp; Delivery Address
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <Input
                    label={t('checkout.recipient_name') || 'Full Name'}
                    name="name"
                    required
                    placeholder="e.g. Sokha Chan"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    error={errors.name}
                  />

                  <Input
                    label={t('checkout.phone_courier') || 'Phone Number'}
                    name="phone"
                    required
                    placeholder="+855 12 345 678"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    error={errors.phone}
                  />
                </div>

                <div className="mb-5">
                  <Input
                    label={t('checkout.email_receipt') || 'Email for Receipt'}
                    name="email"
                    type="email"
                    required={!isAuthenticated}
                    placeholder="name@example.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    error={errors.email}
                  />
                </div>

                {/* Saved addresses picker */}
                {savedAddresses.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <span className="block text-xs font-semibold text-[#1F2520]">
                      {t('checkout.saved_addresses') || 'Saved Addresses'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {savedAddresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => handleAddressSelect(addr.id)}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#EEF2EB]/70 border-[#71856B] ring-1 ring-[#71856B]/20'
                                : 'bg-[#FAF9F5] border-[#ECE8DE] hover:border-[#71856B]/50'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F2520]">
                              <MapPin size={13} className="text-[#71856B] shrink-0" />
                              <span className="truncate">{addr.recipient_name}</span>
                            </div>
                            <p className="text-[11px] text-[#5A6358] mt-1 line-clamp-1">
                              {addr.address_line1}, {addr.city}
                            </p>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => handleAddressSelect('new')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 text-xs font-medium ${
                          selectedAddressId === 'new'
                            ? 'bg-[#EEF2EB]/70 border-[#71856B] text-[#1F2520]'
                            : 'bg-white border-dashed border-[#DAD6CC] text-[#5A6358] hover:border-[#71856B]'
                        }`}
                      >
                        <Plus size={14} className="text-[#71856B]" />
                        <span>{t('checkout.new_address') || 'Use a different address'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {(selectedAddressId === 'new' || savedAddresses.length === 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                    <div className="sm:col-span-2">
                      <Input
                        label={t('checkout.address_line') || 'Street / House No.'}
                        name="address_line1"
                        required
                        placeholder="e.g. St. 214, BKK1"
                        value={formData.address_line1}
                        onChange={(e) => handleInputChange('address_line1', e.target.value)}
                        error={errors.address_line1}
                      />
                    </div>
                    <div>
                      <Input
                        label={t('checkout.city_province') || 'City / Province'}
                        name="city"
                        required
                        value={formData.city}
                        onChange={(e) => handleInputChange('city', e.target.value)}
                        error={errors.city}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-notes" className="block text-xs font-semibold text-[#1F2520] mb-1.5">
                    {t('checkout.order_notes') || 'Delivery Note (Optional)'}
                  </label>
                  <input
                    id="checkout-notes"
                    type="text"
                    placeholder="e.g. Call when outside or leave at lobby desk"
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#ECE8DE] text-xs sm:text-sm text-[#1F2520] placeholder-[#8C9388] focus:outline-none focus:border-[#71856B] transition-colors"
                  />
                </div>
              </section>

              {/* STEP 2: DELIVERY SPEED */}
              <section className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-7 shadow-2xs ui-enter-2">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-7 h-7 rounded-full bg-[#EEF2EB] text-[#435C40] text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1F2520]">
                    Delivery Method
                  </h2>
                </div>

                <div className="space-y-2.5">
                  {availableZones.map((zone) => {
                    const isSelected = selectedZoneCode === zone.code;
                    const zoneName = language === 'km' && zone.name_km ? zone.name_km : (zone.name || zone.name_en);
                    const zoneDelivery = language === 'km' && zone.estimated_delivery_km ? zone.estimated_delivery_km : (zone.estimated_delivery || zone.estimated_delivery_en);
                    const isFree = subtotal >= (Number(zone.free_shipping_threshold) || 9999);
                    const feeDisplay = isFree ? (t('cart.complimentary') || 'Free') : format(Number(zone.standard_fee) || 0);

                    return (
                      <button
                        key={zone.code}
                        type="button"
                        onClick={() => setSelectedZoneCode(zone.code)}
                        className={`w-full p-3.5 sm:p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'bg-[#EEF2EB]/70 border-[#71856B] ring-1 ring-[#71856B]/20'
                            : 'bg-white border-[#ECE8DE] hover:border-[#71856B]/50 hover:bg-[#FAF9F5]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-[#1F2520] bg-[#1F2520]' : 'border-[#BDB8AE]'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <Truck size={18} className="text-[#71856B] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[#1F2520] truncate">
                              {zoneName}
                            </div>
                            <div className="text-[11px] text-[#5A6358]">
                              {zoneDelivery}
                              {!isFree && Number(zone.free_shipping_threshold) < 500
                                ? ` • Free over ${format(zone.free_shipping_threshold)}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <span className={`text-xs sm:text-sm font-semibold shrink-0 ${isFree ? 'text-[#2E7D32]' : 'text-[#1F2520]'}`}>
                          {feeDisplay}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* STEP 3: PAYMENT METHOD */}
              <section className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-7 shadow-2xs ui-enter-3">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-7 h-7 rounded-full bg-[#EEF2EB] text-[#435C40] text-xs font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1F2520]">
                    Payment Method
                  </h2>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      id: 'qr',
                      icon: QrCode,
                      title: t('checkout.khqr_payment') || 'Bakong KHQR',
                      desc: 'Scan with ABA, Wing, ACLEDA, or any Cambodian bank app',
                    },
                    {
                      id: 'card',
                      icon: CreditCard,
                      title: t('checkout.card_payment') || 'Credit / Debit Card',
                      desc: 'Visa, Mastercard, or UnionPay',
                    },
                    {
                      id: 'cash',
                      icon: Banknote,
                      title: t('checkout.cod_payment') || 'Cash on Delivery (COD)',
                      desc: 'Pay directly to the courier when your package arrives',
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = paymentType === opt.id;
                    return (
                      <div key={opt.id}>
                        <button
                          type="button"
                          onClick={() => setPaymentType(opt.id)}
                          className={`w-full p-3.5 sm:p-4 rounded-xl border text-left flex items-center gap-3 transition-all duration-200 cursor-pointer ${
                            isSelected
                              ? 'bg-[#EEF2EB]/70 border-[#71856B] ring-1 ring-[#71856B]/20'
                              : 'bg-white border-[#ECE8DE] hover:border-[#71856B]/50 hover:bg-[#FAF9F5]/60'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-[#1F2520] bg-[#1F2520]' : 'border-[#BDB8AE]'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <Icon size={20} className="text-[#71856B] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[#1F2520]">{opt.title}</div>
                            <div className="text-[11px] text-[#5A6358]">{opt.desc}</div>
                          </div>
                        </button>

                        {/* Clean Expandable Card Details */}
                        {opt.id === 'card' && paymentType === 'card' && (
                          <div className="mt-2.5 p-4 sm:p-5 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] space-y-3 ui-enter">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#5A6358]">
                              <Lock size={12} className="text-[#388E3C]" />
                              <span>Encrypted payment. Raw card details are never stored.</span>
                            </div>

                            <Input
                              label="Name on Card"
                              placeholder="SOKHA CHAN"
                              value={cardData.cardholderName}
                              onChange={(e) => setCardData((prev) => ({ ...prev, cardholderName: e.target.value.toUpperCase() }))}
                              error={errors.cardholderName}
                            />

                            <Input
                              label="Card Number"
                              placeholder="4111 •••• •••• 1111"
                              maxLength={19}
                              value={cardData.cardNumber}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim();
                                setCardData((prev) => ({ ...prev, cardNumber: val }));
                              }}
                              error={errors.cardNumber}
                            />

                            <div className="grid grid-cols-2 gap-3">
                              <Input
                                label="Expiry (MM/YY)"
                                placeholder="MM/YY"
                                maxLength={5}
                                value={cardData.expiryDate}
                                onChange={(e) => setCardData((prev) => ({ ...prev, expiryDate: e.target.value }))}
                                error={errors.expiryDate}
                              />
                              <Input
                                label="CVV"
                                placeholder="•••"
                                maxLength={4}
                                type="password"
                                value={cardData.cvv}
                                onChange={(e) => setCardData((prev) => ({ ...prev, cvv: e.target.value.replace(/\D/g, '') }))}
                                error={errors.cvv}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* ─── RIGHT COLUMN: VISIBLE PRODUCTS & ONE-PAGE SETTLEMENT ─── */}
            <aside className="lg:col-span-5 w-full">
              <div className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-6 shadow-xs lg:sticky lg:top-24 ui-enter-2">
                <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[#F0ECE3]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={18} className="text-[#71856B]" />
                    <h2 className="font-serif text-lg font-semibold text-[#1F2520]">
                      Your Order ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})
                    </h2>
                  </div>
                  <Link
                    to="/shop"
                    className="text-xs font-medium text-[#71856B] hover:text-[#1F2520] transition-colors no-underline"
                  >
                    + Add more
                  </Link>
                </div>

                {/* Visible Product Cards List (Always shown clearly on payment page) */}
                <div className="space-y-3.5 max-h-[360px] overflow-y-auto pr-1 mb-5">
                  {items.map((item) => {
                    const product = item.product || {};
                    const isBundle = Boolean(item.bundle_id || item.is_bundle);
                    const itemId = isBundle ? item.bundle_id : (item.product_id || product.id);
                    const unitPrice = Number(product.final_price ?? product.sale_price ?? product.price ?? 0);
                    const imgSrc = resolveImageUrl(product.image_url || product.image || product.thumbnail);

                    return (
                      <div
                        key={isBundle ? `b_${itemId}` : `p_${itemId}`}
                        className="flex items-center gap-3.5 p-2.5 rounded-xl bg-[#FAF9F5]/80 border border-[#ECE8DE]/80"
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-[#ECE8DE] shrink-0">
                          <img
                            src={imgSrc}
                            alt={product.name || 'Skincare product'}
                            className="w-full h-full object-cover"
                            onError={(e) => handleImageError(e, DEFAULT_FALLBACK_IMAGE)}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-[13px] font-semibold text-[#1F2520] truncate">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#7A8578] mt-0.5">
                            {format(unitPrice)} each
                          </p>

                          <div className="flex items-center gap-2 mt-2">
                            <div className="inline-flex items-center rounded-full bg-white border border-[#ECE8DE]">
                              <button
                                type="button"
                                onClick={() => updateQty(itemId, item.qty - 1, isBundle)}
                                className="w-6 h-6 flex items-center justify-center text-[#5A6358] hover:text-[#1F2520] cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus size={11} />
                              </button>
                              <span className="px-2 text-xs font-semibold text-[#1F2520]">{item.qty}</span>
                              <button
                                type="button"
                                onClick={() => updateQty(itemId, item.qty + 1, isBundle)}
                                className="w-6 h-6 flex items-center justify-center text-[#5A6358] hover:text-[#1F2520] cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus size={11} />
                              </button>
                            </div>

                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeFromCart(itemId, isBundle)}
                                className="p-1 text-[#8C9388] hover:text-[#C55A48] transition-colors cursor-pointer"
                                aria-label="Remove item"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="text-xs sm:text-sm font-semibold text-[#1F2520] shrink-0">
                          {format(unitPrice * item.qty)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Collapsible Promo / Referral / Loyalty Perks */}
                <div className="border-t border-b border-[#F0ECE3] py-3 mb-4">
                  <button
                    type="button"
                    onClick={() => setShowPerks((prev) => !prev)}
                    className="w-full flex items-center justify-between text-xs font-medium text-[#5A6358] hover:text-[#1F2520] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Tag size={13} className="text-[#71856B]" />
                      <span>Promo code, referral, or loyalty points</span>
                    </span>
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-200 ${showPerks ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {showPerks && (
                    <div className="mt-3 space-y-2.5">
                      {appliedCoupon ? (
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#EEF2EB] border border-[#71856B]/25 text-xs">
                          <span className="font-semibold text-[#435C40] inline-flex items-center gap-1.5">
                            <Tag size={12} />
                            {appliedCoupon.code || appliedCouponCode} applied
                          </span>
                          <button
                            type="button"
                            onClick={removeCoupon}
                            className="text-[#5A6358] hover:text-[#1F2520] cursor-pointer"
                            aria-label="Remove promo code"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Promo code (e.g. WELCOME10)"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                            className="flex-1 px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] text-xs text-[#1F2520] uppercase focus:outline-none focus:border-[#71856B]"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCouponCheckout}
                            disabled={isApplyingCoupon || !couponInput.trim()}
                            className="px-4 py-2 rounded-xl bg-[#1F2520] hover:bg-[#334135] text-white text-xs font-semibold cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            {isApplyingCoupon ? '...' : 'Apply'}
                          </button>
                        </div>
                      )}

                      <input
                        type="text"
                        placeholder="Referral code (optional)"
                        value={referralCodeInput}
                        onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] text-xs text-[#1F2520] uppercase focus:outline-none focus:border-[#71856B]"
                      />

                      {isAuthenticated && (
                        <input
                          type="number"
                          placeholder="Redeem loyalty points (e.g. 100)"
                          value={redeemPointsInput}
                          onChange={(e) => setRedeemPointsInput(e.target.value)}
                          min="0"
                          step="100"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#ECE8DE] text-xs text-[#1F2520] focus:outline-none focus:border-[#71856B]"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Clear Financial Summary */}
                <div className="space-y-2 text-xs sm:text-sm mb-5">
                  <div className="flex justify-between text-[#5A6358]">
                    <span>{t('common.subtotal') || 'Subtotal'}</span>
                    <span className="font-semibold text-[#1F2520]">{format(subtotal)}</span>
                  </div>

                  {promoDiscount > 0 && (
                    <div className="flex justify-between text-[#2E7D32]">
                      <span>{t('cart.savings_promo') || 'Promotion Discount'}</span>
                      <span>-{format(promoDiscount)}</span>
                    </div>
                  )}

                  {memberDiscount > 0 && (
                    <div className="flex justify-between text-[#2E7D32]">
                      <span>{t('cart.savings_member') || 'Member Discount'}</span>
                      <span>-{format(memberDiscount)}</span>
                    </div>
                  )}

                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-[#2E7D32]">
                      <span>{t('cart.savings_coupon') || 'Promo Code'}</span>
                      <span>-{format(couponDiscount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-[#5A6358]">
                    <span>{t('cart.tax_estimated', { percent: taxPercent }) || `Tax (${taxPercent}%)`}</span>
                    <span>{format(tax)}</span>
                  </div>

                  <div className="flex justify-between text-[#5A6358]">
                    <span>{t('cart.delivery_fee') || 'Delivery Fee'}</span>
                    <span className={effectiveShippingFee === 0 ? 'font-semibold text-[#2E7D32]' : 'font-semibold text-[#1F2520]'}>
                      {effectiveShippingFee === 0 ? (t('cart.complimentary') || 'Free') : format(effectiveShippingFee)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-3 mt-2 border-t border-dashed border-[#DAD6CC] text-base sm:text-lg font-bold text-[#1F2520]">
                    <span>{t('common.total') || 'Total'}</span>
                    <span>{format(effectiveTotal)}</span>
                  </div>
                </div>

                {/* Single Primary Checkout Action */}
                <button
                  type="submit"
                  disabled={isSubmitting || hasOutOfStockItems}
                  className="w-full py-3.5 px-6 rounded-full bg-[#1F2520] hover:bg-[#334135] text-white text-xs sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2 shadow-sm hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50"
                >
                  <Lock size={15} />
                  <span>
                    {isSubmitting
                      ? t('checkout.processing') || 'Processing Order...'
                      : paymentType === 'cash'
                        ? `Confirm Order (${format(effectiveTotal)})`
                        : `Continue to Payment (${format(effectiveTotal)})`}
                  </span>
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7A8578] mt-3">
                  <ShieldCheck size={13} className="text-[#71856B]" />
                  <span>Secure checkout with instant stock reservation</span>
                </div>
              </div>
            </aside>
          </div>
        </form>

        {/* ─── CLEAN PAYMENT SETTLEMENT MODAL (KHQR / CARD) ─── */}
        {activePaymentOrder && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-[1200] p-4 overflow-y-auto">
            <div className="w-full max-w-md p-6 sm:p-8 bg-white rounded-3xl border border-[#ECE8DE] shadow-2xl text-center animate-[modalPop_0.22s_ease-out]">
              {paymentVerified ? (
                <div className="py-6 space-y-3">
                  <div className="w-16 h-16 rounded-full bg-[#EEF2EB] text-[#2E7D32] flex items-center justify-center mx-auto">
                    <CheckCircle2 size={36} />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#1F2520]">
                    Payment Confirmed!
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6358]">
                    Finalizing order #{activePaymentOrder.invoice_number}...
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-left">
                      <span className="text-[11px] uppercase tracking-wider text-[#8C9388] font-medium block">
                        Invoice #{activePaymentOrder.invoice_number}
                      </span>
                      <h3 className="font-serif text-xl font-semibold text-[#1F2520]">
                        {paymentType === 'qr' ? 'Scan Bakong KHQR' : 'Card Settlement'}
                      </h3>
                    </div>

                    {paymentType === 'qr' && (
                      <div
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          paymentCountdown < 60
                            ? 'bg-red-50 text-[#C55A48]'
                            : 'bg-[#EEF2EB] text-[#435C40]'
                        }`}
                      >
                        <Clock size={12} />
                        <span>{formatCountdown(paymentCountdown)}</span>
                      </div>
                    )}
                  </div>

                  {paymentType === 'qr' && (
                    <div className="my-4">
                      <div className="inline-block p-4 bg-white rounded-2xl border-2 border-[#EEF2EB] shadow-xs">
                        <svg width="176" height="176" viewBox="0 0 100 100" aria-label="Bakong KHQR Code">
                          <rect width="100" height="100" fill="#FFFFFF" />
                          <path d="M10 10h25v25h-25z M15 15h15v15h-15z M18 18h9v9h-9z" fill="#71856B" />
                          <path d="M65 10h25v25h-25z M70 15h15v15h-15z M73 18h9v9h-9z" fill="#71856B" />
                          <path d="M10 65h25v25h-25z M15 70h15v15h-15z M18 73h9v9h-9z" fill="#71856B" />
                          <rect x="42" y="10" width="16" height="6" fill="#1F2520" />
                          <rect x="42" y="22" width="8" height="12" fill="#1F2520" />
                          <rect x="10" y="42" width="6" height="16" fill="#1F2520" />
                          <rect x="22" y="42" width="14" height="6" fill="#1F2520" />
                          <rect x="42" y="42" width="16" height="16" fill="#71856B" />
                          <rect x="65" y="42" width="10" height="6" fill="#1F2520" />
                          <rect x="80" y="42" width="10" height="16" fill="#1F2520" />
                          <rect x="42" y="65" width="8" height="14" fill="#1F2520" />
                          <rect x="56" y="70" width="12" height="6" fill="#1F2520" />
                          <rect x="42" y="84" width="22" height="6" fill="#1F2520" />
                          <rect x="70" y="65" width="20" height="8" fill="#1F2520" />
                          <rect x="75" y="80" width="15" height="10" fill="#1F2520" />
                        </svg>
                      </div>

                      <div className="mt-3">
                        <div className="text-xl font-bold text-[#1F2520]">
                          {format(activePaymentOrder.final_total || effectiveTotal)}
                        </div>
                        <div className="text-xs text-[#7A8578]">
                          ≈ {((activePaymentOrder.final_total || effectiveTotal) * (exchangeRate || 4100)).toLocaleString()} KHR
                        </div>
                      </div>

                      <p className="text-xs text-[#5A6358] mt-2 leading-relaxed">
                        Open ABA Mobile, Wing Bank, ACLEDA, or any Bakong app to scan and pay.
                      </p>
                    </div>
                  )}

                  {paymentType === 'card' && (
                    <div className="my-5 p-5 rounded-2xl bg-[#FAF9F5] border border-[#ECE8DE]">
                      <CreditCard size={30} className="text-[#71856B] mx-auto mb-2" />
                      <div className="text-sm font-semibold text-[#1F2520]">
                        {cardData.cardholderName || 'CARDHOLDER'}
                      </div>
                      <div className="text-xl font-bold text-[#1F2520] mt-2">
                        {format(activePaymentOrder.final_total || effectiveTotal)}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleVerifyPayment}
                    disabled={isVerifyingPayment || paymentCountdown === 0}
                    className="w-full py-3.5 px-6 rounded-full bg-[#1F2520] hover:bg-[#334135] text-white text-xs sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 mb-2.5"
                  >
                    <ShieldCheck size={16} />
                    <span>{isVerifyingPayment ? 'Verifying Payment...' : 'Confirm Payment'}</span>
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#8C9388]">
                    <Lock size={11} />
                    <span>Secured verification via ÉLIXIR BOTANIQUE</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
