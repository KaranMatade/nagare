"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Sparkles, X } from "lucide-react";

export type ShowcasePiece = {
  id: string;
  src: string;
  fallbackSrc: string;
  title: string;
  caption: string;
  alt: string;
};

export function JewelleryGallery({
  overline,
  heading,
  subheading,
  pieces,
}: {
  overline: string;
  heading: string;
  subheading: string;
  pieces: ShowcasePiece[];
}) {
  const [selected, setSelected] = useState<ShowcasePiece | null>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selected) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  if (!pieces.length) return null;

  return (
    <MotionConfig reducedMotion="user">
      <section className="sl-gallery" id="collection">
        <div className="sl-wrap">
          <div className="sl-section-intro">
            <div>
              <p className="sl-overline">
                <Sparkles size={15} />
                {overline}
              </p>
              <h2>{heading}</h2>
            </div>
            <p>{subheading}</p>
          </div>
          <div className="sl-gallery-grid">
            {pieces.map((piece, i) => {
              const src = failed[piece.id] ? piece.fallbackSrc : piece.src;
              return (
                <motion.article
                  key={piece.id}
                  className="sl-gallery-card"
                  initial={{ y: 14 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.45,
                    delay: i * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <button
                    type="button"
                    className="sl-gallery-trigger"
                    onClick={() => setSelected(piece)}
                    aria-label={piece.title}
                  >
                    <div className="sl-gallery-frame">
                      <img
                        src={src}
                        alt={piece.alt}
                        width={960}
                        height={640}
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          if (!failed[piece.id]) {
                            setFailed((prev) => ({ ...prev, [piece.id]: true }));
                          }
                        }}
                      />
                    </div>
                    <div className="sl-gallery-meta">
                      <h3>{piece.title}</h3>
                      {piece.caption && <p>{piece.caption}</p>}
                    </div>
                  </button>
                </motion.article>
              );
            })}
          </div>
        </div>

        <AnimatePresence>
          {selected && (
            <motion.div
              className="sl-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={selected.title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
            >
              <motion.div
                className="sl-lightbox-panel"
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.25 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="sl-lightbox-close"
                  aria-label="Close preview"
                  onClick={() => setSelected(null)}
                >
                  <X size={20} />
                </button>
                <img
                  src={failed[selected.id] ? selected.fallbackSrc : selected.src}
                  alt={selected.alt}
                  width={960}
                  height={640}
                />
                <div className="sl-lightbox-caption">
                  <h3>{selected.title}</h3>
                  {selected.caption && <p>{selected.caption}</p>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
