// The one piece of Node the tests use: reading a style sheet from disk. Declared here so the
// app's code keeps compiling without Node's types, and so can't lean on Node by accident.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
