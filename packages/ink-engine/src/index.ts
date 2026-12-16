// @winlinaung/ink-engine — convenience entry: the DOM-free core plus the web
// note store's identity (NOT the DOM engine/renderer — import those from
// '@winlinaung/ink-engine/web').
export * from './core';
export { defaultNoteStore, NOTES_DB_NAME, NOTES_DB_VERSION } from './web/noteStore';
