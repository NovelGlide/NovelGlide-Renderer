// Project-local ESLint plugin. Each rule lives in
// its own file and is exported here under the `novel-glide`
// plugin namespace. Wired into eslint.config.js as the `novel-glide`
// plugin.

import asyncNameSuffix from './async-name-suffix.js';
import avoidEmptyCatch from './avoid-empty-catch.js';
import avoidThenInAsync from './avoid-then-in-async.js';
import flutterChannelInData from './flutter-channel-in-data.js';
import layerDirection from './layer-direction.js';
import noDomInDomain from './no-dom-in-domain.js';
import moduleBoundary from './module-boundary.js';
import nameMatchesFolder from './name-matches-folder.js';

export default {
    rules: {
        'async-name-suffix': asyncNameSuffix,
        'avoid-empty-catch': avoidEmptyCatch,
        'avoid-then-in-async': avoidThenInAsync,
        'flutter-channel-in-data': flutterChannelInData,
        'layer-direction': layerDirection,
        'module-boundary': moduleBoundary,
        'name-matches-folder': nameMatchesFolder,
        'no-dom-in-domain': noDomInDomain,
    },
};
