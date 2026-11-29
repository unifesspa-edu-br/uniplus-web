import { resolve } from 'node:path';
import { lerFolhaDeEstilo } from './folha-de-estilo.testing';

const caminho = resolve(__dirname, '../../../shared-ui/src/styles/icones.css');
let glifosGuardados: ReadonlySet<string> | undefined;

export function glifosDosIcones(): ReadonlySet<string> {
  if (glifosGuardados) return glifosGuardados;
  const glifos = new Set<string>();
  lerFolhaDeEstilo(caminho).walkRules((regra) => {
    for (const seletor of regra.selectors) {
      if (seletor.startsWith('.pi-') && seletor.endsWith(':before')) {
        glifos.add(seletor.slice(1, -7));
      }
    }
  });
  glifosGuardados = glifos;
  return glifos;
}
