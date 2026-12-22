import { test, expect } from '@playwright/test';
import type { DadoDeManutencaoDto } from '@uniplus/shared-data/configuracao';
import {
  type JsonDaApi,
  unidadeDoCertame,
  acharNaListagem,
  chamarApi,
  garantirConcessao,
  garantirPerfil,
} from '@uniplus/shared-e2e';
import { cenarioDaProjecao, type CenarioDaProjecao } from '../fixtures/cenario-da-projecao';

/**
 * Cada permissão de dado e de arquivo, sozinha, contra a API real: uma persona fictícia por
 * perfil, e o que a consulta administrativa devolve para ela. `selecao:inscricoes:consultar` dá
 * só o acesso; o que aparece depende da classificação de cada item. A spec confere a resposta
 * da API, que é o que a tela exibe sem decidir nada por conta própria (web#1333 e web#1334).
 */

const QUEM_CONSULTA_DADOS_PUBLICOS = 'stefany.cunha';
const QUEM_CONSULTA_DADOS_INTERNOS = 'jessica.costa';
const QUEM_CONSULTA_DADOS_PESSOAIS = 'paulo.rodrigues';
const QUEM_CONSULTA_DADOS_SENSIVEIS = 'luana.figueiredo';
const QUEM_CONSULTA_IDENTIFICADORES = 'mariane.cruz';
const QUEM_SO_REVELA_IDENTIFICADORES = 'sara.farias';
const QUEM_CONSULTA_DOCUMENTOS_PUBLICOS = 'antonia.silveira';
const QUEM_CONSULTA_DOCUMENTOS_INTERNOS = 'clarice.ribeiro';
const QUEM_CONSULTA_DOCUMENTOS_PESSOAIS = 'luiz.araujo';
const QUEM_CONSULTA_DOCUMENTOS_IDENTIFICADORES = 'sara.cardoso';
const QUEM_CONSULTA_DOCUMENTOS_SENSIVEIS = 'roberto.paula';

interface ItemDaResposta {
  readonly dadoCodigo: string;
  readonly valor?: unknown;
  readonly podeRevelar: boolean;
}

interface OfertaEscolhida {
  readonly id: string;
  readonly nome: string;
  readonly ordem: number;
}

interface Resposta {
  readonly id?: string;
  readonly processo?: { readonly id: string; readonly nome: string };
  readonly arquivos?: readonly { readonly classificacaoProtecao: string }[];
  readonly secoes?: readonly { readonly itens?: readonly ItemDaResposta[] }[];
  readonly derivados?: readonly ItemDaResposta[];
  readonly numeroInscricao?: string;
  readonly enviadaEm?: string;
  readonly situacao?: string;
  readonly ofertas?: readonly OfertaEscolhida[];
}

interface Linha {
  readonly id: string;
  readonly processo?: { readonly id: string; readonly nome: string };
  readonly numeroInscricao?: string;
  readonly nome?: { readonly valor: string };
  readonly cpf?: { readonly valor: string; readonly podeRevelar: boolean };
  readonly situacao?: string;
  readonly ofertas?: readonly OfertaEscolhida[];
  readonly enviadaEm?: string;
}

/** As respostas e os derivados que a API devolveu, de qualquer seção. */
function itensDe(corpo: Resposta): readonly ItemDaResposta[] {
  const secoes = corpo.secoes ?? [];
  return [...secoes.flatMap((s) => s.itens ?? []), ...(corpo.derivados ?? [])];
}

// O catálogo não classifica nenhum dado como público: a permissão de dados públicos dá o cabeçalho
// (situação e ofertas) e nenhuma resposta do formulário.
const DADOS = [
  {
    persona: QUEM_CONSULTA_DADOS_PUBLICOS,
    permissao: 'selecao:dados-publicos:consultar',
    classes: [],
    mascarado: false,
    revela: false,
  },
  {
    persona: QUEM_CONSULTA_DADOS_INTERNOS,
    permissao: 'selecao:dados-internos:consultar',
    classes: ['INTERNO'],
    mascarado: false,
    revela: false,
  },
  {
    persona: QUEM_CONSULTA_DADOS_PESSOAIS,
    permissao: 'selecao:dados-pessoais:consultar',
    classes: ['PESSOAL'],
    mascarado: false,
    revela: false,
  },
  {
    persona: QUEM_CONSULTA_DADOS_SENSIVEIS,
    permissao: 'selecao:dados-sensiveis:consultar',
    classes: ['SENSIVEL'],
    mascarado: false,
    revela: false,
  },
  {
    persona: QUEM_CONSULTA_IDENTIFICADORES,
    permissao: 'selecao:dados-identificadores:consultar',
    classes: ['IDENTIFICADOR'],
    mascarado: true,
    revela: false,
  },
  // Revelar sozinho não dá a classe: sem consultar o identificador, nada dele chega e nada se oferece a revelar.
  {
    persona: QUEM_SO_REVELA_IDENTIFICADORES,
    permissao: 'selecao:dados-identificadores:revelar',
    classes: [],
    mascarado: false,
    revela: false,
  },
] as const;

