import fs from 'node:fs';
import path from 'node:path';
import type { Context } from '../../models/context';
import type { CommandResult } from '../../models/command';
import type { Params } from './command';
import { askGenerator } from './utils/askGenerator';
import { askConfigEntry } from './utils/askConfigEntry';

import { runGenerator } from '../../library/generate/runGenerator';

import './utils/registerPromptModules';

const getConfigContent = (appName: string) => `import type { RealtimeSyncConfig } from './realtime.config';

export const realtimeSyncConfig: RealtimeSyncConfig = {
  appName: '${appName}',
  url: 'ws://localhost:8081',
  port: 8081,
  syncableStores: [],
};
`;

const getTypesContent = () => `export type RealtimeSyncConfig = {
  appName: string;
  url: string;
  port: number;
  syncableStores: string[];
};
`;

const generateRealtimeConfig = async (context: Context, appName?: string): Promise<CommandResult> => {
  const rootDir = process.cwd();
  const configPath = path.join(rootDir, 'realtime.config.ts');
  const modulePath = path.join(rootDir, 'realtime-sync.config.ts');

  if (fs.existsSync(configPath) || fs.existsSync(modulePath)) {
    return {
      status: 'ok',
      message: 'Realtime config already exists',
    };
  }

  let projectName = appName || 'app';
  try {
    projectName = appName || Object.keys(context.config.get().projects || {})[0] || 'app';
  } catch {
    // allow generating config even outside tramvai project
  }

  fs.writeFileSync(configPath, getTypesContent(), 'utf8');
  fs.writeFileSync(modulePath, getConfigContent(projectName), 'utf8');

  return {
    status: 'ok',
  };
};

export default async function generate(
  context: Context,
  { generator: generatorName, target }: Params
): Promise<CommandResult> {
  if (generatorName === 'realtime-config' || target === 'realtime-config') {
    const appName = generatorName === 'realtime-config' ? target : undefined;
    return generateRealtimeConfig(context, appName);
  }

  const configEntry = await askConfigEntry(context, target);
  const generator = await askGenerator(generatorName, { configEntry });

  return runGenerator(generator, {
    dataForActions: {
      configEntry,
    },
    promptsAnswers: [],
  });
}
