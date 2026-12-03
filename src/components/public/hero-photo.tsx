"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

export type HeroSlide = {
  desktopSrc: string;
  mobileSrc: string;
  fallbackDesktop: string;
  fallbackMobile: string;
  alt: string;
  caption?: string;
};

type HeroPhotoProps = {
  slides: HeroSlide[];
};

export function HeroPhoto({ slides }: HeroPhotoProps) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const safeSlides = slides.length
    ? slides
    : [
        {
          desktopSrc: "/brand/hero-mangalsutra-dark.webp",
          mobileSrc: "/brand/hero-mangalsutra-dark-mobile.webp",
          fallbackDesktop: "/brand/hero-mangalsutra-dark.webp",
          fallbackMobile: "/brand/hero-mangalsutra-dark-mobile.webp",
          alt: "Traditional gold mangalsutra with ornate pendant and jhumka earrings",
        },
      ];

  useEffect(() => {
    if (safeSlides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % safeSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [safeSlides.length]);

  const active = safeSlides[index % safeSlides.length];
  const desktop = failed[index] ? active.fallbackDesktop : active.desktopSrc;
  const mobile = failed[index] ? active.fallbackMobile : active.mobileSrc;

  return (
    <MotionConfig reducedMotion="user">
      <div className="sl-hero-art">
        <AnimatePresence mode="wait">
          <motion.picture
            key={index}
            className="sl-hero-slide"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <source media="(max-width: 640px)" srcSet={mobile} />
            <img
              src={desktop}
              alt={active.alt}
              width={1440}
              height={810}
              fetchPriority="high"
              decoding="async"
              onError={() => {
                if (!failed[index]) {
                  setFailed((prev) => ({ ...prev, [index]: true }));
                }
              }}
            />
          </motion.picture>
        </AnimatePresence>
        {safeSlides.length > 1 && (
          <div className="sl-hero-dots" aria-label="Hero jewellery showcase">
            {safeSlides.map((slide, i) => (
              <button
                key={i}
                type="button"
                className={i === index ? "is-active" : undefined}
                aria-label={`View jewellery photo ${i + 1}: ${slide.alt}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
