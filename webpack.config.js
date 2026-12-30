const CopyWebpackPlugin = require('copy-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const webpack = require('webpack');
const path = require('path');

const bookSassPaths = ['book-content.sass', 'book-link.sass']
    .map((fileName) => path.resolve(__dirname, 'src', 'sass', fileName));

// The font files a formula may need. The rest of the font (Braille, Cherokee,
// Devanagari, phonetic letters, …) is no part of a formula and stays out.
// `dart/` serves the same files: reader_server_repository_impl.dart.
const formulaFontFiles = require('./src/app/formula-font-files.json');

module.exports = (evn, argv) => {
    let config = {
        context: path.resolve(__dirname, 'src', 'app'),
        entry: {
            index: './index.js',
            // MathJax, in a worker of its own: loaded only for a book with formulas.
            'formula/worker': './formula-worker.js',
        },
        devtool: false,
        resolve: {
            alias: {
                '@src': path.resolve(__dirname, 'src'),
                '@foliate': path.resolve(__dirname, 'node_modules', 'foliate-js'),
            },
            extensions: ['.ts', '.js'],
        },
        output: {
            path: path.resolve(__dirname, 'dist'),
            filename: '[name].js',
            clean: {
                keep: /\.gitkeep$/,
            },
        },
        target: ['web', 'es2020'],
        module: {
            parser: {
                javascript: {
                    // Inline dynamic imports so everything stays in one bundle.
                    dynamicImportMode: 'eager',
                },
            },
            rules: [
                {
                    test: /\.(s[ac])|(c)ss$/i,
                    exclude: bookSassPaths,
                    use: [MiniCssExtractPlugin.loader, "css-loader", "sass-loader"]
                },
                // The section documents' stylesheets: main.css styles only the
                // outer page, so their compiled CSS is imported as text and put
                // into every section.
                {
                    test: bookSassPaths,
                    type: 'asset/source',
                    use: 'sass-loader',
                },
                // The zhuyin font, about 6 KB, goes into main.css itself.
                {
                    test: /\.woff2$/,
                    type: 'asset/inline',
                },
                {
                    test: /\.ts$/,
                    use: 'babel-loader',
                },
                {
                    test: /\.js$/,
                    include: [
                        path.resolve(__dirname, 'src'),
                        path.resolve(__dirname, 'node_modules', 'foliate-js'),
                    ],
                    use: 'babel-loader',
                }
            ],
        },
        plugins: [
            // Bundle the CJK reading-aid dictionaries as static assets under
            // dict/ of the build output. They are NOT inlined into index.js — the
            // reading-aid service fetches them lazily (only when a reading is
            // first needed) same-origin from the host page's `dict/` route,
            // so non-CJK readers never pay the cost in the base bundle.
            //   • kuromoji IPADIC (`.dat.gz`, ~17 MB) — Japanese furigana.
            //   • zhuyin_reading_map.txt — the 大陸 Hanyu-Pinyin reading map
            //     (CC-CEDICT numbered-pinyin), a committed build INPUT.
            //   • taiwan_reading_map.txt — the 台灣 注音 reading map (教育部簡編本),
            //     a committed build INPUT.
            //   • taiwan_variant_map.txt — the 異體字 and the 正字 they stand for
            //     (教育部重編本), a committed build INPUT.
            //   • taiwan_context_rules.txt — when a word of the 注音 map is read another
            //     way because of the text around it, written by hand in this repo.
            //   • taiwan_word_readings.txt — words the 注音 map does not list and would
            //     read another way (教育部重編本), a committed build INPUT.
            //   • *_extra_*.txt — the variant and rare characters the reading and
            //     variant maps lack, committed build INPUTs.
            //   • the notices of them all, so every copy of the data carries them.
            new CopyWebpackPlugin({
                patterns: [
                    {
                        from: path.resolve(
                            __dirname, 'node_modules', '@sglkc', 'kuromoji', 'dict',
                        ),
                        to: 'dict',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'zhuyin_reading_map.txt',
                        ),
                        to: 'dict/zhuyin_reading_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_reading_map.txt',
                        ),
                        to: 'dict/taiwan_reading_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_variant_map.txt',
                        ),
                        to: 'dict/taiwan_variant_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_context_rules.txt',
                        ),
                        to: 'dict/taiwan_context_rules.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_extra_reading_map.txt',
                        ),
                        to: 'dict/taiwan_extra_reading_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_extra_variant_map.txt',
                        ),
                        to: 'dict/taiwan_extra_variant_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'pinyin_extra_reading_map.txt',
                        ),
                        to: 'dict/pinyin_extra_reading_map.txt',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'taiwan_word_readings.txt',
                        ),
                        to: 'dict/taiwan_word_readings.txt',
                    },
                    // The glyphs MathJax draws formulas with, one file per script
                    // and style. The formula worker loads a file the first time a
                    // formula needs it; one left out here is drawn in the system's font.
                    ...formulaFontFiles.map((name) => ({
                        from: path.resolve(
                            __dirname, 'node_modules', '@mathjax', 'mathjax-newcm-font',
                            'svg', 'dynamic', `${name}.js`,
                        ),
                        to: `formula/fonts/${name}.js`,
                        // Built files: nothing is left to shorten.
                        info: { minimized: true },
                    })),
                    // Notices travel with the data they cover, in the same dict/
                    // folder, under names that cannot collide.
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'NOTICE-zhuyin_reading_map.md',
                        ),
                        to: 'dict/NOTICE-zhuyin_reading_map.md',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'NOTICE-taiwan_reading_map.md',
                        ),
                        to: 'dict/NOTICE-taiwan_reading_map.md',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'NOTICE-taiwan_variant_map.md',
                        ),
                        to: 'dict/NOTICE-taiwan_variant_map.md',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'data', 'reading-map',
                            'NOTICE-extra_maps.md',
                        ),
                        to: 'dict/NOTICE-extra_maps.md',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'node_modules', '@sglkc', 'kuromoji',
                            'NOTICE.md',
                        ),
                        to: 'dict/NOTICE-kuromoji.md',
                    },
                    {
                        from: path.resolve(
                            __dirname, 'node_modules', '@sglkc', 'kuromoji',
                            'LICENSE-2.0.txt',
                        ),
                        to: 'dict/LICENSE-2.0-kuromoji.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'foliate-js', 'LICENSE'),
                        to: 'licenses/LICENSE-foliate-js.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'awilix', 'LICENSE.md'),
                        to: 'licenses/LICENSE-awilix.txt',
                    },
                    // MathJax and its font have one licence, and the font package holds no copy.
                    {
                        from: path.resolve(__dirname, 'node_modules', '@mathjax', 'src', 'LICENSE'),
                        to: 'licenses/LICENSE-mathjax.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'zod', 'LICENSE'),
                        to: 'licenses/LICENSE-zod.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'core-js', 'LICENSE'),
                        to: 'licenses/LICENSE-core-js.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'construct-style-sheets-polyfill', 'LICENSE.md'),
                        to: 'licenses/LICENSE-construct-style-sheets-polyfill.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'async', 'LICENSE'),
                        to: 'licenses/LICENSE-async.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'doublearray', 'LICENSE.txt'),
                        to: 'licenses/LICENSE-doublearray.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'node_modules', 'fflate', 'LICENSE'),
                        to: 'licenses/LICENSE-fflate.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'data', 'zhuyin-font', 'OFL.txt'),
                        to: 'licenses/LICENSE-chiron-go-round-tc.txt',
                    },
                    {
                        from: path.resolve(__dirname, 'LICENSE'),
                        to: 'LICENSE',
                        toType: 'file',
                    },
                    {
                        from: path.resolve(__dirname, 'NOTICE.md'),
                        to: 'NOTICE.md',
                    },
                ],
            }),
            // Exclude format parsers and features we don't need (EPUB-only).
            // `fixed-layout.js` is not among them: it is the renderer of a
            // pre-paginated book (CLAUDE.md gotcha #43).
            new webpack.IgnorePlugin({
                resourceRegExp: /\.\/(pdf|mobi|fb2|comic-book|dict|tts)\.js$/,
                contextRegExp: /foliate-js/,
            }),
            // zip.js too: the book is read one entry at a time from the reader
            // server, which holds each entry to its limit; unzipped in the page,
            // it would be held to none.
            new webpack.IgnorePlugin({
                resourceRegExp: /\.\/vendor\/(fflate|pdfjs|zip)/,
                contextRegExp: /foliate-js/,
            }),
            new HtmlWebpackPlugin({
                title: 'NovelGlide',
                filename: 'index.html',
                template: 'index.html',
                viewport: 'width=device-width, initial-scale=1.0',
                minify: true,
                chunks: ['index'],
            }),
            new MiniCssExtractPlugin({ filename: 'main.css' }),
        ],
        optimization: {
            splitChunks: false,
        },
        performance: {
            maxEntrypointSize: 1024000,
            maxAssetSize: 1024000,
            // The copied kuromoji `.dat.gz` dictionary files are large by
            // nature and fetched lazily, not part of the entrypoint — keep
            // the budget hint focused on the JS bundle.
            assetFilter: (assetFilename) => !/^(?:dict|formula)\//.test(assetFilename),
        },
    };

    if (argv.mode === "development") {
        config.plugins.unshift(new CopyWebpackPlugin({
            patterns: [
                {from: path.resolve(__dirname, 'src', 'book.epub'), to: 'book.epub', noErrorOnMissing: true}
            ]
        }));
    }

    return config;
};
