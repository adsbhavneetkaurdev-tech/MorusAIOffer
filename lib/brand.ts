/**
 * Logo file + intrinsic size. If you replace public/morus-logo.png with a file
 * of different proportions, update LOGO_WIDTH / LOGO_HEIGHT (pixel size of the
 * PNG) so the layout reserves the exact space and nothing shifts on load.
 */
export const LOGO_SRC = "/morus-logo.png";
export const LOGO_WIDTH = 786;
export const LOGO_HEIGHT = 200;

/** Partner logos shown on the bonus offers (always on a cream label). */
export const SPONSOR_LOGOS = {
  brar: { src: "/brar-logo.png", width: 304, height: 240, alt: "Brar Mortgages" },
  goodwill: { src: "/goodwill-logo.png", width: 462, height: 182, alt: "Goodwill Home Inspections" },
} as const;
export type SponsorLogoId = keyof typeof SPONSOR_LOGOS;

export const COLORS = {
  evergreen: "#0F3D2E",
  evergreenLine: "#3F6E5C",
  cranberry: "#B3202E",
  cranberryLight: "#C8303E",
  gold: "#D4A84B",
  goldLight: "#E2BC63",
  goldPale: "#F3D58C",
  cream: "#FBF6EC",
  ink: "#1B1A12",
  mist: "#D7E6DD",
  mistDim: "#B7CFC2",
} as const;

export const CONFETTI_COLORS = [COLORS.gold, COLORS.goldPale, COLORS.cranberry, COLORS.cream, COLORS.goldLight];
