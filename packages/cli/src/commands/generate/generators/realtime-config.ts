import type { GeneratorFactoryArgs } from './typings';

export default ({ configEntry: { root } }: GeneratorFactoryArgs) => {
  return {
    description: 'Generate realtime sync config files',
    prompts: [],
    actions: () => {
      return [];
    },
  };
};
