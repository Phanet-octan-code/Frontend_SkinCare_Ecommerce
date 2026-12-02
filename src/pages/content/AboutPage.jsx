import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import brandStoryImg from '../../assets/brand-story.jpg';
import {
  ShieldCheck,
  Leaf,
  FlaskConical,
  HeartHandshake,
  CheckCircle2,
  ArrowRight,
  Check,
} from 'lucide-react';

export default function AboutPage() {
  const { t } = useTranslation();

  const stats = [
    { value: '100%', label: 'Traceable Botanicals', sub: 'Cold-extracted plant actives' },
    { value: '4.7 – 5.5', label: 'Balanced pH Range', sub: 'Gentle on your skin barrier' },
    { value: '0%', label: 'Animal Testing', sub: 'Dermatologist panel verified' },
    { value: '14 Days', label: 'Tolerance Guarantee', sub: 'Hassle-free returns & care' },
  ];

  const pillars = [
    {
      icon: Leaf,
      title: t('about.pillar1_title') || 'Pure Bioactive Extracts',
      desc:
        t('about.pillar1_desc') ||
        'Sustainably harvested botanicals processed at low temperatures to preserve natural antioxidants without harsh solvents.',
    },
    {
      icon: FlaskConical,
      title: t('about.pillar2_title') || 'Skin-Friendly pH Balance',
      desc:
        t('about.pillar2_desc') ||
        'Every cleanser, serum, and moisturizer is calibrated to pH 4.7 – 5.5 to support your natural moisture barrier.',
    },
    {
      icon: ShieldCheck,
      title: 'UV-Shielded Amber Glass',
      desc:
        'Bottled in pharmaceutical amber glass to protect sensitive ingredients like Vitamin C and retinoids from light damage.',
    },
    {
      icon: HeartHandshake,
      title: t('about.pillar3_title') || 'Synced Lab Inventory',
      desc:
        t('about.pillar3_desc') ||
        'Our online store connects directly to our Phnom Penh dispensary so every order ships fresh with verified batch tracking.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Botanical Sourcing',
      desc: 'Carefully selected plant actives chosen for purity and proven skin compatibility.',
    },
    {
      num: '02',
      title: 'Cold Extraction',
      desc: 'Gentle, low-heat extraction keeps delicate polyphenols and calming nutrients intact.',
    },
    {
      num: '03',
      title: 'Clinical Calibration',
      desc: 'Balanced to match healthy skin acidity without artificial fragrance or drying alcohols.',
    },
    {
      num: '04',
      title: 'Fresh Batch Sealing',
      desc: 'Filled into dark amber glass, batch-coded, and delivered straight from cold storage.',
    },
  ];

  const commitments = [
    'Barrier-first formulas with ceramides and soothing botanicals',
    'Transparent ingredient concentrations on every label',
    'Free from parabens, sulfates, and synthetic dyes',
    'Registered with the Ministry of Commerce, Phnom Penh',
  ];

  return (
    <div className="bg-[#FAF9F5] min-h-screen py-10 sm:py-14 md:py-16">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-18">
        {/* ─── 1. CLEAN SPLIT HERO ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF2EB] border border-[#71856B]/20 text-[#435C40] text-[11px] font-semibold tracking-wider uppercase">
              <Leaf size={13} className="text-[#71856B]" />
              <span>Our Philosophy</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.85rem] font-semibold text-[#1F2520] leading-[1.14] tracking-tight">
              {t('about.title_part1') || 'Rooted in Botany.'}{' '}
              <span className="text-[#71856B] block sm:inline">
                {t('about.title_part2') || 'Calibrated by Science.'}
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#5A6358] leading-relaxed max-w-xl">
              {t('about.subtitle') ||
                'Élixir Botanique creates gentle, evidence-based skincare designed to repair and protect your skin barrier using pure botanical extracts and honest clinical concentrations.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1F2520] hover:bg-[#334135] text-white text-xs sm:text-sm font-semibold tracking-wide transition-all no-underline shadow-xs active:scale-[0.98]"
              >
                <span>Explore Formulations</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white hover:bg-[#F3EFE6]/60 text-[#1F2520] border border-[#ECE8DE] hover:border-[#71856B]/50 text-xs sm:text-sm font-semibold tracking-wide transition-all no-underline"
              >
                <span>Contact Dispensary</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden border border-[#ECE8DE] bg-[#EFECE4] shadow-sm aspect-[4/3]">
              <img
                src={brandStoryImg}
                alt="Élixir Botanique Dispensary Laboratory"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </section>

        {/* ─── 2. CLEAN KEY METRICS ROW ─── */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-white border border-[#ECE8DE] p-5 sm:p-6 shadow-2xs"
            >
              <div className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2520]">
                {s.value}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#4F684A] mt-1">
                {s.label}
              </div>
              <p className="text-xs text-[#7A8578] mt-1 leading-relaxed">{s.sub}</p>
            </div>
          ))}
        </section>

        {/* ─── 3. CORE VALUES GRID ─── */}
        <section>
          <div className="max-w-xl mb-8">
            <span className="text-[11px] font-semibold tracking-widest uppercase text-[#71856B] block mb-2">
              Why Élixir Botanique
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2520]">
              Thoughtful Skincare Built on Clinical Standards
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white border border-[#ECE8DE] hover:border-[#71856B]/40 p-6 shadow-2xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#EEF2EB] text-[#71856B] flex items-center justify-center mb-4">
                      <Icon size={20} />
                    </div>
                    <h3 className="font-serif text-base sm:text-lg font-semibold text-[#1F2520] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5A6358] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── 4. PROCESS & COMMITMENTS (2-COLUMN EDITORIAL) ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Formulation Process */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-[#ECE8DE] p-6 sm:p-8 shadow-2xs">
            <span className="text-[11px] font-semibold tracking-widest uppercase text-[#71856B] block mb-2">
              Our Process
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F2520] mb-6">
              From Botanical Harvest to Sealed Bottle
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {steps.map((st) => (
                <div
                  key={st.num}
                  className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#ECE8DE]"
                >
                  <span className="text-xs font-bold tracking-wider text-[#71856B]">
                    STEP {st.num}
                  </span>
                  <h3 className="font-serif text-base font-semibold text-[#1F2520] mt-1 mb-1.5">
                    {st.title}
                  </h3>
                  <p className="text-xs text-[#5A6358] leading-relaxed">{st.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Story & Commitments */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#ECE8DE] p-6 sm:p-8 shadow-2xs flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-semibold tracking-widest uppercase text-[#71856B] block mb-2">
                Our Story
              </span>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F2520] mb-3">
                The Dispensary Standard
              </h2>
              <p className="text-xs sm:text-sm text-[#5A6358] leading-relaxed mb-5">
                Born in Phnom Penh as a consultation-first dispensary, we built Élixir Botanique as a clean, transparent alternative to harsh bleaching creams and unverified imports.
              </p>

              <ul className="space-y-3 mb-6">
                {commitments.map((text) => (
                  <li key={text} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1F2520]">
                    <span className="w-5 h-5 rounded-full bg-[#EEF2EB] text-[#71856B] flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} />
                    </span>
                    <span className="text-[#495248] leading-snug">{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#ECE8DE] flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#71856B] font-medium">
                <CheckCircle2 size={14} />
                <span>MoC &amp; Pharmacy Compliant</span>
              </span>
              <Link
                to="/faq"
                className="font-semibold text-[#1F2520] hover:text-[#71856B] transition-colors no-underline"
              >
                Read FAQs &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* ─── 5. CLEAN BOTTOM CTA ─── */}
        <section className="rounded-3xl bg-[#1F2520] text-white p-8 sm:p-12 text-center">
          <div className="max-w-xl mx-auto space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
              Ready to Build Your Daily Ritual?
            </h2>
            <p className="text-xs sm:text-sm text-[#DCE2DA] leading-relaxed">
              Browse dermatologist-reviewed cleansers, serums, and barrier creams tailored to your skin type.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to="/shop"
                className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-white text-[#1F2520] hover:bg-[#EEF2EB] text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center justify-center gap-2 transition-colors no-underline"
              >
                <span>Shop All Products</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/contact"
                className="w-full sm:w-auto px-7 py-3.5 rounded-full border border-white/25 hover:border-white text-white text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center justify-center transition-colors hover:bg-white/10 no-underline"
              >
                <span>Ask Our Team</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
