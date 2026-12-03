# Chalk2Lab — Bulletin Design System (`DESIGN.md`)

## Changelog
- **v2.0 — 2026-12-03:** Adopted the Neo-Brutalist **Bulletin** design system (`#fffdf5` warm off-white ground, `3px solid #000` borders, hard `6px 6px 0 #000` offset shadows, `0px` radius, `#FFC53D` Amber-9 active/focus accent, Fontshare Clash Display + Satoshi).
- **v1.0 — 2026-12-03:** Initial Chalk2Lab build & architecture.

## Committed Words
- **Adjectives:** Energetic, legible, direct, campus-grounded.
- **Aesthetic:** Neo-Brutalism (`Bulletin` theme) — thick `3px solid #000` borders, hard `6px 6px 0 #000` shadows with zero blur, flat saturated category fills, `0px` radius.
- **Signature move:** Every surface card, tweak input, and selected preset/tab uses the hard `6px 6px 0 #000` offset shadow (never blurred, never softened).

## Typography
- **Display:** `Clash Display` (Fontshare, 600–700) — `clamp(2rem, 3.6vw, 3rem)` for `h1`, `1.5rem` for card titles.
- **Body:** `Satoshi` (Fontshare, 400, 500, 700) — `16px` base, `0.9375rem` card body.
- **Code / Telemetry:** Monospace (`JetBrains Mono` / system mono) with `tabular-nums`.

## Color Palette
- `--color-bg`: `#fffdf5` (Warm off-white paper ground)
- `--color-surface`: `#ffffff` (Card & control surface)
- `--color-fg`: `#000000` (Ink, `3px` borders, `6px` hard shadows)
- `--color-accent`: `#FFC53D` (Amber-9 — active/selected & focus states ONLY)
- Category fills:
  - `--color-tech`: `#22C55E` (DSA preset)
  - `--color-academic`: `#4ECDC4` (Physics preset)
  - `--color-cultural`: `#A78BFA` (Automata preset)
  - `--color-sports`: `#FF6B6B` (Live voice recording / error alert)
  - `--color-social`: `#F59E0B`
  - `--color-workshop`: `#EC4899`

## Shape, Motion & Accessibility
- **Radius:** `0` everywhere.
- **Borders:** `3px solid #000` everywhere.
- **Motion:** `150ms` fast / `200ms` normal, `cubic-bezier(0.23, 1, 0.32, 1)` ease-out, `transform` & `opacity` only, zero bounce, `prefers-reduced-motion` honored.
- **Accessibility:** Native `<button>` controls `>= 44px` height, `role="group"` with ArrowLeft/ArrowRight/Home/End keyboard navigation for preset pills, visible `3px solid #FFC53D` focus rings, `role="status"` / `aria-live="polite"`, and text labels alongside every color chip.
