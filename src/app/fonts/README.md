# Fonts

- `rakkas-arabic.woff2`: Rakkas, unmodified. Used for the name, the headline and avatar letters.
- `readex-pro-*.woff2`: Readex Pro (variable, 160 to 700). Used for everything else.

Both come from Fontsource 5.3.1 under the SIL Open Font License (see the license files here).

**Readex Pro was changed.** The original declares a descent of 0.25 em, but the dots of a final ي hang
0.47 em below the line. Browsers clip text fields to the declared height, so "العتيبي" was shown as
"العتيبى". The ascent is now 1.25 em and the descent 0.5 em. Both grew by the same amount, which leaves
the position of the text unchanged. Apply the same change if these files are ever replaced.
