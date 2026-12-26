import { garantirConcessao, garantirPerfil, unidadeDoCertame } from '@uniplus/shared-e2e';

/**
 * O que quem opera o envio e a importação precisa na unidade do certame, além da designação na
 * banca de importação. O catálogo de leiautes do INEP é institucional e exige perfil próprio.
 */
const PERFIS_DO_OPERADOR = [
  {
    nome: 'E2E notas do ENEM — operação do envio e da importação',
    permissoes: [
      'selecao:envios-inep:consultar',
      'selecao:lotes-notas-enem:consultar',
      'selecao:envios-inep:gerar',
      'selecao:notas-enem:importar',
    ],
  },
  {
    nome: 'E2E notas do ENEM — consulta dos leiautes do INEP',
    permissoes: ['selecao:leiautes-inep:consultar'],
  },
];

export async function concederPerfisDoOperadorDoEnem(persona: string): Promise<void> {
  for (const perfil of PERFIS_DO_OPERADOR) {
    const perfilId = await garantirPerfil(
      perfil.nome,
      'Acesso do operador à spec das notas do ENEM contra a API real.',
      perfil.permissoes,
    );
    await garantirConcessao(persona, perfilId, await unidadeDoCertame());
  }
}
