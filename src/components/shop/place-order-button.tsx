"use client";

import { useEffect, useRef, useState } from "react";
import { VelourBolster } from "@/components/effects/velour-bolster";
import { Button } from "@/components/ui/button";
import { inter } from "@/lib/fonts";

const BUTTON_H = 56; // px, the cushion's height on screen
const SIDE_ROOM = 14; // px each side, so the swell has room to bulge
const BOX_H = 72; // px of layout the button takes up

/**
 * Checkout's "Place order" button: a velour cushion that puffs up under the
 * pointer (decoration only — pressing it submits the checkout form, which
 * does all the checks). A plain button is used instead:
 *   - while the order is being placed (it shows a spinner),
 *   - before the page has loaded in the browser,
 *   - when the site's Reduce Motion setting or the system setting is on.
 */
export function PlaceOrderButton({
  label,
  pending,
  pendingLabel,
  onPress,
}: {
  label: string;
  pending: boolean;
  pendingLabel: string;
  onPress: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [calm, setCalm] = useState(true);

  // Watch the Reduce Motion settings (site toggle and system preference).
  useEffect(() => {
    const html = document.documentElement;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCalm(html.dataset.motion === "reduce" || media.matches);
    update();
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ["data-motion"] });
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);

  // The cushion is drawn to fit the space it's given.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, [calm, pending]);

  if (pending || calm) {
    return (
      <Button type="submit" size="lg" pending={pending}>
        {pending ? pendingLabel : label}
      </Button>
    );
  }

  // The effect lays out a 1200×800 reference inside its box; these numbers
  // turn the wanted on-screen size back into reference units.
  const unit = Math.min(BOX_H, width / 1.5) / 800;
  const ready = width > 120 && unit > 0;
  const heightRef = BUTTON_H / (unit || 1);
  const widthRef = (width - SIDE_ROOM * 2) / (unit || 1);

  return (
    <div ref={boxRef} style={{ height: BOX_H }} className="relative w-full">
      {!ready ? (
        // Shown for the moment it takes to measure the space, so the card is never without a button.
        <Button type="submit" size="lg" className="w-full">
          {label}
        </Button>
      ) : (
        <VelourBolster
          text={label}
          font={{ fontFamily: inter.style.fontFamily, fontWeight: 700 }}
          fabric="#1F6FA8"
          textColor="#F4FAFF"
          background="transparent"
          buttonWidth={widthRef}
          buttonHeight={heightRef}
          radius={heightRef / 2}
          onClick={onPress}
          style={{ aspectRatio: "auto", height: BOX_H, overflow: "visible" }}
        />
      )}
    </div>
  );
}
