/**
 * What a page built on contract 1.10 (8dacbd9) accepts from its host, frozen. A 1.10 host sends a page what a 1.9 host
 * sends, with the contract version in the hello's `folder`; a page on 1.10 may also send `meter`. A later minor version
 * must send such a page nothing outside it.
 */
import { z } from 'zod';
import { FOLDER_TYPES_19, HostMessage19 } from './host-message-1.9.js';

type Options = (typeof HostMessage19)['options'];
const [hello19, ...rest] = HostMessage19.options as unknown as [Options[0], ...Options[number][]];
const Hello110 = (hello19 as unknown as z.AnyZodObject).extend({
  folder: z.object({ name: z.string(), version: z.string(), kind: z.string(), contract: z.string().optional() }),
});

export const HostMessage110 = z.discriminatedUnion('type', [Hello110, ...(rest as unknown as z.AnyZodObject[])] as never);

/** The message types a page on 1.10 could send. */
export const FOLDER_TYPES_110 = [...FOLDER_TYPES_19, 'meter'] as const;
