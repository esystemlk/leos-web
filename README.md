# leos-web

Leo is SmartLabs' AI PTE Academic trainer. This repository contains his public introduction website.

## Run locally

Open `index.html` in a browser, or serve this folder with any static web server.

## Website features

- Matte white design with blue, red and black accents.
- Scroll-driven chapters and animated Leo character expressions.
- WhatsApp-style iPhone demo with illustrative practice and anonymised feedback.
- Four original Leo poses assembling from four sides in the final chapter.
- Reduced-motion support and private paid-access messaging.

## Files

`index.html`, `style.css`, `script.js`, and `assets/` are the complete static website. No build step or API secrets are required.

The examples are demonstrations. Live Leo access is arranged privately through SmartLabs after purchase.

## Mobile behaviour

Phones use native document scrolling and left/right panel reveals. The final Leo showcase has a dedicated sticky scroll range for the four assembly animations. Touch users can tap Leo to trigger his gaze and greeting. Safe areas, orientation changes and older Safari media-query APIs are supported.

The `mobile.css` file must be deployed beside `style.css`.

## Regression checks

Run `node tests/mobile-regression.cjs`. These are DOM/geometry regression checks, not a physical iPhone browser test.