const DOCUMENTOS = [
  {
    persona: QUEM_CONSULTA_DOCUMENTOS_PUBLICOS,
    permissao: 'selecao:documentos-publicos:consultar',
    mostraLaudo: false,
  },
  {
    persona: QUEM_CONSULTA_DOCUMENTOS_INTERNOS,
    permissao: 'selecao:documentos-internos:consultar',
    mostraLaudo: false,
  },
  {
    persona: QUEM_CONSULTA_DOCUMENTOS_PESSOAIS,
    permissao: 'selecao:documentos-pessoais:consultar',
    mostraLaudo: false,
  },
  {
    persona: QUEM_CONSULTA_DOCUMENTOS_IDENTIFICADORES,
    permissao: 'selecao:documentos-identificadores:consultar',
    mostraLaudo: false,
  },
  {
    persona: QUEM_CONSULTA_DOCUMENTOS_SENSIVEIS,
    permissao: 'selecao:documentos-sensiveis:consultar',
    mostraLaudo: true,
  },
] as const;

test.describe('Matriz de permissões de dado e de arquivo', () => {
  let cenario: CenarioDaProjecao;
  const classeDoDado = new Map<string, string>();

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    cenario = await cenarioDaProjecao();
    for (const { persona, permissao } of [...DADOS, ...DOCUMENTOS]) {
      const perfil = await garantirPerfil(
        `E2E matriz de permissões — somente ${permissao}`,
        `Matriz de permissões: só ${permissao}, além do acesso às inscrições.`,
        ['selecao:inscricoes:consultar', permissao],
      );
      await garantirConcessao(persona, perfil, await unidadeDoCertame());
    }
    let proximo: string | null = '/api/configuracao/admin/dados-candidato?limit=100';
    while (proximo !== null) {
      const pagina: {
        corpo: JsonDaApi<DadoDeManutencaoDto>[];
        cabecalhos: Headers;
      } = await chamarApi('isabella.figueiredo', 'GET', proximo);
      pagina.corpo.forEach(({ dado }) =>
        classeDoDado.set(dado.codigo, dado.definicao.protecao.classificacao.codigo),
      );
      const link = /<([^>]+)>;\s*rel="next"/.exec(pagina.cabecalhos.get('link') ?? '');
      proximo = link === null ? null : (link[1] ?? '').replace(/^https?:\/\/[^/]+/, '');
    }
  });

  const detalhe = (persona: string) =>
    chamarApi<Resposta>(
      persona,
      'GET',
      `/api/selecao/processos-seletivos/${cenario.processoId}/inscricoes/${cenario.fernanda.inscricaoId}`,
    );

  for (const caso of DADOS) {
    test(`só ${caso.permissao}: o detalhe traz apenas as respostas das classes [${caso.classes.join(', ')}]`, async () => {
      const { status, corpo } = await detalhe(caso.persona);
      const itens = itensDe(corpo);
      const classes = new Set(itens.map((i) => String(classeDoDado.get(i.dadoCodigo))));

      expect(status).toBe(200);
      expect([...classes].sort()).toEqual([...caso.classes].sort());
      expect(corpo.arquivos ?? []).toHaveLength(0);
      // Só a de consultar o identificador traz o valor mascarado; a revelação também exige a permissão de revelar.
      expect(itens.every((i) => i.podeRevelar === caso.revela)).toBe(true);
      const cpfMascarado = itens.some(
        (i) => i.dadoCodigo === 'CPF' && i.valor === '***.598.363-**',
      );
      expect(cpfMascarado).toBe(caso.mascarado);
    });
  }

  for (const caso of DOCUMENTOS.filter((c) => !c.mostraLaudo)) {
    test(`só ${caso.permissao}: o laudo sensível não aparece`, async () => {
      const { status, corpo } = await detalhe(caso.persona);

      expect(status).toBe(200);
      expect(corpo.arquivos).toEqual([]);
    });
  }

  test('só selecao:documentos-sensiveis:consultar: o laudo sensível aparece', async () => {
    const { status, corpo } = await detalhe(QUEM_CONSULTA_DOCUMENTOS_SENSIVEIS);

    expect(status).toBe(200);
    expect(corpo.arquivos?.map((a) => a.classificacaoProtecao)).toContain('SENSIVEL');
    expect(corpo.arquivos?.filter((a) => a.classificacaoProtecao !== 'SENSIVEL')).toEqual([]);
  });

  test('o detalhe traz o cabeçalho conforme a classe: público dá situação e curso; interno, número e data', async () => {
    const publico = (await detalhe(QUEM_CONSULTA_DADOS_PUBLICOS)).corpo;
    const interno = (await detalhe(QUEM_CONSULTA_DADOS_INTERNOS)).corpo;

    expect(publico.situacao).toBeDefined();
    expect(publico.ofertas?.length).toBeGreaterThan(0);
    expect(publico.numeroInscricao).toBeUndefined();
    expect(interno.numeroInscricao).toBeDefined();
    expect(interno.enviadaEm).toBeDefined();
    expect(interno.situacao).toBeUndefined();
    expect(interno.ofertas).toBeUndefined();
    // O processo acompanha o acesso ao resource, qualquer que seja a classe.
    expect(publico.processo?.id).toBe(cenario.processoId);
    expect(interno.processo?.id).toBe(cenario.processoId);
  });

  const linhaDoErick = (
    persona: string,
    procurada: (l: Linha) => boolean,
  ): Promise<Linha | undefined> =>
    acharNaListagem<Linha>(
      persona,
      `/api/selecao/processos-seletivos/${cenario.processoId}/inscricoes?limit=100`,
      procurada,
    );

  test('a listagem segue as mesmas classes: público e interno aparecem cada um com a sua permissão', async () => {
    const numeroDoErick = (
      await chamarApi<Resposta>(
        QUEM_CONSULTA_DADOS_INTERNOS,
        'GET',
        `/api/selecao/processos-seletivos/${cenario.processoId}/inscricoes/${cenario.erick.inscricaoId}`,
      )
    ).corpo.numeroInscricao;

    const publico = await linhaDoErick(
      QUEM_CONSULTA_DADOS_PUBLICOS,
      (l) => l.id === cenario.erick.inscricaoId,
    );
    const interno = await linhaDoErick(
      QUEM_CONSULTA_DADOS_INTERNOS,
      (l) => l.numeroInscricao === numeroDoErick,
    );

    expect(publico?.situacao).toBeDefined();
    expect(publico?.ofertas?.length).toBeGreaterThan(0);
    expect(publico?.nome).toBeUndefined();
    expect(publico?.cpf).toBeUndefined();
    expect(interno?.numeroInscricao).toBe(numeroDoErick);
    expect(interno?.enviadaEm).toBeDefined();
    expect(interno?.nome).toBeUndefined();
  });

  test('a listagem segue as mesmas classes: pessoal e identificador aparecem cada um com a sua permissão', async () => {
    const pessoal = await linhaDoErick(
      QUEM_CONSULTA_DADOS_PESSOAIS,
      (l) => l.id === cenario.erick.inscricaoId,
    );
    const identificador = await linhaDoErick(
      QUEM_CONSULTA_IDENTIFICADORES,
      (l) => l.id === cenario.erick.inscricaoId,
    );

    // O nome é identificador (ADR-0153 da API, emenda de 21/12/2026).
    expect(pessoal?.nome).toBeUndefined();
    expect(pessoal?.cpf).toBeUndefined();
    expect(identificador?.cpf?.valor).toBe('***.342.259-**');
    expect(identificador?.cpf?.podeRevelar).toBe(false);
    expect(identificador?.nome?.valor).toBe('Erick Isaac Ramos');
  });

  test('o id e o processo da linha vêm com o acesso, mesmo para quem tem só dados internos', async () => {
    const pagina = await chamarApi<Linha[]>(
      QUEM_CONSULTA_DADOS_INTERNOS,
      'GET',
      `/api/selecao/processos-seletivos/${cenario.processoId}/inscricoes?limit=100`,
    );

    expect(pagina.corpo.length).toBeGreaterThan(0);
    expect(
      pagina.corpo.every(
        (linha) => linha.id !== undefined && linha.processo?.id === cenario.processoId,
      ),
    ).toBe(true);
  });

  test('só a permissão de revelar, sem a classe do identificador, é recusada como campo não encontrado', async () => {
    const revelacao = await chamarApi<{ code: string }>(
      QUEM_SO_REVELA_IDENTIFICADORES,
      'POST',
      `/api/selecao/processos-seletivos/${cenario.processoId}/inscricoes/${cenario.fernanda.inscricaoId}/campos/CPF/revelacao`,
    );

    expect(revelacao.status).toBe(404);
    expect(revelacao.corpo.code).toBe('uniplus.selecao.inscricao.campo_nao_encontrado');
  });
});
