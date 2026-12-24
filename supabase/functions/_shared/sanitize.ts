function redactContacts(input: string) {
  return input
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted email]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '[redacted identifier]')
    .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, '[redacted phone]')
    .replace(/\b(?:my name is|name:|resident:|contact:|mr\.?|mrs\.?|ms\.?)\s+[\p{L}][\p{L}\p{M}'’-]*(?:\s+[\p{L}][\p{L}\p{M}'’-]*)?/giu, '[redacted person]')
}

export function removeContactIdentifiers(input: string) {
  return redactContacts(input).slice(0, 6000)
}

export function removePersonalIdentifiers(input: string) {
  return redactContacts(input)
    .replace(/(?<![\p{L}\p{M}])\p{Lu}[\p{L}\p{M}'’-]*/gu, '[redacted]')
    .slice(0, 6000)
}
