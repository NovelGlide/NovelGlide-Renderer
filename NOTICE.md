# Third-party notices

This repository is licensed under AGPL-3.0-only (see `LICENSE`). The
components below are not: each keeps its own licence, and the AGPL does not
apply to it. A build copies the notices of the data files into `dist/dict/`
next to the data they cover, the licence texts of the bundled packages into
`dist/licenses/`, and `LICENSE` and this file into `dist/`.

| Component | Where | Licence | Notice |
|---|---|---|---|
| foliate-js (John Factotum) | npm dependency installed from GitHub (our fork [NovelGlide/foliate-js](https://github.com/NovelGlide/foliate-js) of [johnfactotum/foliate-js](https://github.com/johnfactotum/foliate-js)), bundled into `dist/index.js` | MIT | `node_modules/foliate-js/LICENSE` |
| kuromoji.js, as `@sglkc/kuromoji` | npm dependency; its dictionary is copied to `dist/dict/` | Apache-2.0 | `node_modules/@sglkc/kuromoji/LICENSE-2.0.txt`; copied to `dist/dict/LICENSE-2.0-kuromoji.txt` |
| mecab-ipadic-2.7.0-20070801 | inside the kuromoji dictionary in `dist/dict/` | The NAIST licence in kuromoji's notice (use, reproduction and distribution permitted; each copy must keep the copyright notice and licence text) | copied to `dist/dict/NOTICE-kuromoji.md` |
| `zhuyin_reading_map.txt` | `test/fixtures/reading_map/`, for the tests only, not in the build | CC BY-SA 4.0 (derived from CC-CEDICT; pinyin-pro, MIT, used at build time) | `test/fixtures/reading_map/NOTICE-zhuyin_reading_map.md` |
| `taiwan_reading_map.txt` | `test/fixtures/reading_map/`, for the tests only, not in the build | CC BY-ND 3.0 TW (three dictionaries of the Ministry of Education, R.O.C.; format conversion only) | `test/fixtures/reading_map/NOTICE-taiwan_reading_map.md` |
| `taiwan_variant_map.txt` | `test/fixtures/reading_map/`, for the tests only, not in the build | CC BY-ND 3.0 TW (a dictionary of the Ministry of Education, R.O.C.; format conversion only) | `test/fixtures/reading_map/NOTICE-taiwan_variant_map.md` |
| `taiwan_extra_reading_map.txt`, `taiwan_extra_variant_map.txt`, `pinyin_extra_reading_map.txt` | `test/fixtures/reading_map/`, for the tests only, not in the build | Unicode License v3, Open Government Data License 1.0 (Taiwan) and Apache-2.0 (derived from Unihan, CNS11643 and OpenCC) | `test/fixtures/reading_map/NOTICE-extra_maps.md` |
| `taiwan_word_readings.txt` | `test/fixtures/reading_map/`, for the tests only, not in the build | CC BY-ND 3.0 TW (《重編國語辭典修訂本》 of the Ministry of Education, R.O.C.; format conversion only) | `test/fixtures/reading_map/NOTICE-taiwan_reading_map.md` |
| Chiron GoRound TC, its zhuyin symbols and tone marks only | `data/zhuyin-font/`, inlined into `dist/main.css` | SIL OFL 1.1 | `data/zhuyin-font/NOTICE.md`; the licence is copied to `dist/licenses/LICENSE-chiron-go-round-tc.txt` |
| MathJax, as `@mathjax/src` | npm dependency, bundled into `dist/formula/worker.js` | Apache-2.0 | `node_modules/@mathjax/src/LICENSE`; copied to `dist/licenses/LICENSE-mathjax.txt` |
| New Computer Modern in MathJax's form, as `@mathjax/mathjax-newcm-font` | npm dependency, bundled into `dist/formula/worker.js`; more symbols are copied to `dist/formula/fonts/` | Apache-2.0 (as its package states) | the same licence text as MathJax |
| awilix | npm dependency, bundled | MIT | `node_modules/awilix/LICENSE.md` |
| zod | npm dependency, bundled | MIT | `node_modules/zod/LICENSE` |
| core-js | npm dependency, bundled (the polyfills the build adds for iOS 15; CLAUDE.md #44) | MIT | `node_modules/core-js/LICENSE` |
| construct-style-sheets-polyfill | npm dependency, bundled (constructable stylesheets for iOS before 16.4; CLAUDE.md #44) | MIT | `node_modules/construct-style-sheets-polyfill/LICENSE.md` |
| async | npm dependency of kuromoji, bundled | MIT | `node_modules/async/LICENSE` |
| doublearray | npm dependency of kuromoji, bundled | MIT | `node_modules/doublearray/LICENSE.txt` |
| fflate | npm dependency of kuromoji, bundled | MIT | `node_modules/fflate/LICENSE` |

The reading maps, the variant maps and the kuromoji dictionary are data files.
Anyone who redistributes one must keep its notice with it. The page reads the
Chinese data from files the host downloads, so the host credits their sources.
The build and test tools in `devDependencies` are not part of the bundle and keep
their own licences.
