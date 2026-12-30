# Notice: taiwan_variant_map.txt

`taiwan_variant_map.txt` lists variant Chinese characters (異體字) and the
standard ones (正字) they stand for. It is **not** covered by this repository's
AGPL-3.0 licence. It keeps the licence of the data it comes from.

## Source and licence

The pairs come from a dictionary of the Ministry of Education, R.O.C.
(中華民國教育部): the entries that say a character is 「某」的異體字.

- 《重編國語辭典修訂本》 https://dict.revised.moe.edu.tw/

It is published under the Creative Commons Attribution-NoDerivatives 3.0
Taiwan licence (創用CC 姓名標示-禁止改作 3.0 臺灣, CC BY-ND 3.0 TW,
https://creativecommons.org/licenses/by-nd/3.0/tw/).

## Changes

Format conversion only, as the Ministry's terms of use allow (使用說明 §一(四)):
the pairs are reproduced as the dictionary gives them, only laid out one
variant per line. The content is not modified. The file header records the
source; keep it when you copy or redistribute the file. The few pairs the
dictionary does not have are in the renderer's code
(`ReadingAidZhVariantMapper`), never in this file.

## Redistribution

Because of the no-derivatives term, do not edit the pairs. Any copy of this
file, in a bundle or on its own, must keep its header, be accompanied by this
notice, and credit the Ministry of Education.
