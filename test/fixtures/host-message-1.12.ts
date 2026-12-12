/**
 * What a page built on contract 1.12 (97d460a) accepts from its host, frozen. A 1.12 host sends a page what a 1.11 host
 * sends, with `prefs.changed` to a page whose ready reported 1.12; a page on 1.12 may also send `status.set` and
 * `tunnel.stop`, and its ready carries its contract. A later minor version must send such a page nothing outside it.
 */
import { z } from 'zod';
import { FOLDER_TYPES_111, HostMessage111 } from './host-message-1.11.js';

const PrefsChanged112 = z.object({ ew: z.literal(2), type: z.literal('prefs.changed'), prefs: z.record(z.unknown()) }).strict();

export const HostMessage112 = z.discriminatedUnion('type', [...(HostMessage111.options as unknown as z.AnyZodObject[]), PrefsChanged112] as never);

/** The message types a page on 1.12 could send. */
export const FOLDER_TYPES_112 = [...FOLDER_TYPES_111, 'status.set', 'tunnel.stop'] as const;
