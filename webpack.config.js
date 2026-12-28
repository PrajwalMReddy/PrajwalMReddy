const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
    entry: './src/index.js',
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'bundle.js',
        publicPath: '/', // important for routing
    },
    resolve: {
        alias: {
            '@public': path.resolve(__dirname, 'public'),
        },
        extensions: ['.js', '.jsx', '.json'], // ensure JSX files are handled
    },
    module: {
        rules: [
            {
                test: /\.jsx?$/, // .js and .jsx files
                exclude: /node_modules/,
                use: {
                    loader: 'babel-loader',
                },
            },
            {
                test: /\.(png|jpe?g|gif|svg)$/i,
                type: 'asset/resource',
                generator: {
                    filename: 'assets/images/[name][ext]', // ensure image output path
                },
            },
            {
                test: /\.css$/i,
                use: ['style-loader', 'css-loader'],
            },
        ],
    },
    plugins: [
        new HtmlWebpackPlugin({
            template: './public/index.html',
        }),
        new CopyPlugin({
            patterns: [
                {
                    from: path.resolve(__dirname, 'public/manifest.json'),
                    to: 'manifest.json',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/sw.js'),
                    to: 'sw.js',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/settings-bridge.html'),
                    to: 'settings-bridge.html',
                },
                {
                    from: path.resolve(__dirname, 'public/icons'),
                    to: 'icons',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/robots.txt'),
                    to: 'robots.txt',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/hurricane.ico'),
                    to: 'hurricane.ico',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/hurricane.png'),
                    to: 'hurricane.png',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/photography'),
                    to: 'photography',
                    // Git leaves the photos out, so a deploy without them must fail rather than go live
                    noErrorOnMissing: !process.env.VERCEL,
                },
                {
                    from: path.resolve(__dirname, 'public/projects'),
                    to: 'projects',
                    noErrorOnMissing: true,
                },
                {
                    from: path.resolve(__dirname, 'public/img'),
                    to: 'img',
                    noErrorOnMissing: true,
                },
                // Fonts, character maps and image decoders for the Library's PDF viewer
                ...['cmaps', 'standard_fonts', 'wasm', 'iccs'].map((dir) => ({
                    from: path.resolve(__dirname, 'node_modules/pdfjs-dist', dir),
                    to: `pdfjs/${dir}`,
                })),
                // Recognizes the words on scanned pages in the Library, in Kannada and English
                {
                    from: path.resolve(__dirname, 'node_modules/tesseract.js/dist/worker.min.js'),
                    to: 'tesseract/worker.min.js',
                },
                {
                    from: 'tesseract-core*-lstm.wasm.js',
                    context: path.resolve(__dirname, 'node_modules/tesseract.js-core'),
                    to: 'tesseract/[name][ext]',
                },
                ...['kan', 'eng'].map((lang) => ({
                    from: path.resolve(__dirname, `node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`),
                    to: `tesseract/${lang}.traineddata.gz`,
                    toType: 'file',
                })),
                // Reads the Library's PDFs aloud: what runs the voices, and the Kannada voice (scripts/build-voices.py)
                {
                    from: 'ort-wasm-simd-threaded.jsep.*',
                    context: path.resolve(__dirname, 'node_modules/@huggingface/transformers/dist'),
                    to: 'speech/runtime/[name][ext]',
                },
                {
                    from: path.resolve(__dirname, 'speech-voices'),
                    to: 'speech/models',
                    // Git leaves it out, as with the photos
                    noErrorOnMissing: !process.env.VERCEL,
                },
                {
                    from: path.resolve(__dirname, 'public/research'),
                    to: 'research',
                    noErrorOnMissing: true,
                },
            ],
        }),
    ],
    devServer: {
        historyApiFallback: true,
        static: {
            directory: path.resolve(__dirname, 'public'),
            watch: false,
        },
        proxy: [
            {
                context: ['/api'],
                target: 'http://localhost:3000',
                changeOrigin: true,
            },
            {
                context: ['/sitemap.xml'],
                target: 'http://localhost:3000',
                changeOrigin: true,
                pathRewrite: { '^/sitemap.xml': '/api/sitemap.xml' },
            },
        ],
    },
    mode: 'production',
};

