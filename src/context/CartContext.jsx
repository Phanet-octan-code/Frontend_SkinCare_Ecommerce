import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useToast } from './ToastContext';
import { useCurrency } from './CurrencyContext';
import { useAuth } from './AuthContext';
import cartService from '../services/cartService';

const CartContext = createContext(null);

const STORAGE_KEY = 'skincare_guest_cart';
const COUPON_STORAGE_KEY = 'skincare_applied_coupon';

const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

function getCartItemKey(item) {
  const isBundle = Boolean(item?.bundle_id || item?.is_bundle);
  const id = isBundle ? item.bundle_id : (item.product_id || item.id);
  return `${isBundle ? 'b' : 'p'}:${id}`;
}

function buildCartSignature(cartItems, couponCode = '') {
  const itemsKey = (cartItems || [])
    .map((item) => `${getCartItemKey(item)}:${Math.max(1, Number(item.qty) || 1)}`)
    .join('|');
  return `${itemsKey}::${(couponCode || '').trim().toUpperCase()}`;
}

/**
 * Compute immediate synchronous pricing from cart items and the latest known server rates
 * so quantity changes never briefly show stale previous-quantity totals.
 */
function calculateOptimisticSummary({ items, lastQuote, appliedCouponCode, customer, deliveryThreshold, standardShipping }) {
  const quoteItemsMap = new Map();
  if (Array.isArray(lastQuote?.items)) {
    for (const qItem of lastQuote.items) {
      quoteItemsMap.set(getCartItemKey(qItem), qItem);
    }
  }

  let memberRate = Number(customer?.membership_discount_percentage ?? 0);
  if (!memberRate && Number(lastQuote?.member_discount) > 0 && Number(lastQuote?.subtotal) > 0) {
    const base = Math.max(0.01, Number(lastQuote.subtotal) - Number(lastQuote.promo_discount || 0));
    memberRate = roundMoney((Number(lastQuote.member_discount) / base) * 100);
  }

  let subtotal = 0;
  let promoDiscount = 0;
  let memberDiscount = 0;

  for (const item of items) {
    const qty = Math.max(1, Number(item.qty) || 1);
    const prevQuoted = quoteItemsMap.get(getCartItemKey(item));
    const unitPrice = prevQuoted
      ? Number(prevQuoted.unit_price)
      : Number(item.product?.sale_price ?? item.product?.final_price ?? item.product?.price ?? 0);

    const lineSubtotal = unitPrice * qty;
    subtotal += lineSubtotal;

    let perUnitPromo = 0;
    if (prevQuoted && Number(prevQuoted.qty) > 0) {
      perUnitPromo = Number(prevQuoted.promo_discount || 0) / Number(prevQuoted.qty);
    } else if (
      !item.bundle_id &&
      !item.is_bundle &&
      Number(item.product?.sale_price) > Number(item.product?.final_price)
    ) {
      perUnitPromo = Number(item.product.sale_price) - Number(item.product.final_price);
    }

    const linePromo = Math.min(lineSubtotal, perUnitPromo * qty);
    const lineMember = memberRate > 0 ? (lineSubtotal - linePromo) * (memberRate / 100) : 0;

    promoDiscount += linePromo;
    memberDiscount += lineMember;
  }

  subtotal = roundMoney(subtotal);
  promoDiscount = roundMoney(promoDiscount);
  memberDiscount = roundMoney(memberDiscount);

  let couponDiscount = 0;
  const activeCoupon = lastQuote?.applied_coupon;
  if (appliedCouponCode && activeCoupon) {
    const couponVal = Number(activeCoupon.value ?? 0);
    if (activeCoupon.type === 'percentage') {
      couponDiscount = roundMoney(subtotal * (couponVal / 100));
    } else if (activeCoupon.type === 'fixed') {
      couponDiscount = roundMoney(Math.min(subtotal, couponVal));
    }
  }

  const extraDiscounts = roundMoney(
    Number(lastQuote?.referral_discount || 0) + Number(lastQuote?.loyalty_points_discount || 0)
  );
  const totalDiscount = roundMoney(promoDiscount + memberDiscount + couponDiscount + extraDiscounts);

  const taxPercent = Number(lastQuote?.tax_percent ?? 5.0);
  const netTaxable = Math.max(0, subtotal - totalDiscount);
  const tax = roundMoney(netTaxable * (taxPercent / 100));

  const threshold = Number(lastQuote?.free_shipping_threshold ?? deliveryThreshold ?? 50.0);
  const stdFee = Number(lastQuote?.shipping_zone?.standard_fee ?? standardShipping ?? 3.0);
  const isPlatinum = (customer?.membership_level || '').toLowerCase() === 'platinum';
  const isFreeShipCoupon = Boolean(appliedCouponCode && activeCoupon?.type === 'shipping');
  const isFreeShipping =
    netTaxable === 0 || isPlatinum || isFreeShipCoupon || (threshold > 0 && netTaxable >= threshold);
  const shippingFee = subtotal === 0 ? 0 : isFreeShipping ? 0 : stdFee;

  return {
    subtotal,
    promoDiscount,
    memberDiscount,
    couponDiscount,
    totalDiscount,
    tax,
    taxPercent,
    shippingFee,
    total: roundMoney(netTaxable + tax + shippingFee),
  };
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [appliedCouponCode, setAppliedCouponCode] = useState(() => {
    try {
      return localStorage.getItem(COUPON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [serverQuoteState, setServerQuoteState] = useState({ signature: null, data: null });
  const serverQuote = items.length > 0 ? serverQuoteState.data : null;
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const { showToast } = useToast();
  const { isAuthenticated, customer } = useAuth();
  const { deliveryThreshold, standardShipping } = useCurrency();
  const quoteDebounceRef = useRef(null);
  const quoteAbortRef = useRef(null);

  // Persist items to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota exceptions
    }
  }, [items]);

  // Persist applied coupon code to localStorage
  useEffect(() => {
    try {
      if (appliedCouponCode) {
        localStorage.setItem(COUPON_STORAGE_KEY, appliedCouponCode);
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [appliedCouponCode]);

  // Authoritative real-time quote calculation with Laravel backend (with cancellation)
  const fetchAuthoritativeQuote = useCallback(
    async (itemsToQuote, couponToApply) => {
      if (quoteAbortRef.current) {
        quoteAbortRef.current.abort();
        quoteAbortRef.current = null;
      }

      if (!itemsToQuote || itemsToQuote.length === 0) {
        setServerQuoteState({ signature: null, data: null });
        setQuoteError(null);
        setIsQuoteLoading(false);
        return null;
      }

      const controller = new AbortController();
      quoteAbortRef.current = controller;
      const targetSignature = buildCartSignature(itemsToQuote, couponToApply);

      setIsQuoteLoading(true);
      try {
        const res = await cartService.getQuote(
          itemsToQuote,
          couponToApply || null,
          0,
          null,
          null,
          null,
          null,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) {
          return null;
        }
        if (res?.success && res?.data) {
          setServerQuoteState({ signature: targetSignature, data: res.data });
          setQuoteError(null);
          return res.data;
        }
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError') {
          return null;
        }
        const message = err.response?.data?.message || err.message || 'Could not validate cart quote.';
        setQuoteError(message);
        if (couponToApply) {
          setAppliedCouponCode('');
          showToast(message, 'warning');
        }
      } finally {
        if (quoteAbortRef.current === controller) {
          quoteAbortRef.current = null;
          setIsQuoteLoading(false);
        }
      }
      return null;
    },
    [showToast]
  );

  // Fast debounced quote synchronization when cart items or coupon change
  useEffect(() => {
    if (quoteDebounceRef.current) {
      clearTimeout(quoteDebounceRef.current);
    }

    if (items.length === 0) {
      if (quoteAbortRef.current) {
        quoteAbortRef.current.abort();
        quoteAbortRef.current = null;
      }
      return;
    }

    quoteDebounceRef.current = setTimeout(() => {
      fetchAuthoritativeQuote(items, appliedCouponCode);
    }, 100);

    return () => {
      if (quoteDebounceRef.current) {
        clearTimeout(quoteDebounceRef.current);
      }
    };
  }, [items, appliedCouponCode, fetchAuthoritativeQuote]);

  useEffect(() => {
    return () => {
      if (quoteAbortRef.current) {
        quoteAbortRef.current.abort();
      }
    };
  }, []);

  // Merge guest cart to server cart upon login
  useEffect(() => {
    const handleLoginSync = async () => {
      const token = localStorage.getItem('skincare_customer_token');
      if (token && items.length > 0) {
        try {
          await cartService.syncCart(items);
        } catch {
          // Gracefully continue
        }
      }
    };

    window.addEventListener('skincare:auth-login', handleLoginSync);
    return () => window.removeEventListener('skincare:auth-login', handleLoginSync);
  }, [items]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const addToCart = useCallback(
    (product, qty = 1, options = {}) => {
      if (!isAuthenticated) {
        showToast('Please sign in or register an account to add items to your cart.', 'warning');
        return false;
      }

      const quantityToAdd = Math.max(1, Number(qty) || 1);

      setItems((prevItems) => {
        const existingIndex = prevItems.findIndex((item) => item.product_id === product.id);

        if (existingIndex > -1) {
          const updated = [...prevItems];
          const newQty = updated[existingIndex].qty + quantityToAdd;
          updated[existingIndex] = {
            ...updated[existingIndex],
            qty: newQty,
          };
          return updated;
        } else {
          return [
            ...prevItems,
            {
              product_id: product.id,
              qty: quantityToAdd,
              product: {
                id: product.id,
                name: product.name,
                barcode: product.barcode,
                slug: product.slug,
                price: Number(product.price ?? product.sale_price ?? 0),
                sale_price: Number(product.sale_price ?? product.price ?? 0),
                final_price: Number(product.final_price ?? product.sale_price ?? product.price ?? 0),
                image_url: product.image_url,
                category_name: product.category?.name || product.category_name || 'Skincare',
                stock: product.stock ?? product.qty ?? 999,
              },
            },
          ];
        }
      });

      const message = quantityToAdd > 1
        ? `Added ${quantityToAdd} × "${product.name}" to your bag`
        : `Added "${product.name}" to your bag`;
      showToast(message, 'success');

      // Only open cart drawer if explicitly requested (e.g. via direct options)
      if (options?.openDrawer) {
        setIsCartOpen(true);
      }
    },
    [showToast, isAuthenticated]
  );

  const addBundleToCart = useCallback(
    (bundle, qty = 1, options = {}) => {
      if (!isAuthenticated) {
        showToast('Please sign in or register an account to add sets to your cart.', 'warning');
        return;
      }

      const quantityToAdd = Math.max(1, Number(qty) || 1);

      setItems((prevItems) => {
        const existingIndex = prevItems.findIndex((item) => item.bundle_id === bundle.id);

        if (existingIndex > -1) {
          const updated = [...prevItems];
          const newQty = updated[existingIndex].qty + quantityToAdd;
          updated[existingIndex] = {
            ...updated[existingIndex],
            qty: newQty,
          };
          return updated;
        } else {
          return [
            ...prevItems,
            {
              bundle_id: bundle.id,
              product_id: null,
              is_bundle: true,
              qty: quantityToAdd,
              product: {
                id: bundle.id,
                name: bundle.name,
                price: Number(bundle.price),
                sale_price: Number(bundle.price),
                final_price: Number(bundle.price),
                image_url: bundle.image_url,
                category_name: bundle.type === 'gift_set' ? 'Luxury Gift Set' : 'Routine Bundle',
                stock: bundle.available_qty ?? 999,
              },
            },
          ];
        }
      });

      showToast(`Added "${bundle.name}" to your bag`, 'success');
      if (options?.openDrawer) {
        setIsCartOpen(true);
      }
    },
    [showToast, isAuthenticated]
  );

  const updateQty = useCallback((id, qty, isBundle = false) => {
    const targetQty = Number(qty);
    if (targetQty <= 0) {
      setItems((prev) => prev.filter((item) => (isBundle ? item.bundle_id !== id : item.product_id !== id)));
    } else {
      setItems((prev) =>
        prev.map((item) => {
          const match = isBundle ? item.bundle_id === id : item.product_id === id;
          return match ? { ...item, qty: targetQty } : item;
        })
      );
    }
  }, []);

  const removeFromCart = useCallback(
    (id, isBundle = false) => {
      setItems((prev) => prev.filter((item) => (isBundle ? item.bundle_id !== id : item.product_id !== id)));
      showToast('Item removed from cart', 'info');
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    if (quoteAbortRef.current) {
      quoteAbortRef.current.abort();
      quoteAbortRef.current = null;
    }
    setItems([]);
    setAppliedCouponCode('');
    setServerQuoteState({ signature: null, data: null });
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(COUPON_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const applyCoupon = useCallback(
    async (code) => {
      const cleanCode = (code || '').trim().toUpperCase();
      if (!cleanCode) {
        showToast('Please enter a promo or coupon code', 'warning');
        return false;
      }

      if (quoteAbortRef.current) {
        quoteAbortRef.current.abort();
      }
      const controller = new AbortController();
      quoteAbortRef.current = controller;
      const targetSignature = buildCartSignature(items, cleanCode);

      setIsQuoteLoading(true);
      try {
        const quote = await cartService.getQuote(items, cleanCode, 0, null, null, null, null, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) {
          return false;
        }
        if (quote?.success && quote?.data) {
          setServerQuoteState({ signature: targetSignature, data: quote.data });
          setAppliedCouponCode(cleanCode);
          setQuoteError(null);
          showToast(`Coupon "${cleanCode}" applied successfully!`, 'success');
          return true;
        }
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError') {
          return false;
        }
        const msg = err.response?.data?.message || `Coupon "${cleanCode}" is invalid or expired.`;
        showToast(msg, 'error');
        setQuoteError(msg);
        return false;
      } finally {
        if (quoteAbortRef.current === controller) {
          quoteAbortRef.current = null;
          setIsQuoteLoading(false);
        }
      }
    },
    [items, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCouponCode('');
    setQuoteError(null);
    showToast('Coupon removed', 'info');
    fetchAuthoritativeQuote(items, null);
  }, [items, fetchAuthoritativeQuote, showToast]);

  // Dynamic summary computation: use authoritative server quote when synced to current cart,
  // and immediately recompute optimistic totals on quantity changes to eliminate UI lag.
  const totalItemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.qty, 0);
  }, [items]);

  const currentCartSignature = useMemo(
    () => buildCartSignature(items, appliedCouponCode),
    [items, appliedCouponCode]
  );

  const isQuoteSynced = Boolean(serverQuote && serverQuoteState.signature === currentCartSignature);

  const optimisticSummary = useMemo(
    () =>
      calculateOptimisticSummary({
        items,
        lastQuote: serverQuote,
        appliedCouponCode,
        customer,
        deliveryThreshold,
        standardShipping,
      }),
    [items, serverQuote, appliedCouponCode, customer, deliveryThreshold, standardShipping]
  );

  const subtotal = isQuoteSynced && serverQuote?.subtotal !== undefined
    ? Number(serverQuote.subtotal)
    : optimisticSummary.subtotal;

  const promoDiscount = isQuoteSynced && serverQuote?.promo_discount !== undefined
    ? Number(serverQuote.promo_discount)
    : optimisticSummary.promoDiscount;

  const memberDiscount = isQuoteSynced && serverQuote?.member_discount !== undefined
    ? Number(serverQuote.member_discount)
    : optimisticSummary.memberDiscount;

  const couponDiscount = isQuoteSynced && serverQuote?.coupon_discount !== undefined
    ? Number(serverQuote.coupon_discount)
    : optimisticSummary.couponDiscount;

  const totalDiscount = isQuoteSynced && serverQuote?.total_discount !== undefined
    ? Number(serverQuote.total_discount)
    : optimisticSummary.totalDiscount;

  const taxPercent = Number(serverQuote?.tax_percent ?? optimisticSummary.taxPercent);

  const tax = isQuoteSynced && serverQuote?.tax !== undefined
    ? Number(serverQuote.tax)
    : optimisticSummary.tax;

  const shippingFee = isQuoteSynced && serverQuote?.shipping_fee !== undefined
    ? Number(serverQuote.shipping_fee)
    : optimisticSummary.shippingFee;

  const total = isQuoteSynced && serverQuote?.final_total !== undefined
    ? Number(serverQuote.final_total)
    : optimisticSummary.total;

  const freeShippingDifference = useMemo(() => {
    const threshold = serverQuote?.free_shipping_threshold ?? deliveryThreshold ?? 50.0;
    return Math.max(0, threshold - Math.max(0, subtotal - totalDiscount));
  }, [serverQuote, deliveryThreshold, subtotal, totalDiscount]);

  const freeShippingProgress = useMemo(() => {
    const threshold = serverQuote?.free_shipping_threshold ?? deliveryThreshold ?? 50.0;
    if (threshold <= 0) return 100;
    const net = Math.max(0, subtotal - totalDiscount);
    return Math.min(100, Math.round((net / threshold) * 100));
  }, [serverQuote, deliveryThreshold, subtotal, totalDiscount]);

  // Out of stock validation checking against latest Laravel POS database
  const outOfStockItems = useMemo(() => {
    if (!serverQuote?.items) return [];
    return serverQuote.items.filter((it) => it.in_stock === false || it.available_qty < it.qty);
  }, [serverQuote]);

  const hasOutOfStockItems = outOfStockItems.length > 0;

  return (
    <CartContext.Provider
      value={{
        items,
        totalItemCount,
        subtotal,
        promoDiscount,
        memberDiscount,
        couponDiscount,
        totalDiscount,
        tax,
        taxPercent,
        shippingFee,
        total,
        freeShippingDifference,
        freeShippingProgress,
        appliedCoupon: serverQuote?.applied_coupon || (appliedCouponCode ? { code: appliedCouponCode } : null),
        appliedCouponCode,
        serverQuote,
        isQuoteLoading,
        quoteError,
        outOfStockItems,
        hasOutOfStockItems,
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        addToCart,
        addBundleToCart,
        updateQty,
        removeFromCart,
        clearCart,
        applyCoupon,
        removeCoupon,
        refreshQuote: () => fetchAuthoritativeQuote(items, appliedCouponCode),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;
