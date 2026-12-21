// Site shim for the post-quantum engines. The crypto module is deliberately
// NOT on the toolkit's root barrel — importing via the /crypto subpath here
// keeps the ML-KEM bundle on this tool page only.
export { encryptPqc, decryptPqc, inspectEnvelope } from '@winlinaung/pdf-toolkit/crypto';
export type { InspectedEnvelope } from '@winlinaung/pdf-toolkit/crypto';
