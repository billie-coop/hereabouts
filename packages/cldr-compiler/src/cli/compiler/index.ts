import yargs from 'yargs';
import { runData } from './data';
import { runDump } from './dump';
import { runInfo } from './info';
import { runSchema } from './schema';
import { getProjectInfo } from './util';

/**
 * Entry point for cldr-compiler command line.
 */
export const main = () => {
  const pkg = getProjectInfo();

  yargs(process.argv.slice(2))
    .command('info', 'Show build and data information', (y: yargs.Argv) => y, runInfo)

    .command(
      'data',
      'Compile the locale data',
      (y: yargs.Argv) =>
        y
          .option('o', {
            alias: 'out',
            required: true,
            description: 'Directory for the data modules',
          })
          .option('j', { alias: 'json', description: 'Directory for one JSON file per language' })
          .option('l', {
            alias: 'lang',
            description: 'Comma-delimited list of languages to include',
          })
          .option('p', {
            alias: 'patch',
            description: 'Patch data before generating the locale data',
          })
          .option('v', { alias: 'verbose', boolean: true, description: 'Verbose mode' }),
      runData,
    )

    .command(
      'dump',
      "Dump a language's JSON locale data (from data --json)",
      (y: yargs.Argv) =>
        y
          .option('p', { alias: 'pack', required: true, description: 'Path to the JSON file' })
          .option('i', { alias: 'indices', description: 'Show string indices' }),
      runDump,
    )

    .command(
      'schema',
      'Display the schema',
      (y: yargs.Argv) =>
        y
          .option('l', { alias: 'lang', description: 'Languages to include' })
          .option('r', { alias: 'regions', description: 'Regions to include' })
          .option('o', { alias: 'out', default: '.', description: 'Output directory' })
          .option('v', {
            alias: 'values',
            boolean: false,
            description: 'Include leaf values instead of counts',
          }),
      runSchema,
    )

    .version(`compiler:${pkg.version} cldr:${pkg.cldrVersion}`)
    .demandCommand(1, 'Please specify a command')
    .help('help')
    .option('h', { alias: 'help' })
    .parse();
};
