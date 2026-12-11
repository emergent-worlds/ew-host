/**
 * What a page built on contract 1.9 (5a264db) accepts from its host, frozen. A 1.9 host sends a page exactly what a 1.8
 * host sends, so its vocabulary is 1.8's; a page on 1.9 may also send `save.request`. A later minor version must send
 * such a page nothing outside it.
 */
import { FOLDER_TYPES_18, HostMessage18 } from './host-message-1.8.js';

export const HostMessage19 = HostMessage18;

/** The message types a page on 1.9 could send. */
export const FOLDER_TYPES_19 = [...FOLDER_TYPES_18, 'save.request'] as const;
