import * as path from 'node:path';

/** As pessoas fictícias que os testes cadastram, no repositório do portal ao lado deste. */
export const ARQUIVO_DE_PESSOAS =
  process.env['E2E_FAKE_PEOPLE'] ??
  process.env['FAKE_PEOPLE'] ??
  path.resolve(__dirname, '../../../../../uniplus-developers/src/data/fake-people.json');
