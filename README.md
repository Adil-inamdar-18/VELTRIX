# VELTRIX MOTORS

A one-page, scroll-driven motorcycle showroom (frontend only), built from the reference guide.
The brand and bike names are fictional. No official logos are used and no affiliation is implied.

## Run it

**No install:** double-click `veltrix-preview.html` (sent separately). It needs a browser with WebGL2.

**Next.js** (needs Node 20+ and network access for the install):

    npm install
    npm run dev          # http://localhost:3000
    npm run build && npm start

The Next.js wrapper has NOT been installed, built or run: packages could not be downloaded where this was made.

**Static build** (what was tested; needs esbuild, react, react-dom from `npm install`):

    npm run static && npm run preview    # http://localhost:4173

Other commands: `npm run typecheck`, `npm test`, `npm run assets` (re-renders images and reels; needs ffmpeg).
For the last two, run `npx playwright install chromium` once.

## Built

- Intro animation, floating header (active-section pill, progress line, bikes panel, cart badge, phone menu)
- Scroll-driven walk into the showroom with four messages and counters
- Five 3D bikes that ride in and park; configurator with 4 finishes, 3 lighting looks, specs, drag to look around
- 3D gallery with a winding camera walk, four rooms, framed pictures, five clickable bikes, room buttons
- Offers band, five leaning doors with model switching
- Engineering: a live 3D bike that comes apart with labelled parts, plus three close-ups
- Reel wheel (drag, previous, next, pause) and viewer (tap, hold, swipe, pull down, keys, sound)
- Trade split panel, footer with ride-in and hover wheelie
- Cart: add, quantity 1 to 9, remove, edit, subtotal, empty state, saved in the browser
- Upright and sideways phone layouts, reduced-motion handling

## Differences from the brief

- **Images are 3D renders made by code, not AI photography.** Riders are simple mannequins, backdrops are flat, and reels are 4-second animations with synthetic engine sound.
- **No GSAP, Lenis or Three.js.** The 3D renderer and scroll logic are custom. Scrolling is the browser's own.
- **Bikes are real 3D models**, not the guide's photo-plus-depth-map method. The hero and engineering sections are live 3D, not 300-frame films.
- **Fonts:** Anton and DM Sans (OFL) instead of Saira, so letters stretch by scaling rather than a width axis.
- **Simplified or left out:** account and social icons, button ripple and halo, headline "pass" sweep, rolling link labels, animated paragraph words, logo film (replaced by a CSS animation), a gallery "4.8" rating is marked as demo.
- Checkout, test-ride booking and trade-in forms do not send anything, and the page says so where you press them.

## Tested

Headless Chromium with software graphics: 64 behaviour and layout checks passed (15 screen sizes), no console errors.
The layout checks measure the fixed-height sections, footer and configurator button, not every element.
Type check passed using stand-in React typings, so React prop types were not fully checked.

**Not tested:** Safari, real iPhones or Android phones, real GPU frame rate, load performance, screen readers, Next.js.
No linter was available.

## Files (all new)
    .gitignore
    README.md
    app/layout.tsx
    app/page.tsx
    next-env.d.ts
    package.json
    public/assets/bikes/dart-3q.webp
    public/assets/bikes/dart-black.webp
    public/assets/bikes/dart-blue.webp
    public/assets/bikes/dart-front.webp
    public/assets/bikes/dart-orange.webp
    public/assets/bikes/dart-rear.webp
    public/assets/bikes/dart-side.webp
    public/assets/bikes/dart-white.webp
    public/assets/bikes/fang-3q.webp
    public/assets/bikes/fang-black.webp
    public/assets/bikes/fang-blue.webp
    public/assets/bikes/fang-front.webp
    public/assets/bikes/fang-orange.webp
    public/assets/bikes/fang-rear.webp
    public/assets/bikes/fang-side.webp
    public/assets/bikes/fang-white.webp
    public/assets/bikes/ridge-3q.webp
    public/assets/bikes/ridge-black.webp
    public/assets/bikes/ridge-blue.webp
    public/assets/bikes/ridge-front.webp
    public/assets/bikes/ridge-orange.webp
    public/assets/bikes/ridge-rear.webp
    public/assets/bikes/ridge-side.webp
    public/assets/bikes/ridge-white.webp
    public/assets/bikes/scrub-3q.webp
    public/assets/bikes/scrub-black.webp
    public/assets/bikes/scrub-blue.webp
    public/assets/bikes/scrub-front.webp
    public/assets/bikes/scrub-orange.webp
    public/assets/bikes/scrub-rear.webp
    public/assets/bikes/scrub-side.webp
    public/assets/bikes/scrub-white.webp
    public/assets/bikes/trail-3q.webp
    public/assets/bikes/trail-black.webp
    public/assets/bikes/trail-blue.webp
    public/assets/bikes/trail-front.webp
    public/assets/bikes/trail-orange.webp
    public/assets/bikes/trail-rear.webp
    public/assets/bikes/trail-side.webp
    public/assets/bikes/trail-white.webp
    public/assets/fonts/Anton-OFL.txt
    public/assets/fonts/Anton-Regular.ttf
    public/assets/fonts/DMSans-OFL.txt
    public/assets/fonts/DMSans.ttf
    public/assets/photos/detail-engine.webp
    public/assets/photos/detail-suspension.webp
    public/assets/photos/detail-wheel.webp
    public/assets/photos/hero-poster.webp
    public/assets/photos/rider-1.webp
    public/assets/photos/rider-2.webp
    public/assets/photos/rider-3.webp
    public/assets/photos/rider-4.webp
    public/assets/photos/rider-5.webp
    public/assets/photos/rider-6.webp
    public/assets/photos/trade-find.webp
    public/assets/photos/trade-sell.webp
    public/assets/reels/reel-1.mp4
    public/assets/reels/reel-1.webm
    public/assets/reels/reel-1.webp
    public/assets/reels/reel-2.mp4
    public/assets/reels/reel-2.webm
    public/assets/reels/reel-2.webp
    public/assets/reels/reel-3.mp4
    public/assets/reels/reel-3.webm
    public/assets/reels/reel-3.webp
    public/assets/reels/reel-4.mp4
    public/assets/reels/reel-4.webm
    public/assets/reels/reel-4.webp
    src/App.tsx
    src/components/Bikes.tsx
    src/components/Blogs.tsx
    src/components/Cart.tsx
    src/components/Engineering.tsx
    src/components/Footer.tsx
    src/components/Header.tsx
    src/components/Hero.tsx
    src/components/Preloader.tsx
    src/components/Riders.tsx
    src/components/Text.tsx
    src/components/Trade.tsx
    src/components/Types.tsx
    src/engine/bike.ts
    src/engine/explode.ts
    src/engine/gallery.ts
    src/engine/geom.ts
    src/engine/gl.ts
    src/engine/hero.ts
    src/engine/math.ts
    src/engine/showroom.ts
    src/engine/tex.ts
    src/lib/app.ts
    src/lib/data.ts
    src/main.tsx
    src/styles/site.css
    tools/assets.js
    tools/build.js
    tools/serve.js
    tools/studio.ts
    tools/test.js
    tsconfig.json
