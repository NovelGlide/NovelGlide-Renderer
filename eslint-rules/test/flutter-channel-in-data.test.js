import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../flutter-channel-in-data.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const CHANNEL = '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
const LOOKUP_SERVICE = 'src/features/lookup/domain/services/LookupService.ts';
const LOOKUP_IMPL = 'src/features/lookup/data/repositories/LookupHostRepositoryImpl.ts';

ruleTester.run('novel-glide/flutter-channel-in-data', rule, {
    valid: [
        // A data/ file of any module, each kind, and app/.
        { filename: LOOKUP_IMPL, code: `import { FlutterChannelDataSource } from '${CHANNEL}';` },
        { filename: 'src/features/lookup/data/data_sources/LookupX.ts', code: `import type { FlutterChannelDataSource } from '${CHANNEL}';` },
        { filename: 'src/core/flutter/data/data_sources/FlutterLog.ts', code: "import { FlutterChannelDataSource } from './FlutterChannelDataSource';" },
        { filename: 'src/app/AppContainer.ts', code: "import { FlutterChannelDataSource } from '../core/flutter/data/data_sources/FlutterChannelDataSource';" },
        // Another core/flutter file is free.
        { filename: LOOKUP_SERVICE, code: "import { FlutterFoo } from '../../../../core/flutter/domain/entities/FlutterFoo';" },
        // window.communicationService in app/, and other window members anywhere.
        { filename: 'src/app/AppContainer.ts', code: 'window.communicationService = channel;' },
        { filename: 'src/app/AppContainer.ts', code: 'const { communicationService } = window;' },
        { filename: 'src/app/AppContainer.ts', code: 'window.foliateReaderRepository = repository;' },
        { filename: LOOKUP_IMPL, code: 'window.appApi.postMessage(x);' },
        { filename: LOOKUP_IMPL, code: 'window[name] = 1;' },
        { filename: LOOKUP_IMPL, code: 'other.communicationService = 1;' },
        { filename: LOOKUP_IMPL, code: 'const { appApi } = window;' },
        { filename: LOOKUP_IMPL, code: '({ a } = window);' },
        { filename: LOOKUP_IMPL, code: 'const [communicationService] = window;' },
    ],
    invalid: [
        // The channel from domain/, types/ and a misplaced file.
        { filename: LOOKUP_SERVICE, code: `import { FlutterChannelDataSource } from '${CHANNEL}';`, errors: [{ messageId: 'channelOutsideData' }] },
        { filename: LOOKUP_SERVICE, code: `import type { FlutterChannelDataSource } from '${CHANNEL}';`, errors: [{ messageId: 'channelOutsideData' }] },
        { filename: 'src/core/flutter/types/x.d.ts', code: "import type { FlutterChannelDataSource } from '../data/data_sources/FlutterChannelDataSource';", errors: 1 },
        { filename: 'src/features/lookup/LookupX.ts', code: "import { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';", errors: 1 },
        // window.communicationService outside app/, every form.
        { filename: LOOKUP_IMPL, code: 'window.communicationService = x;', errors: [{ messageId: 'windowOutsideApp' }] },
        { filename: LOOKUP_IMPL, code: "globalThis['communicationService'].receive(x);", errors: 1 },
        { filename: LOOKUP_IMPL, code: '(window as Window).communicationService.receive(x);', errors: 1 },
        { filename: LOOKUP_IMPL, code: 'window!.communicationService;', errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'window.foliateReaderRepository.view;', errors: 1 },
        { filename: LOOKUP_IMPL, code: 'const { communicationService } = window;', errors: 1 },
        { filename: LOOKUP_IMPL, code: 'let c; ({ communicationService: c } = window);', errors: 1 },
        { filename: 'src/core/flutter/data/data_sources/FlutterChannelDataSource.ts', code: 'window.communicationService = this;', errors: 1 },
    ],
});
