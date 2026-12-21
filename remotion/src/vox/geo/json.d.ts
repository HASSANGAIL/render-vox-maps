// Large data files: typed as unknown so tsc does not have to infer megabytes of JSON.
declare module '*.json' {
  const value: unknown;
  export default value;
}
