import { readFileSync } from 'node:fs';
import { workspaceRoot } from '@nx/devkit';
import { join } from 'node:path';

interface CasoInstitucional {
  readonly nome: string;
  readonly texto: string;
}
const caminho = join(
  workspaceRoot,
  'libs/shared-ui/src/lib/texto-formatado/leitura/casos-comuns-com-a-api.json',
);
const contrato = JSON.parse(readFileSync(caminho, 'utf8')) as { casos: CasoInstitucional[] };
const nomes = [
  'texto institucional do termo de confidencialidade da versão 1',
  'texto institucional do termo de uso',
  'texto institucional do aviso de privacidade',
];
export const termosInstitucionais = nomes.map((nome) => {
  const caso = contrato.casos.find((item) => item.nome === nome);
  if (!caso) throw new Error(`Caso institucional não encontrado: ${nome}`);
  return caso;
});
export const complemento = `

## Exemplos de leitura

- Primeiro item
- Segundo item

[Acesso de exemplo](https://example.org)

| Item | Descrição |
| --- | --- |
| Exemplo | Conteúdo |

> [!INFORMACAO]
> Informação de exemplo.

> [!ERRO]
> Erro de exemplo.

> [!ATENCAO]
> Atenção de exemplo.

> [!SUCESSO]
> Sucesso de exemplo.
`;
