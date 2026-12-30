import type { WideContentPointerEntity } from '../entities/WideContentPointerEntity';
import type { WideContentReleaseEntity } from '../entities/WideContentReleaseEntity';
import type { WideContentDocumentRepository } from '../repositories/WideContentDocumentRepository';
import type { WideContentHostRepository } from '../repositories/WideContentHostRepository';
import type { WideContentTapListener } from '../repositories/WideContentTapListener';

// Max pointer movement (px) between pointerdown and pointerup that still
// counts as a tap rather than a page turn: the same as on a picture.
const TAP_SLOP_PX = 10;

// How long a finger may stay down and still tap: held longer, it selects text.
const TAP_MAX_HOLD_MS = 500;

/**
 * Hands a tapped table or formula to Flutter, which shows it on a page of its own at a
 * size that can be read. Only one the page had to shrink is handed over, and
 * only for a tap: a swipe turns the page, a long press selects text, a tap on a
 * link follows it and one that ends a selection does just that. A tap taken
 * here looks no word up.
 */
export class WideContentTapService implements WideContentTapListener {
    /** Section documents already wired with the pointer listeners (attach-once). */
    private readonly _attachedDocs: WeakSet<Document> = new WeakSet();

    /** Where and when the one finger down went down; null while none could still tap. */
    private _tapOrigin: WideContentPointerEntity | null = null;

    constructor(
        private readonly _wideContentDocumentRepository: WideContentDocumentRepository,
        private readonly _wideContentHostRepository: WideContentHostRepository,
    ) {}

    /** Wires the tap listeners of one section document, once. */
    attachToDoc(doc: Document): void {
        if (this._attachedDocs.has(doc)) {
            return;
        }
        this._attachedDocs.add(doc);
        this._wideContentDocumentRepository.listenTaps(doc, this);
    }

    onContentPointerDown(pointer: WideContentPointerEntity): void {
        // A second finger makes a pinch, and ends the first one's tap too.
        this._tapOrigin = pointer.isPrimary ? pointer : null;
    }

    onContentPointerUp(release: WideContentReleaseEntity): boolean {
        const { content, pointer } = release;
        const origin = this._tapOrigin;
        this._tapOrigin = null;
        if (origin === null || !this._isTap(origin, pointer)
            || release.isTakenByElement || release.isTextSelected
            || this._wideContentDocumentRepository.readRatio(content) === 1) {
            return false;
        }
        this._open(content);
        return true;
    }

    onContentPointerCancel(): void {
        this._tapOrigin = null;
    }

    onBadgePressed(content: Element): void {
        this._open(content);
    }

    private _open(content: Element): void {
        this._sendToHostAsync(content).catch((error: unknown) => {
            // What can't be read opens nothing; reading goes on.
            console.warn(`[WideContent] the tapped content could not be read: ${error}`);
        });
    }

    private _isTap(origin: WideContentPointerEntity, pointer: WideContentPointerEntity): boolean {
        return origin.pointerId === pointer.pointerId
            && Math.hypot(pointer.x - origin.x, pointer.y - origin.y) <= TAP_SLOP_PX
            && pointer.time - origin.time <= TAP_MAX_HOLD_MS;
    }

    private async _sendToHostAsync(content: Element): Promise<void> {
        const repository = this._wideContentDocumentRepository;
        const markup = await repository.readMarkupAsync(content);
        // Nothing opens rather than something with a part missing.
        if (markup !== null) {
            this._wideContentHostRepository
                .sendWideContentClick(repository.readKind(content), markup);
        }
    }
}
