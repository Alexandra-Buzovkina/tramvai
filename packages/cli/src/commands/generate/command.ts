import { CLICommand } from '../../models/command';

export type GeneratorName = 'action' | 'reducer' | 'component' | 'page' | 'bundle' | 'module' | 'realtime-config';
export type Params = {
  generator?: GeneratorName | string;
  target?: string;
};

class GenerateCommand extends CLICommand<Params> {
  name = 'generate';

  description =
    'Command for code generation\n' +
    '  [target] - application name\n' +
    '  [generator] - action|reducer|bundle|component|page|module|realtime-config';

  command = 'generate [target] [generator]';

  options = [];

  alias = 'g';

  validators() {
    return [
      (context: any, parameters: Params) => {
        if (parameters?.generator === 'realtime-config' || parameters?.target === 'realtime-config') {
          return Promise.resolve({ name: 'checkConfigExists', status: 'ok' });
        }
        return require('../../validators/commands/checkConfigExists').checkConfigExists(
          context,
          parameters
        );
      },
    ];
  }

  action(parameters: Params) {
    // used require for lazy code execution
    return require('./generate').default(this.context, parameters);
  }
}

export default GenerateCommand;
