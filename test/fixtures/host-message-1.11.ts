/**
 * What a page built on contract 1.11 (59f09cd) accepts from its host, frozen. A 1.11 host sends a page what a 1.10 host
 * sends; a page on 1.11 may also send `copy.request` with a `version`. A later minor version must send such a page nothing
 * outside it.
 */
import { FOLDER_TYPES_110, HostMessage110 } from './host-message-1.10.js';

export const HostMessage111 = HostMessage110;

/** The message types a page on 1.11 could send. */
export const FOLDER_TYPES_111 = FOLDER_TYPES_110;
