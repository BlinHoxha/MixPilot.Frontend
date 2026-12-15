# Self-hosted web fonts

DM Sans and Manrope, served from this folder instead of Google Fonts (task MP-REL-001), so the web app loads without any
request to an external font host. The files are the unmodified official Google Fonts WOFF2 files, downloaded 2026-12-15
(response of `css/range-desktop` fetched 2026-12-15 10:27 GMT).

## Licence

Both families are licensed under the SIL Open Font License, Version 1.1. The licence texts and copyright notices are in
this folder and must stay with the fonts:

| File | Copyright line in the official OFL.txt | Copyright in the font's name table | Reserved Font Name |
| --- | --- | --- | --- |
| `OFL-DM-Sans.txt` | Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts) | same (DM Sans, Version 4.004) | none declared |
| `OFL-Manrope.txt` | Copyright 2018 The Manrope Project Authors (https://github.com/googlefonts/manrope) | Copyright 2019 The Manrope Project Authors (https://github.com/googlefonts/manrope) (Manrope, Version 4.505) | none declared |

The licence texts come from `https://github.com/google/fonts` (`ofl/dmsans/OFL.txt`, `ofl/manrope/OFL.txt`) at commit
`99c71a05dd6b9e1224bd42d3ecef52ad91f72f65`. SHA-256: `OFL-DM-Sans.txt` 9af36190332437f5ecd09974de43c1f7c77a310a996cdd8ceb25628b458840e1; `OFL-Manrope.txt` 58172e0c0fac2cda8a37b348164bb55e44b0e69051e557e92b1d3f6910141f7b. The two
copyright years differ between the licence file and the font file as published by Google; both are kept as published.
Checksums are of the unmodified downloads; Git on Windows may convert line endings of the text files.

## Files

Original request (from `apps/web/src/styles.css` before this change):
`https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap`.
That answer lists 38 `@font-face` blocks that point at only 8 distinct variable WOFF2 files, one per family and subset.
The same 8 files, with identical `unicode-range` values, are listed by Google's range form
`...family=DM+Sans:wght@400..700&family=Manrope:wght@400..800&display=swap` (8 blocks), which `styles.css` now mirrors with
only the `src` changed. Requested with a Windows Chrome User-Agent. Google serves the same fonts to other platforms
without one 7-byte `prep` hinting table (and with a slightly different kerning table in `manrope-latin-ext`); the Windows
variant is kept for every platform. Subsets listed by Google: DM Sans latin and latin-ext; Manrope cyrillic-ext,
cyrillic, greek, vietnamese, latin-ext and latin (no greek-ext is served for these families).

| Local file | Family, subset | Weights | Official source (https://fonts.gstatic.com/s/...) | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `dm-sans-latin-ext.woff2` | DM Sans, latin-ext | 400 700 | `dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu6-K6h9Q.woff2` | 18228 | `a5d38fe99f930275684999b462c7123faa063d9e44e73b4b241723d884aa0f49` |
| `dm-sans-latin.woff2` | DM Sans, latin | 400 700 | `dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu0-K4.woff2` | 36932 | `9fea608a947e67020c33cad9a6fe3d60c54119dfb8cff87768a8117a15ed7543` |
| `manrope-cyrillic-ext.woff2` | Manrope, cyrillic-ext | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggqxSuXd.woff2` | 2588 | `3c09135e88bbfcd848e99be137710afbb615a8d9a73c5c48e6cb0245a162af1d` |
| `manrope-cyrillic.woff2` | Manrope, cyrillic | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggOxSuXd.woff2` | 14352 | `447c49583b1b735cc6f566151db1d24354cec41076c55dd98455cfbde9e806c1` |
| `manrope-greek.woff2` | Manrope, greek | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggSxSuXd.woff2` | 9268 | `e507c109c31789b33994646b457ee288639324516357250607c9b1398186e069` |
| `manrope-vietnamese.woff2` | Manrope, vietnamese | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggixSuXd.woff2` | 8388 | `dbf64d973b3987844df30992c93f47d24ac8935ee8c9b1e320942aeb1b367703` |
| `manrope-latin-ext.woff2` | Manrope, latin-ext | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggmxSuXd.woff2` | 15160 | `2f7335119075b2079f1d882530bbc18728461612bf90743203d73a74a48f4d9b` |
| `manrope-latin.woff2` | Manrope, latin | 400 800 | `manrope/v23/xn7gYHE41ni1AdIRggexSg.woff2` | 24532 | `8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e` |

Total: 129448 bytes (126.4 KiB) for 8 files. `unicode-range` makes the browser fetch only the subsets a page
needs: a Latin-only page loads `dm-sans-latin` and `manrope-latin` (about 60 KiB).

## Updating

Refetch the stylesheet and files from the official sources, keep the files unmodified, replace the `src` URLs and update
the sizes and checksums here, keep the licence files with them.
