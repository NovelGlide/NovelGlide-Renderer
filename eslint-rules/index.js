// Project-local ESLint plugin. Each rule lives in
// its own file and is exported here under the `novel-glide`
// plugin namespace. Wired into eslint.config.js as the `novel-glide`
// plugin.

import asyncNameSuffix from './async-name-suffix.js';
import avoidEmptyCatch from './avoid-empty-catch.js';
import avoidThenInAsync from './avoid-then-in-async.js';
import crossFolderImport from './cross-folder-import.js';
import featureDependencyDirection from './feature-dependency-direction.js';
import flutterChannelInService from './flutter-channel-in-service.js';
import nameMatchesFolder from './name-matches-folder.js';

export default {
    rules: {
        'async-name-suffix': asyncNameSuffix,
        'avoid-empty-catch': avoidEmptyCatch,
        'avoid-then-in-async': avoidThenInAsync,
        'cross-folder-import': crossFolderImport,
        'feature-dependency-direction': featureDependencyDirection,
        'flutter-channel-in-service': flutterChannelInService,
        'name-matches-folder': nameMatchesFolder,
    },
};
