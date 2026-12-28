// TypeScript 7 requires explicit declarations for non-JS side-effect imports
// (the JS compiler tolerated `import './globals.css'` bare).
declare module '*.css';
