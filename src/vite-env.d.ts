/// <reference types="svelte" />
/// <reference types="vite/client" />
declare module '*/prompts.csv' {
  const value: { act: string; prompt: string }[]
  export default value
}

declare module 'virtual:tokenizer-vocabulary' {
  const url: string
  export default url
}
