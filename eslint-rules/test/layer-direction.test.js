import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../layer-direction.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const LOOKUP = 'src/features/lookup';
const SERVICE = `${LOOKUP}/domain/services/LookupService.ts`;
const ENTITY = `${LOOKUP}/domain/entities/LookupRectEntity.ts`;
const EXCEPTION = `${LOOKUP}/domain/exceptions/LookupFailedError.ts`;
const REPOSITORY = `${LOOKUP}/domain/repositories/LookupHostRepository.ts`;
const DTO = `${LOOKUP}/data/data_transfer_objects/LookupRectDto.ts`;
const IMPL = `${LOOKUP}/data/repositories/LookupHostRepositoryImpl.ts`;
const DATA_SOURCE = `${LOOKUP}/data/data_sources/LookupCaretDataSource.ts`;

ruleTester.run('novel-glide/layer-direction', rule, {
    valid: [
        // domain/services/ reaches every domain/ kind.
        { filename: SERVICE, code: "import { LookupRectEntity } from '../entities/LookupRectEntity';" },
        { filename: SERVICE, code: "import type { LookupHostRepository } from '../repositories/LookupHostRepository';" },
        { filename: SERVICE, code: "import { LookupFailedError } from '../exceptions/LookupFailedError';" },
        { filename: SERVICE, code: "import { LookupFinder } from './LookupFinder';" },
        // Entities and exceptions reach each other.
        { filename: ENTITY, code: "import { LookupModeEnum } from './LookupModeEnum';" },
        { filename: EXCEPTION, code: "import { LookupModeEnum } from '../entities/LookupModeEnum';" },
        // A repository interface reaches entities, exceptions and listeners.
        { filename: REPOSITORY, code: "import type { LookupRectEntity } from '../entities/LookupRectEntity';" },
        { filename: REPOSITORY, code: "import type { LookupTapListener } from './LookupTapListener';" },
        // data/ reaches domain/ and its own data/.
        { filename: IMPL, code: "import type { LookupTapListener } from '../../domain/repositories/LookupTapListener';" },
        { filename: IMPL, code: "import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';" },
        { filename: IMPL, code: "import type { LookupHostRepository } from '../../domain/repositories/LookupHostRepository';" },
        { filename: IMPL, code: "import { LookupCaretDataSource } from '../data_sources/LookupCaretDataSource';" },
        { filename: DATA_SOURCE, code: "import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';" },
        { filename: DTO, code: "import { LookupRectEntity } from '../../domain/entities/LookupRectEntity';" },
        // Another module's entities, from an entity.
        { filename: ENTITY, code: "import { FoliateFooEntity } from '../../../../core/foliate/domain/entities/FoliateFooEntity';" },
        // domain/ imports foliate as types, and overlayer.js as a value.
        { filename: SERVICE, code: "import type { View } from '@foliate/view.js';" },
        { filename: SERVICE, code: "import { type View } from '@foliate/view.js';" },
        { filename: SERVICE, code: "import { type View, type Overlay } from '@foliate/view.js';" },
        { filename: SERVICE, code: "type V = import('@foliate/view.js').View;" },
        { filename: SERVICE, code: "export type { View } from '@foliate/view.js';" },
        { filename: SERVICE, code: "import { Overlayer } from '@foliate/overlayer.js';" },
        // data/ imports foliate as values.
        { filename: IMPL, code: "import { View } from '@foliate/view.js';" },
        { filename: DATA_SOURCE, code: "import '@foliate/view.js';" },
        // app/, types/ and files outside the classification are not looked at.
        { filename: 'src/app/AppContainer.ts', code: "import { View } from '@foliate/view.js';" },
        { filename: `${LOOKUP}/types/LookupCaretDocument.d.ts`, code: "import { X } from '../data/repositories/X';" },
        { filename: 'src/sass/x.ts', code: "import { X } from '../features/lookup/data/repositories/X';" },
    ],
    invalid: [
        // data/ never imports a Service: a repository holds no rule of a feature.
        { filename: IMPL, code: "import type { LookupService } from '../../domain/services/LookupService';", errors: [{ messageId: 'dataImportsService' }] },
        { filename: DATA_SOURCE, code: "import { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';", errors: [{ messageId: 'dataImportsService' }] },
        { filename: DTO, code: "type S = import('../../domain/services/LookupService').LookupService;", errors: [{ messageId: 'dataImportsService' }] },
        // domain/ imports data/, its own module or another, types included.
        { filename: SERVICE, code: "import { LookupHostRepositoryImpl } from '../../data/repositories/LookupHostRepositoryImpl';", errors: [{ messageId: 'domainImportsData' }] },
        { filename: SERVICE, code: "import type { LookupRectDto } from '../../data/data_transfer_objects/LookupRectDto';", errors: [{ messageId: 'domainImportsData' }] },
        { filename: ENTITY, code: "import { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';", errors: [{ messageId: 'domainImportsData' }] },
        { filename: REPOSITORY, code: "type X = import('../../data/data_sources/LookupCaretDataSource').LookupCaretDataSource;", errors: [{ messageId: 'domainImportsData' }] },
        // Entities and exceptions import services or repositories.
        { filename: ENTITY, code: "import { LookupFinder } from '../services/LookupFinder';", errors: [{ messageId: 'kindImportsHigher' }] },
        { filename: ENTITY, code: "import type { LookupHostRepository } from '../repositories/LookupHostRepository';", errors: [{ messageId: 'kindImportsHigher' }] },
        { filename: EXCEPTION, code: "import { LookupService } from '../services/LookupService';", errors: [{ messageId: 'kindImportsHigher' }] },
        { filename: EXCEPTION, code: "import type { LookupHostRepository } from '../repositories/LookupHostRepository';", errors: [{ messageId: 'kindImportsHigher' }] },
        // Another module's service, from an entity.
        { filename: ENTITY, code: "import { FoliateFoo } from '../../../../core/foliate/domain/services/FoliateFoo';", errors: [{ messageId: 'kindImportsHigher' }] },
        // A repository interface imports a service.
        { filename: REPOSITORY, code: "import type { LookupWordMatcher } from '../services/LookupWordMatcher';", errors: [{ messageId: 'kindImportsHigher' }] },
        // A DTO imports a data source or a repository.
        { filename: DTO, code: "import { LookupCaretDataSource } from '../data_sources/LookupCaretDataSource';", errors: [{ messageId: 'kindImportsHigher' }] },
        { filename: DTO, code: "import { LookupHostRepositoryImpl } from '../repositories/LookupHostRepositoryImpl';", errors: [{ messageId: 'kindImportsHigher' }] },
        // domain/ imports a foliate value, every form.
        { filename: SERVICE, code: "import { View } from '@foliate/view.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: SERVICE, code: "import { type View, makeBook } from '@foliate/view.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: ENTITY, code: "import '@foliate/view.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: SERVICE, code: "const m = import('@foliate/view.js');", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: SERVICE, code: "export { View } from '@foliate/view.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: SERVICE, code: "export * from '@foliate/view.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        { filename: SERVICE, code: "import { FootnoteHandler } from '@foliate/footnotes.js';", errors: [{ messageId: 'foliateValueInDomain' }] },
        // The path counts from the last /src/.
        { filename: `/work/src/clone/${SERVICE}`, code: "import { X } from '../../data/repositories/X';", errors: 1 },
    ],
});
