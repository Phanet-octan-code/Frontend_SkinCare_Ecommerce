import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// TanStack Query Client with performance defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Context Providers
import { LanguageProvider } from './i18n/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

// Layout & Guards
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import ErrorBoundary from './components/feedback/ErrorBoundary';
import { attemptChunkRecoveryReload, clearChunkRecoveryFlag } from './utils/chunkRecovery';

// Public Storefront (HomePage statically imported for fastest First Contentful Paint)
import HomePage from './pages/HomePage';

function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      const mod = await importer();
      clearChunkRecoveryFlag();
      return mod;
    } catch (err) {
      if (attemptChunkRecoveryReload(err)) {
        return new Promise(() => {});
      }
      throw err;
    }
  });
}

// Lazy-loaded routes for optimal bundle splitting and performance
const ShopPage = lazyWithRetry(() => import('./pages/ShopPage'));
const BundlesPage = lazyWithRetry(() => import('./pages/BundlesPage'));
const ProductDetailPage = lazyWithRetry(() => import('./pages/ProductDetailPage'));
const CartPage = lazyWithRetry(() => import('./pages/CartPage'));
const CheckoutPage = lazyWithRetry(() => import('./pages/CheckoutPage'));
const OrderSuccessPage = lazyWithRetry(() => import('./pages/OrderSuccessPage'));
const OrderTrackingPage = lazyWithRetry(() => import('./pages/OrderTrackingPage'));
const AuthPage = lazyWithRetry(() => import('./pages/AuthPage'));
const GoogleCallbackPage = lazyWithRetry(() => import('./pages/GoogleCallbackPage'));
const ForgotPasswordPage = lazyWithRetry(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazyWithRetry(() => import('./pages/ResetPasswordPage'));

// Institutional & Content Pages
const AboutPage = lazyWithRetry(() => import('./pages/content/AboutPage'));
const BlogPage = lazyWithRetry(() => import('./pages/content/BlogPage'));
const ContactPage = lazyWithRetry(() => import('./pages/content/ContactPage'));
const FaqPage = lazyWithRetry(() => import('./pages/content/FaqPage'));
const ShippingPolicyPage = lazyWithRetry(() => import('./pages/content/ShippingPolicyPage'));
const ReturnsPolicyPage = lazyWithRetry(() => import('./pages/content/ReturnsPolicyPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/content/PrivacyPolicyPage'));
const TermsPage = lazyWithRetry(() => import('./pages/content/TermsPage'));

// Customer Account Pages (Protected)
const ProfilePage = lazyWithRetry(() => import('./pages/account/ProfilePage'));
const OrdersPage = lazyWithRetry(() => import('./pages/account/OrdersPage'));
const OrderDetailPage = lazyWithRetry(() => import('./pages/account/OrderDetailPage'));
const AddressesPage = lazyWithRetry(() => import('./pages/account/AddressesPage'));
const WishlistPage = lazyWithRetry(() => import('./pages/account/WishlistPage'));
const LoyaltyPage = lazyWithRetry(() => import('./pages/account/LoyaltyPage'));
const SubscriptionsPage = lazyWithRetry(() => import('./pages/account/SubscriptionsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Clean luxury suspense fallback
function RouteLoader() {
  return (
    <div
      className="w-full min-h-[60vh] flex flex-col items-center justify-center p-8"
      role="status"
      aria-live="polite"
      aria-label="Loading page content"
    >
      <div className="w-8 h-8 rounded-full border-2 border-[#ECE8DE] border-t-[#71856B] animate-spin mb-3" />
      <span className="font-serif text-[11px] tracking-[0.2em] uppercase text-[#8C9388]">
        Élixir Botanique
      </span>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <LanguageProvider>
          <ToastProvider>
            <CurrencyProvider>
              <AuthProvider>
                <CartProvider>
                  <ErrorBoundary>
                    <Suspense fallback={<RouteLoader />}>
                      <Routes>
                      <Route element={<AppLayout />}>
                      {/* Public Storefront Routes */}
                      <Route path="/" element={<HomePage />} />
                      <Route path="/shop" element={<ShopPage />} />
                      <Route path="/bundles" element={<BundlesPage />} />
                      <Route path="/products/:slug" element={<ProductDetailPage />} />
                      <Route path="/product/:slug" element={<ProductDetailPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route path="/order-success" element={<OrderSuccessPage />} />
                      <Route path="/track" element={<OrderTrackingPage />} />

                      {/* Institutional & Policy Pages */}
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/blog" element={<BlogPage />} />
                      <Route path="/journal" element={<Navigate to="/blog" replace />} />
                      <Route path="/categories" element={<Navigate to="/shop" replace />} />
                      <Route path="/brands" element={<Navigate to="/shop?filter=brands" replace />} />
                      <Route path="/offers" element={<Navigate to="/shop?promotion=1" replace />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/faq" element={<FaqPage />} />
                      <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
                      <Route path="/shipping" element={<Navigate to="/shipping-policy" replace />} />
                      <Route path="/returns-policy" element={<ReturnsPolicyPage />} />
                      <Route path="/returns" element={<Navigate to="/returns-policy" replace />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                      <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />

                  {/* Customer Authentication Routes */}
                  <Route path="/login" element={<AuthPage initialMode="login" />} />
                  <Route path="/register" element={<AuthPage initialMode="register" />} />
                  <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  {/* Customer Wishlist (Protected) */}
                  <Route
                    path="/wishlist"
                    element={
                      <ProtectedRoute>
                        <WishlistPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Customer Account Routes (Protected) */}
                  <Route path="/account" element={<Navigate to="/account/profile" replace />} />
                  <Route path="/account/wishlist" element={<Navigate to="/wishlist" replace />} />

                  <Route
                    path="/account/profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/orders"
                    element={
                      <ProtectedRoute>
                        <OrdersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/orders/:id"
                    element={
                      <ProtectedRoute>
                        <OrderDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/addresses"
                    element={
                      <ProtectedRoute>
                        <AddressesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/loyalty"
                    element={
                      <ProtectedRoute>
                        <LoyaltyPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/subscriptions"
                    element={
                      <ProtectedRoute>
                        <SubscriptionsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* 404 Fallback */}
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </CartProvider>
      </AuthProvider>
        </CurrencyProvider>
      </ToastProvider>
    </LanguageProvider>
  </BrowserRouter>
</QueryClientProvider>
  );
}
