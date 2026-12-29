// MathJax calls `Object.hasOwn`, which is iOS 15.4 (CLAUDE.md #44). Babel adds a
// polyfill only where our own code uses one.
import 'core-js/actual/object/has-own';

import { AppFormulaWorker } from '@src/app/AppFormulaWorker';

new AppFormulaWorker(globalThis).start();
