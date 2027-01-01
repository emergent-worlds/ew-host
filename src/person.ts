/**
 * The word by which a page knows who is playing (1.22's `person.who`; command-center #575). Every host makes it here, so that
 * a person is the same to one Reality on each of their devices, in a session of the cloud and beside an assistant, and another
 * in every other Reality. The account's own id is the key and is never told: a page cannot find it from the word, nor the same
 * person in two Realities.
 */
export async function personWord(accountId: string, realityId: string): Promise<string> {
  const bytes = new TextEncoder(), key = await crypto.subtle.importKey('raw', bytes.encode(accountId), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const word = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(`ew.person.v1:${realityId}`)));
  return `p-${[...word.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
