const UPI_HANDLES = [
  'ybl', 'ibl', 'axl', 'oksbi', 'okaxis', 'okicici', 'okhdfcbank', 'paytm', 'apl', 'upi',
  'fbl', 'jio', 'kotak', 'icici', 'sbi', 'hdfcbank', 'barodampay', 'waicici', 'wasbi',
  'wahdfcbank', 'waaxis', 'pingpay', 'airtel', 'freecharge', 'mobikwik', 'jupiteraxis',
  'sliceaxis', 'postbank', 'indus', 'rbl', 'citi', 'yesbank', 'hsbc', 'dbs', 'federal',
  'idbi', 'pnb', 'boi', 'cnrb', 'unionbank', 'indianbank', 'centralbank', 'mahb', 'scb',
  'aubank', 'equitas', 'ujjivan', 'bandhan', 'kvb', 'tmb', 'sib', 'cub', 'csb', 'kbl',
  'jkbb', 'payzapp', 'abfspay', 'bajaj', 'axisb', 'idfcbank', 'niyo', 'fi', 'nsdl', 'ippb',
  'myicici', 'pz', 'fam', 'superyes', 'yescred', 'yescurie', 'naviaxis', 'tapicici',
  'shriramhdfcbank', 'ptsbi', 'pthdfc', 'ptaxis', 'ptyes', 'pticici',
].join('|')

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const UPI_HANDLE_PATTERN = new RegExp(`\\b[A-Z0-9._-]{2,256}@(?:${UPI_HANDLES})\\b`, 'gi')
const EXPLICIT_UPI_PATTERN = /\b(?:upi(?:\s*id)?)\s*[:=-]?\s*[A-Z0-9._-]{2,256}@[A-Z0-9.-]{2,64}\b/gi
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
// Match optional leading '+' without `\b\+` (which fails after spaces or start-of-string).
const PHONE_PATTERN = /(?<![\w])(?:\+?\d[\d\s().-]{7,}\d)(?![\w])/g
const NAME_LABEL_PATTERN = /\b(?:my name is|name:|resident:|contact:|mr\.?|mrs\.?|ms\.?|dr\.?)\s+[\p{L}][\p{L}\p{M}'’-]*(?:\s+[\p{L}][\p{L}\p{M}'’-]*)?/giu
const ADDRESS_PATTERN = /\b(?:flat|apt|apartment|house|door|plot)\s*(?:no\.?|number|#)?\s*[A-Z0-9][A-Z0-9/-]*\b/gi
const AADHAAR_PATTERN = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/g

function redactContacts(input: string) {
  return input
    .replace(EMAIL_PATTERN, '[redacted email]')
    .replace(EXPLICIT_UPI_PATTERN, '[redacted upi]')
    .replace(UPI_HANDLE_PATTERN, '[redacted upi]')
    .replace(UUID_PATTERN, '[redacted identifier]')
    .replace(AADHAAR_PATTERN, '[redacted id]')
    .replace(PAN_PATTERN, '[redacted id]')
    .replace(PHONE_PATTERN, '[redacted phone]')
    .replace(NAME_LABEL_PATTERN, '[redacted person]')
}

export function removeContactIdentifiers(input: string) {
  return redactContacts(input).slice(0, 6000)
}

export function removePersonalIdentifiers(input: string) {
  return redactContacts(input)
    .replace(ADDRESS_PATTERN, '[redacted address]')
    .replace(/(?<![\p{L}\p{M}])\p{Lu}[\p{L}\p{M}'’-]*/gu, '[redacted]')
    .slice(0, 6000)
}
