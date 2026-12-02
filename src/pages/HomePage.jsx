import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import catalogService from '../services/catalogService';
import storeService from '../services/storeService';
import { useToast } from '../context/ToastContext';
import { useTranslation } from '../i18n/LanguageContext';
import CategoryCard from '../components/product/CategoryCard';
import ProductCard from '../components/product/ProductCard';
import { ProductGridSkeleton } from '../components/feedback/LoadingSkeleton';
import { handleImageError } from '../utils/imageUrl';
import heroCampaignImg from '../assets/hero/hero-campaign.jpg';
import heroSlide3 from '../assets/hero/hero-products-showcase.jpg';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Truck,
  CheckCircle2,
  X,
  Mail,
  Beaker,
  Award,
  Leaf,
  Droplets,
  Sparkles,
} from 'lucide-react';

export default function HomePage() {
  const { showToast } = useToast();
  const { t } = useTranslation();

  // Initial cached data for instantaneous 0ms first render
  const cachedBestsellers = catalogService.getInitialBestsellers(10);
  const cachedNewArrivals = catalogService.getInitialNewArrivals(10);
  const cachedCategories = catalogService.getInitialCategories();
  const cachedPromotions = catalogService.getInitialPromotions();
  const cachedProducts = catalogService.getInitialProducts({ per_page: 12 });

  const [bestsellers, setBestsellers] = useState(() => (Array.isArray(cachedBestsellers?.data) ? cachedBestsellers.data : []));
  const [newArrivals, setNewArrivals] = useState(() => (Array.isArray(cachedNewArrivals?.data) ? cachedNewArrivals.data : []));
  const [categories, setCategories] = useState(() => (Array.isArray(cachedCategories?.data) ? cachedCategories.data : []));
  const [promotions, setPromotions] = useState(() => {
    if (Array.isArray(cachedPromotions?.data)) {
      const now = new Date();
      return cachedPromotions.data.filter((p) => !p.end_date || new Date(p.end_date) >= now);
    }
    return [];
  });
  const [catalogProducts, setCatalogProducts] = useState(() => (Array.isArray(cachedProducts?.data) ? cachedProducts.data : []));
  const [loadingBestsellers, setLoadingBestsellers] = useState(() => !cachedBestsellers?.data?.length && !cachedProducts?.data?.length);
  const [loadingNewArrivals, setLoadingNewArrivals] = useState(() => !cachedNewArrivals?.data?.length && !cachedProducts?.data?.length);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState(null); // 'success' | 'error' | null
  const [newsletterMessage, setNewsletterMessage] = useState('');

  // Load all homepage data progressively from live Laravel APIs without blocking UI
  const loadData = useCallback(() => {

    // 1. Fetch bestsellers fast & hydrate immediately (independent stream)
    catalogService.getBestsellers(10)
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          setBestsellers(res.data);
        }
      })
      .catch((err) => {
        console.warn('Bestsellers load failed:', err?.message);
      })
      .finally(() => {
        setLoadingBestsellers(false);
      });

    // 2. Fetch new arrivals fast & hydrate immediately (independent stream)
    catalogService.getNewArrivals(10)
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          setNewArrivals(res.data);
        }
      })
      .catch((err) => {
        console.warn('New arrivals load failed:', err?.message);
      })
      .finally(() => {
        setLoadingNewArrivals(false);
      });

    // 3. Fetch general catalog products & fill gaps if needed
    catalogService.getProducts({ per_page: 12 })
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          setCatalogProducts(res.data);
          setBestsellers((prev) => (prev.length > 0 ? prev : res.data.slice(0, 8)));
          setNewArrivals((prev) => (prev.length > 0 ? prev : res.data.slice(0, 8)));
        }
      })
      .catch((err) => {
        console.warn('Catalog load failed:', err?.message);
      })
      .finally(() => {
        setLoadingBestsellers(false);
        setLoadingNewArrivals(false);
      });

    // 4. Fetch bootstrap (settings, categories, promotions) in parallel
    storeService.getBootstrap()
      .then((res) => {
        if (res?.data) {
          const bData = res.data;
          if (Array.isArray(bData.categories) && bData.categories.length > 0) {
            setCategories(bData.categories);
          }
          if (Array.isArray(bData.promotions)) {
            const now = new Date();
            const activePromos = bData.promotions.filter((p) => !p.end_date || new Date(p.end_date) >= now);
            setPromotions(activePromos);
          }
          if (Array.isArray(bData.bestsellers) && bData.bestsellers.length > 0) {
            setBestsellers(bData.bestsellers);
            setLoadingBestsellers(false);
          }
          if (Array.isArray(bData.new_arrivals) && bData.new_arrivals.length > 0) {
            setNewArrivals(bData.new_arrivals);
            setLoadingNewArrivals(false);
          }
        }
      })
      .catch(() => {
        // Resilient fallback if bootstrap endpoint is slow or unreachable
        catalogService.getCategories().then((res) => res?.data && setCategories(res.data)).catch(() => {});
        catalogService.getPromotions().then((res) => res?.data && setPromotions(res.data)).catch(() => {});
      });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Clean customer-facing categories: strictly eliminate test / bulk categories, show ALL active categories in logical skincare regimen order
  const cleanCategories = useMemo(() => {
    const filtered = categories.filter((c) => {
      const upper = (c.name || '').toUpperCase();
      return (
        !upper.includes('TEST') &&
        !upper.includes('BULK') &&
        !upper.includes('DEMO') &&
        !upper.includes('SAMPLE')
      );
    });

    const categoryOrder = [
      'cleanse',
      'toner',
      'exfoli',
      'serum',
      'eye',
      'moistur',
      'mask',
      'sun',
    ];

    const sortFn = (a, b) => {
      const aLower = (a.name || '').toLowerCase();
      const bLower = (b.name || '').toLowerCase();
      const aIdx = categoryOrder.findIndex((k) => aLower.includes(k));
      const bIdx = categoryOrder.findIndex((k) => bLower.includes(k));
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return (a.name || '').localeCompare(b.name || '');
    };

    if (filtered.length > 0) {
      return [...filtered].sort(sortFn);
    }

    const defaults = [
      { id: 1, name: 'Cleansers & Washes', products_count: 3, subtitle: 'Gentle pH Balancing' },
      { id: 2, name: 'Toners & Essences', products_count: 2, subtitle: 'Hydrating Infusion' },
      { id: 6, name: 'Exfoliants & Peels', products_count: 1, subtitle: 'Gentle Dermal Resurfacing' },
      { id: 3, name: 'Serums & Ampoules', products_count: 2, subtitle: 'Concentrated Actives' },
      { id: 7, name: 'Eye & Lip Care', products_count: 1, subtitle: 'Micro-Vascular Hydration' },
      { id: 4, name: 'Moisturizers & Creams', products_count: 2, subtitle: 'Barrier Fortification' },
      { id: 8, name: 'Masks & Treatments', products_count: 1, subtitle: 'Intensive Dermal Care' },
      { id: 5, name: 'Sunscreens & UV Shields', products_count: 1, subtitle: 'Broad Spectrum Defense' },
    ];
    return defaults;
  }, [categories]);

  // Real products loaded from live backend
  const displayBestsellers = useMemo(() => {
    if (Array.isArray(bestsellers) && bestsellers.length > 0) return bestsellers;
    if (Array.isArray(catalogProducts) && catalogProducts.length > 0) return catalogProducts;
    return [];
  }, [bestsellers, catalogProducts]);

  const displayNewArrivals = useMemo(() => {
    if (Array.isArray(newArrivals) && newArrivals.length > 0) return newArrivals;
    if (Array.isArray(catalogProducts) && catalogProducts.length > 0) return catalogProducts;
    return [];
  }, [newArrivals, catalogProducts]);

  // Category Carousel Horizontal Scroll State and Handlers
  const categoryScrollRef = useRef(null);
  const [canScrollCatLeft, setCanScrollCatLeft] = useState(false);
  const [canScrollCatRight, setCanScrollCatRight] = useState(true);

  const checkCategoryScroll = useCallback(() => {
    if (!categoryScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = categoryScrollRef.current;
    setCanScrollCatLeft(scrollLeft > 8);
    setCanScrollCatRight(scrollLeft < scrollWidth - clientWidth - 8);
  }, []);

  useEffect(() => {
    const timer = setTimeout(checkCategoryScroll, 100);
    window.addEventListener('resize', checkCategoryScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkCategoryScroll);
    };
  }, [checkCategoryScroll, cleanCategories]);

  const scrollCategories = (direction) => {
    if (!categoryScrollRef.current) return;
    const scrollAmount = 300;
    categoryScrollRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
    setTimeout(checkCategoryScroll, 350);
  };

  // Product Row Scroll States and Handlers (Single Row Scroll Forward)
  const bestsellerScrollRef = useRef(null);
  const [canScrollBestLeft, setCanScrollBestLeft] = useState(false);
  const [canScrollBestRight, setCanScrollBestRight] = useState(true);

  const checkBestsellerScroll = useCallback(() => {
    if (!bestsellerScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = bestsellerScrollRef.current;
    setCanScrollBestLeft(scrollLeft > 8);
    setCanScrollBestRight(scrollLeft < scrollWidth - clientWidth - 8);
  }, []);

  const scrollBestsellers = (direction) => {
    if (!bestsellerScrollRef.current) return;
    const scrollAmount = Math.max(280, bestsellerScrollRef.current.clientWidth * 0.75);
    bestsellerScrollRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
    setTimeout(checkBestsellerScroll, 350);
  };

  const newArrivalsScrollRef = useRef(null);
  const [canScrollNewLeft, setCanScrollNewLeft] = useState(false);
  const [canScrollNewRight, setCanScrollNewRight] = useState(true);

  const checkNewArrivalsScroll = useCallback(() => {
    if (!newArrivalsScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = newArrivalsScrollRef.current;
    setCanScrollNewLeft(scrollLeft > 8);
    setCanScrollNewRight(scrollLeft < scrollWidth - clientWidth - 8);
  }, []);

  const scrollNewArrivals = (direction) => {
    if (!newArrivalsScrollRef.current) return;
    const scrollAmount = Math.max(280, newArrivalsScrollRef.current.clientWidth * 0.75);
    newArrivalsScrollRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
    setTimeout(checkNewArrivalsScroll, 350);
  };



  // Newsletter submission handler
  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    setNewsletterStatus(null);
    setNewsletterMessage('');

    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      setNewsletterStatus('error');
      setNewsletterMessage('Please enter a valid email address.');
      return;
    }

    setNewsletterStatus('success');
    setNewsletterMessage('Welcome to the Élixir Journal. Your VIP confirmation has been recorded.');
    showToast('Subscribed to clinical newsletter!', 'success');
    setNewsletterEmail('');
  };

  const heroRef = useRef(null);

  const handleHeroMouseMove = useCallback((e) => {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const clampedX = Math.max(-0.5, Math.min(0.5, x));
    const clampedY = Math.max(-0.5, Math.min(0.5, y));

    heroRef.current.style.setProperty('--mouse-x', clampedX.toFixed(4));
    heroRef.current.style.setProperty('--mouse-y', clampedY.toFixed(4));
    heroRef.current.style.setProperty('--rot-x', `${(clampedY * -14).toFixed(2)}deg`);
    heroRef.current.style.setProperty('--rot-y', `${(clampedX * 16).toFixed(2)}deg`);
    heroRef.current.style.setProperty('--rot-z', `${(clampedX * -2).toFixed(2)}deg`);
  }, []);

  const handleHeroMouseLeave = useCallback(() => {
    if (!heroRef.current) return;
    heroRef.current.style.setProperty('--mouse-x', '0');
    heroRef.current.style.setProperty('--mouse-y', '0');
    heroRef.current.style.setProperty('--rot-x', '0deg');
    heroRef.current.style.setProperty('--rot-y', '0deg');
    heroRef.current.style.setProperty('--rot-z', '0deg');
  }, []);

  const heroData = useMemo(() => ({
    badge: t('hero.badge') || '100% PURE ACTIVES • CLINICAL DISPENSARY',
    titlePart1: t('hero.title_part1') || 'Triple Active Hydration',
    titlePart2: t('hero.title_part2') || 'Pure Botanicals & Dermal Renewal',
    subtitle: t('hero.subtitle') || 'A clinical master ritual featuring gentle pH 5.5 Cleanser, concentrated Hydrating Serum dropper, and deep moisture barrier cream formulated for 24-hour cellular replenishment.',
    ctaPrimary: t('hero.cta_primary') || 'Shop The Ritual',
    ctaSecondary: t('hero.cta_secondary') || 'Clinical Consultation',
    features: [
      t('hero.feature_hydration') || 'Deep Hydration',
      t('hero.feature_barrier') || 'Barrier Fortification',
      t('hero.feature_ph') || 'pH 5.5 Balanced',
    ],
  }), [t]);

  return (
    <div className="bg-[#FAF9F5] text-[var(--color-text-main)]">
      {/* ─── SECTION 3: HERO BANNER (CLEAN BOTANICAL & CLINICAL LUXURY WITH 3D DEPTH) ─── */}
      <section
        ref={heroRef}
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative bg-[#FAF9F5] py-10 sm:py-14 md:py-18 lg:py-20 overflow-hidden select-none"
      >
        {/* Ambient Floating Atmospheric Glow Elements */}
        <div className="absolute top-[-10%] left-[5%] w-96 h-96 rounded-full bg-emerald-200/20 blur-[100px] pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[30%] w-[500px] h-[500px] rounded-full bg-amber-100/30 blur-[120px] pointer-events-none" />
        <div className="absolute top-[20%] right-[-5%] w-[600px] h-[600px] rounded-full bg-teal-100/25 blur-[130px] pointer-events-none" />

        <div className="container relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-center justify-between">
            {/* Left Column: Eyebrow, 2-line Heading, Subtitle, Benefits, CTA Buttons */}
            <div className="lg:col-span-7 xl:col-span-6 max-w-xl lg:max-w-2xl flex flex-col items-start text-left hero-text-3d-depth">
              {/* Luxury Clinical Eyebrow Badge with Living Active Pulse */}
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 mb-4 sm:mb-5 rounded-full bg-white/85 backdrop-blur-md border border-[#71856B]/25 text-[#2E422C] text-[10px] sm:text-[11px] font-bold tracking-[0.16em] uppercase shadow-xs transition-transform duration-300 hover:scale-105 select-none">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#5ED4AC] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#388E3C]"></span>
                </span>
                <Leaf size={12} className="text-[#388E3C] shrink-0" />
                <span>{heroData.badge}</span>
              </div>

              {/* Main Heading in Fredoka Font with 3D Depth & Vibrant Botanical Liquid Shimmer */}
              <h1 className="font-fredoka font-semibold text-3xl sm:text-4xl md:text-[3.1rem] lg:text-[3.7rem] xl:text-[4.15rem] text-[#1F2520] leading-[1.08] tracking-[-0.01em] mb-4 sm:mb-5 filter drop-shadow-[0_2px_8px_rgba(31,37,32,0.06)]">
                <span className="block transform transition-transform duration-300 hover:translate-x-1">{heroData.titlePart1}</span>
                <span className="block font-medium tracking-normal animate-text-vibrant mt-1 sm:mt-2">
                  {heroData.titlePart2}
                </span>
              </h1>

              {/* Clean Luxury Editorial Description Subtitle */}
              <p className="text-xs sm:text-sm md:text-[15px] text-[#556053] font-normal leading-relaxed max-w-xl mb-6 sm:mb-7">
                {heroData.subtitle}
              </p>

              {/* Key Benefits Pill Row */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-7 sm:mb-8">
                {heroData.features.map((feat, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#3E4A3B] text-[11px] sm:text-xs font-semibold border border-[#ECE8DE] shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-[#71856B]/50 cursor-default"
                  >
                    <CheckCircle2 size={13} className="text-[#388E3C] shrink-0" />
                    <span>{feat}</span>
                  </span>
                ))}
              </div>

              {/* CTA Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4 w-full sm:w-auto mb-7 sm:mb-9">
                <Link
                  to="/shop"
                  className="hero-cta-ritual inline-flex items-center justify-center gap-2.5 px-8 py-3.5 sm:py-4 rounded-full text-xs font-bold tracking-wider uppercase no-underline group cursor-pointer"
                >
                  <span>{heroData.ctaPrimary}</span>
                  <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1.5" />
                </Link>

                <Link
                  to="/about"
                  className="hero-cta-consult inline-flex items-center justify-center gap-2 px-7 py-3.5 sm:py-4 rounded-full text-xs font-bold tracking-wider uppercase no-underline cursor-pointer"
                >
                  <span>{heroData.ctaSecondary}</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Hero Product Visual with 3D Parallax Tilt, Radiant Ambient Light Aura, and 3D Floating Badges */}
            <div className="lg:col-span-5 xl:col-span-6 w-full flex items-center justify-center lg:justify-end mt-8 lg:mt-0">
              <div className="relative w-full max-w-[540px] lg:max-w-[620px] xl:max-w-[680px] 2xl:max-w-[720px] flex items-center justify-center group/hero bg-transparent hero-3d-scene">
                {/* 3D Multi-Layered Ambient Light Radiance */}
                <div className="absolute inset-0 m-auto w-[85%] h-[85%] rounded-full hero-aura-emerald pointer-events-none" />
                <div className="absolute inset-0 m-auto w-[92%] h-[92%] rounded-full hero-aura-gold pointer-events-none" />

                {/* 3D Tilt Card (Smooth Mouse Reaction + 3D Rotation) */}
                <div className="relative w-full flex items-center justify-center hero-3d-card">
                  {/* Ongoing Natural 3D Float */}
                  <div className="relative w-full flex items-center justify-center animate-hero-float transform-style-3d">
                    {/* Floating 3D Micro-Pill 1 (Top Left) */}
                    <div className="absolute top-2 sm:top-6 left-2 sm:left-8 z-20 hero-3d-badge-1 animate-hero-badge-1 pointer-events-none select-none">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-white/80 shadow-[0_12px_24px_rgba(31,37,32,0.12)]">
                        <div className="w-5 h-5 rounded-full bg-emerald-50 text-[#388E3C] flex items-center justify-center">
                          <Droplets size={12} className="stroke-[2.5]" />
                        </div>
                        <div className="flex flex-col text-left">
                          <span className="text-[10px] sm:text-[11px] font-bold text-[#1F2520] tracking-wide leading-none">24H HYDRATION</span>
                          <span className="text-[8px] sm:text-[9px] font-medium text-[#71856B] leading-tight">pH 5.5 Balanced</span>
                        </div>
                      </div>
                    </div>

                    {/* Floating 3D Micro-Pill 2 (Bottom Right nestled near Cream Jar) */}
                    <div className="absolute bottom-6 sm:bottom-10 right-3 sm:right-10 lg:right-12 z-20 hero-3d-badge-2 animate-hero-badge-2 pointer-events-none select-none">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#ECE8DE] shadow-[0_12px_24px_rgba(31,37,32,0.12)]">
                        <div className="w-5 h-5 rounded-full bg-amber-50 text-[#C29B38] flex items-center justify-center">
                          <Sparkles size={12} className="stroke-[2.5]" />
                        </div>
                        <div className="flex flex-col text-left">
                          <span className="text-[10px] sm:text-[11px] font-bold text-[#1F2520] tracking-wide leading-none">99.4% DERMA-ACTIVE</span>
                          <span className="text-[8px] sm:text-[9px] font-medium text-[#71856B] leading-tight">Clinical Dispensary</span>
                        </div>
                      </div>
                    </div>

                    {/* Hero Skincare Ritual Product Image with 3D Depth */}
                    <img
                      src={heroCampaignImg}
                      alt="Élixir Botanique Skincare Ritual"
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      width={680}
                      height={540}
                      className="w-full h-auto object-contain max-h-[480px] sm:max-h-[540px] lg:max-h-[600px] select-none hero-3d-product transition-transform duration-700 ease-out group-hover/hero:scale-[1.04]"
                      onError={(e) => handleImageError(e, `${import.meta.env.BASE_URL}hero-campaign.jpg`)}
                    />

                    {/* Dynamic 3D Ground Depth Shadow Synchronized With Float & Cursor Movement */}
                    <div className="absolute -bottom-4 sm:-bottom-6 left-1/2 w-[72%] sm:w-[76%] h-6 sm:h-8 bg-[#1F2520]/14 rounded-[100%] blur-xl pointer-events-none hero-3d-shadow animate-hero-shadow" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: BRAND TRUST AND SERVICE PILLARS (CLEAN FOUR-PILLAR ROW) ─── */}
      <section className="bg-white border-b border-[#ECE8DE] py-6 sm:py-7 relative z-10 shadow-[0_1px_3px_rgba(31,37,32,0.02)]">
        <div className="container">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 divide-y sm:divide-y-0 sm:divide-x divide-transparent lg:divide-[#ECE8DE]/60">
            {/* Pillar 1 */}
            <div className="flex items-center gap-3.5 px-2 lg:px-4">
              <div className="w-10 h-10 rounded-full bg-[#EEF2EB] text-[#71856B] flex items-center justify-center shrink-0 shadow-2xs">
                <Leaf size={18} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#1F2520] truncate">
                  {t('pillars.genuine_title') || '100% Genuine Lab Verified'}
                </h4>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="flex items-center gap-3.5 px-2 lg:px-4">
              <div className="w-10 h-10 rounded-full bg-[#EEF2EB] text-[#71856B] flex items-center justify-center shrink-0 shadow-2xs">
                <Beaker size={18} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#1F2520] truncate">
                  No Harmful Additives
                </h4>
              </div>
            </div>

            {/* Pillar 3 */}
            <div className="flex items-center gap-3.5 px-2 lg:px-4">
              <div className="w-10 h-10 rounded-full bg-[#EEF2EB] text-[#71856B] flex items-center justify-center shrink-0 shadow-2xs">
                <Award size={18} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#1F2520] truncate">
                  Cold-Chain Handled
                </h4>
              </div>
            </div>

            {/* Pillar 4 */}
            <div className="flex items-center gap-3.5 px-2 lg:px-4">
              <div className="w-10 h-10 rounded-full bg-[#EEF2EB] text-[#71856B] flex items-center justify-center shrink-0 shadow-2xs">
                <Truck size={18} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#1F2520] truncate">
                  {t('pillars.shipping_title') || 'Complimentary Delivery'}
                </h4>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 5: SHOP BY CATEGORY (HORIZONTAL SCROLLABLE CAROUSEL WITH FORWARD/BACK CONTROLS) ─── */}
      <section className="py-12 sm:py-16 md:py-20 border-b border-[#ECE8DE] bg-[#FAF9F5] relative overflow-hidden">
        <div className="container relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
            <div className="text-left max-w-xl">
              <h2 className="font-serif text-xl sm:text-2xl md:text-3xl font-semibold tracking-wider uppercase text-[#1F2520]">
                {t('home.shop_by_category') || 'SHOP BY CATEGORY'}
              </h2>
            </div>

            {/* Forward / Backward Scroll Controls */}
            <div className="flex items-center gap-2 self-start sm:self-end shrink-0">
              <button
                type="button"
                onClick={() => scrollCategories('left')}
                disabled={!canScrollCatLeft}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                  canScrollCatLeft
                    ? 'border-[#1F2520]/25 text-[#1F2520] bg-white hover:bg-[#1F2520] hover:text-white shadow-2xs hover:shadow-xs'
                    : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                }`}
                aria-label="Previous categories"
                title="Scroll categories backward"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollCategories('right')}
                disabled={!canScrollCatRight}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                  canScrollCatRight
                    ? 'border-[#1F2520] text-white bg-[#1F2520] hover:bg-[#2F3A31] shadow-2xs hover:shadow-xs'
                    : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                }`}
                aria-label="Next categories (Forward)"
                title="Scroll categories forward"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Smooth Horizontal Track with Left & Right Gradient Edge Fades */}
          <div className="relative">
            {canScrollCatLeft && (
              <div className="absolute left-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-r from-[#FAF9F5] to-transparent pointer-events-none z-10 transition-opacity duration-300" />
            )}

            {canScrollCatRight && (
              <div className="absolute right-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-l from-[#FAF9F5] to-transparent pointer-events-none z-10 transition-opacity duration-300" />
            )}

            <div
              ref={categoryScrollRef}
              onScroll={checkCategoryScroll}
              className="flex items-start gap-5 sm:gap-6 lg:gap-8 overflow-x-auto scroll-smooth py-3 px-1 select-none"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {cleanCategories.map((cat, idx) => (
                <div
                  key={cat.id || idx}
                  className="shrink-0 w-28 sm:w-32 lg:w-36 flex flex-col items-center"
                >
                  <CategoryCard category={cat} index={idx} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 6: BEST SELLERS (SINGLE ROW SCROLL FORWARD) ─── */}
      <section className="py-12 sm:py-16 md:py-18 bg-white border-b border-[#ECE8DE] relative overflow-hidden">
        <div className="container relative">
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <div>
              <h2 className="font-serif text-lg sm:text-xl md:text-2xl font-semibold tracking-wider uppercase text-[#1F2520] m-0">
                {t('home.best_selling_formulas') || 'BEST SELLERS'}
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <Link
                to="/shop?filter=popular"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#1F2520] hover:text-[#71856B] transition-colors"
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </Link>

              {/* Forward / Backward Scroll Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollBestsellers('left')}
                  disabled={!canScrollBestLeft}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    canScrollBestLeft
                      ? 'border-[#1F2520]/25 text-[#1F2520] bg-white hover:bg-[#1F2520] hover:text-white shadow-2xs'
                      : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                  }`}
                  aria-label="Previous best sellers"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBestsellers('right')}
                  disabled={!canScrollBestRight}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    canScrollBestRight
                      ? 'border-[#1F2520] text-white bg-[#1F2520] hover:bg-[#2F3A31] shadow-2xs'
                      : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                  }`}
                  aria-label="Next best sellers"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>

          {loadingBestsellers ? (
            <ProductGridSkeleton count={5} columns={5} />
          ) : displayBestsellers.length > 0 ? (
            <div className="relative">
              {canScrollBestLeft && (
                <div className="absolute left-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-r from-white to-transparent pointer-events-none z-10 transition-opacity duration-300" />
              )}
              {canScrollBestRight && (
                <div className="absolute right-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-l from-white to-transparent pointer-events-none z-10 transition-opacity duration-300" />
              )}

              <div
                ref={bestsellerScrollRef}
                onScroll={checkBestsellerScroll}
                className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth py-2 px-1 select-none"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {displayBestsellers.map((product) => (
                  <div
                    key={product.id}
                    className="shrink-0 w-[180px] xs:w-[210px] sm:w-[240px] md:w-[260px] flex flex-col"
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-[#71856B]">
              No formulas available at the moment.
            </div>
          )}
        </div>
      </section>

      {/* ─── SECTION 7: NEW ARRIVALS (SINGLE ROW SCROLL FORWARD) ─── */}
      <section className="py-12 sm:py-16 md:py-18 border-b border-[#ECE8DE] bg-[#FAF9F5] relative overflow-hidden">
        <div className="container relative">
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <div>
              <h2 className="font-serif text-lg sm:text-xl md:text-2xl font-semibold tracking-wider uppercase text-[#1F2520] m-0">
                New Arrivals
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <Link
                to="/shop?sort=newest"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#1F2520] hover:text-[#71856B] transition-colors"
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </Link>

              {/* Forward / Backward Scroll Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollNewArrivals('left')}
                  disabled={!canScrollNewLeft}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    canScrollNewLeft
                      ? 'border-[#1F2520]/25 text-[#1F2520] bg-white hover:bg-[#1F2520] hover:text-white shadow-2xs'
                      : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                  }`}
                  aria-label="Previous new arrivals"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollNewArrivals('right')}
                  disabled={!canScrollNewRight}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    canScrollNewRight
                      ? 'border-[#1F2520] text-white bg-[#1F2520] hover:bg-[#2F3A31] shadow-2xs'
                      : 'border-[#ECE8DE] text-gray-300 bg-white/50 cursor-not-allowed opacity-40'
                  }`}
                  aria-label="Next new arrivals"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>

          {loadingNewArrivals ? (
            <ProductGridSkeleton count={5} columns={5} />
          ) : displayNewArrivals.length > 0 ? (
            <div className="relative">
              {canScrollNewLeft && (
                <div className="absolute left-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-r from-[#FAF9F5] to-transparent pointer-events-none z-10 transition-opacity duration-300" />
              )}
              {canScrollNewRight && (
                <div className="absolute right-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-l from-[#FAF9F5] to-transparent pointer-events-none z-10 transition-opacity duration-300" />
              )}

              <div
                ref={newArrivalsScrollRef}
                onScroll={checkNewArrivalsScroll}
                className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto scroll-smooth py-2 px-1 select-none"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {displayNewArrivals.map((product) => (
                  <div
                    key={product.id}
                    className="shrink-0 w-[180px] xs:w-[210px] sm:w-[240px] md:w-[260px] flex flex-col"
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-[#71856B]">
              No new arrivals available at the moment.
            </div>
          )}
        </div>
      </section>

      {/* ─── SECTION 8: DUAL SPLIT PROMOTIONAL BANNERS & EXCLUSIVE REWARDS ─── */}
      <section className="py-12 sm:py-16 md:py-20 bg-[#FAF9F5] border-b border-[#ECE8DE] relative overflow-hidden">
        <div className="container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Card 1: 20% OFF SITEWIDE Promo */}
            <div className="relative rounded-[24px] sm:rounded-[28px] bg-[#F7F5EE] border border-[#ECE8DE] p-6 sm:p-8 md:p-10 flex flex-col sm:flex-row items-center justify-between gap-6 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300">
              {/* Left Text */}
              <div className="flex-1 text-left z-10">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#71856B] block mb-2 sm:mb-2.5">
                  {promotions[0]?.discount_formatted ? 'ACTIVE PROMOTION' : 'LIMITED TIME OFFER'}
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl lg:text-[2rem] font-medium text-[#1F2520] leading-tight mb-2">
                  {promotions[0]?.discount_formatted || '20% OFF SITEWIDE'}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5A6358] mb-1 font-mono">
                  Use code: <span className="font-bold text-[#1F2520]">{promotions[0]?.name?.toUpperCase().replace(/\s+/g, '') || 'BOTANIQUE20'}</span>
                </p>
                <p className="text-[11px] sm:text-xs text-[#71856B] mb-6 line-clamp-1">
                  {promotions[0]?.description || 'Curated clinical skincare formulas & active botanicals.'}
                </p>
                <Link
                  to="/shop?promotion=1"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1F2520] hover:bg-[#2F3A31] text-white shadow-2xs hover:shadow-xs transition-all duration-200 active:scale-95 cursor-pointer no-underline"
                >
                  <span>SHOP THE OFFER</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {/* Right Image Composition */}
              <div className="w-40 sm:w-48 lg:w-52 h-40 sm:h-48 rounded-2xl overflow-hidden bg-white/70 border border-[#ECE8DE] shadow-xs shrink-0 flex items-center justify-center p-2 transition-transform duration-500 hover:scale-105">
                <img
                  src={heroSlide3}
                  alt="Botanique Promotion"
                  className="w-full h-full object-cover rounded-xl"
                  onError={(e) => handleImageError(e, 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=400&q=80')}
                />
              </div>
            </div>

            {/* Card 2: JOIN ÉLIXIR REWARDS VIP Card */}
            <div className="relative rounded-[24px] sm:rounded-[28px] bg-[#F7F5EE] border border-[#ECE8DE] p-6 sm:p-8 md:p-10 flex flex-col sm:flex-row items-center justify-between gap-6 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300">
              {/* Left Text */}
              <div className="flex-1 text-left z-10">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#71856B] block mb-2 sm:mb-2.5">
                  JOIN ÉLIXIR REWARDS
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl lg:text-[2rem] font-medium text-[#1F2520] leading-tight mb-2">
                  EARN POINTS.<br />GET REWARDED.
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5A6358] mb-6 max-w-xs leading-relaxed">
                  Earn points on every order and enjoy exclusive dispensary privileges and gifts.
                </p>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1F2520] hover:bg-[#2F3A31] text-white shadow-2xs hover:shadow-xs transition-all duration-200 active:scale-95 cursor-pointer no-underline"
                >
                  <span>JOIN NOW</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {/* Right VIP Card Graphic */}
              <div className="relative w-44 sm:w-48 lg:w-52 h-28 sm:h-32 rounded-2xl bg-gradient-to-br from-[#1E2E21] via-[#263A2B] to-[#121B14] text-[#F3EFE6] p-4 shadow-[0_12px_28px_rgba(31,37,32,0.22)] border border-[#485E48]/50 transform rotate-3 hover:rotate-0 transition-transform duration-300 flex flex-col justify-between shrink-0 select-none">
                <div className="absolute -top-10 -right-10 w-24 h-24 bg-white/10 rounded-full blur-xl pointer-events-none" />
                <div className="flex items-center justify-between z-10">
                  <div className="flex items-center gap-1.5">
                    <Leaf size={14} className="text-[#A3B89E]" />
                    <span className="font-serif text-[11px] tracking-wider uppercase font-semibold text-[#E5E0D4]">
                      Élixir Botanique
                    </span>
                  </div>
                  <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-[#A3B89E] px-1.5 py-0.5 rounded-full bg-white/10 border border-white/15">
                    VIP
                  </span>
                </div>
                <div className="z-10">
                  <span className="block text-[8px] tracking-[0.2em] uppercase text-[#8C9E89] mb-0.5 font-sans">
                    DISPENSARY REWARDS
                  </span>
                  <span className="font-mono text-[10px] tracking-widest text-white/90">
                    •••• •••• •••• 8892
                  </span>
                </div>
              </div>
            </div>
          </div>


        </div>
      </section>





      {/* ─── SECTION 11: VALIDATED NEWSLETTER SUBSCRIPTION (LUXURY DISPENSARY JOURNAL) ─── */}
      <section className="relative bg-[#FAF9F5] py-14 sm:py-18 lg:py-20 text-center overflow-hidden">
        {/* Subtle luminous ambient glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[320px] bg-white/70 rounded-full blur-3xl pointer-events-none" />

        <div className="container relative z-10">
          <div className="max-w-2xl mx-auto px-4">
          {/* Centered circular icon badge */}
          <div className="w-12 h-12 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] border border-[var(--color-primary)]/20 flex items-center justify-center mx-auto mb-4 shadow-2xs">
            <Mail size={20} strokeWidth={1.8} />
          </div>

          {/* Eyebrow Tagline */}
          <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--color-primary-dark)] block mb-2">
            Clinical Dispensary Journal
          </span>

          {/* Title in Editorial Serif */}
          <h3 className="font-serif text-2xl sm:text-3xl md:text-[2.25rem] font-normal text-[var(--color-text-main)] mb-3 tracking-[-0.01em]">
            {t('home.newsletter_title')}
          </h3>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-lg mx-auto mb-7 font-normal">
            {t('home.newsletter_desc')}
          </p>

          {/* Luxury Unified Pill Subscription Form */}
          <form onSubmit={handleNewsletterSubmit} className="w-full max-w-md mx-auto">
            <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center p-1.5 sm:p-2 rounded-2xl sm:rounded-full bg-white border border-[#ECE8DE] shadow-xs focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-primary-light)] transition-all">
              <input
                type="email"
                placeholder={t('home.newsletter_placeholder')}
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="w-full px-4 py-2.5 text-xs sm:text-sm text-[var(--color-text-main)] bg-transparent border-0 focus:outline-none placeholder:text-[var(--color-text-muted)]"
                aria-label="Email for newsletter subscription"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-full text-xs sm:text-sm font-medium tracking-wide bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white shadow-xs hover:shadow-sm transition-all duration-150 shrink-0 mt-2 sm:mt-0 active:scale-[0.99] cursor-pointer"
              >
                <span>{t('home.newsletter_button')}</span>
                <ArrowRight size={14} />
              </button>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-2.5">
              Private formulation releases & dermatological advice. No spam ever.
            </p>
          </form>

          {/* Feedback states */}
          {newsletterStatus === 'success' && (
            <div className="mt-4 inline-flex items-center gap-2 text-xs text-[var(--color-success)] bg-[var(--color-success-bg)] border border-[var(--color-success)]/20 px-4 py-2 rounded-full font-medium">
              <CheckCircle2 size={15} />
              <span>{newsletterMessage}</span>
            </div>
          )}
          {newsletterStatus === 'error' && (
            <div className="mt-4 inline-flex items-center gap-2 text-xs text-[var(--color-danger)] bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/20 px-4 py-2 rounded-full font-medium">
              <X size={15} />
              <span>{newsletterMessage}</span>
            </div>
          )}
          </div>
        </div>
      </section>


    </div>
  );
}
