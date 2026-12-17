import { describe, expect, it } from 'vitest';
import {
  DocumentoDaConfiguracaoBancasFormaDaSessaoForma,
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio,
  DocumentoDaConfiguracaoCondicoesCondicaoOperador,
} from '@uniplus/shared-data/selecao';
import { bancaParaDocumento, bancaParaModelo } from '../adaptadores/banca.adaptador';
import { alterarRegra } from '../../shared/deliberacao/regra-de-deliberacao';
import type { InclusaoEmConflito } from '../../../retificacao/configuracao-preparada/conflitos-com-edicao';
import { reaplicarItensDeConferencia } from '../../../retificacao/configuracao-preparada/reaplicacao-dos-itens-de-conferencia';
import { alterarBanca, incluirBanca, removerBanca } from './bancas.edicao';
import {
  alterarItemDeConferencia,
  incluirItemDeConferencia,
  reordenarItemDeConferencia,
  retirarItemDeConferencia,
} from './conferencia.edicao';
import { definirDataDeLiberacao, definirFormaDaSessao } from './sessao-e-declaracao.edicao';
import {
  definirFormaDeAtribuicaoAosAvaliadores,
  definirLimiteDeCadastrosPorAvaliador,
  definirModalidadesDaConvocacao,
  definirVicePresidente,
  trocarParaExato,
  trocarParaFaixa,
} from './composicao-da-banca.edicao';
import {
  type Banca,
  type Regra,
  bancaCompleta,
  bancaComCamposDesconhecidos,
  bancasDaPrimeiraEtapa,
  caminhosDoEsquema,
  caminhosDoValor,
  documentoCom,
  lugarDaBanca,
  omitir,
  primeiroItem,
  segundoItem,
  semRepetidos,
  sessaoCompleta,
} from './banca-completa.testing';

type Caso = {
  readonly nome: string;
  readonly editar: (banca: Banca) => Banca;
  readonly esperada: (base: Banca) => Banca;
};

const comRegra = (base: Banca, regra: Regra): Banca => ({ ...base, regraDeDeliberacao: regra });
const regraDe = (base: Banca): Regra => base.regraDeDeliberacao ?? {};
// A regra que a tela entrega nunca guarda o resultado sem unanimidade quando o critério é
// maioria; a banca de partida preenche o campo só para cobrir o contrato.
const SEM_UNANIMIDADE = ['semUnanimidade', 'semUnanimidadeRotulo'] as const;
const comItens = (base: Banca, ...itens: NonNullable<Banca['itensDeConferencia']>): Banca => ({
  ...base,
  itensDeConferencia: itens,
});

function editarPelaTelaDeDeliberacao(
  banca: Banca,
  campo: Parameters<typeof alterarRegra>[1],
  valor: string,
): Banca {
  const modelo = bancaParaModelo(banca);
  const regra = modelo.regraDeDeliberacao;
  if (!regra) throw new Error('A banca de partida deve ter regra de deliberação');
  return bancaParaDocumento(banca, {
    ...modelo,
    regraDeDeliberacao: alterarRegra(regra, campo, valor),
  });
}

const casos: readonly Caso[] = [
  {
    nome: 'alterar o texto de um item',
    editar: (b) =>
      alterarItemDeConferencia(b, primeiroItem.chave, { texto: 'Texto novo fictício' }),
    esperada: (b) => comItens(b, { ...primeiroItem, texto: 'Texto novo fictício' }, segundoItem),
  },
  {
    nome: 'alterar as condições de um item',
    editar: (b) => alterarItemDeConferencia(b, segundoItem.chave, { condicoes: [] }),
    esperada: (b) => comItens(b, primeiroItem, { ...segundoItem, condicoes: [] }),
  },
  {
    nome: 'reordenar os itens',
    editar: (b) => reordenarItemDeConferencia(b, segundoItem.chave, 0),
    esperada: (b) => comItens(b, segundoItem, primeiroItem),
  },
  {
    nome: 'retirar um item',
    editar: (b) => retirarItemDeConferencia(b, primeiroItem.chave),
    esperada: (b) => comItens(b, segundoItem),
  },
  {
    nome: 'trocar a composição para faixa',
    editar: (b) => trocarParaFaixa(b, { minimo: 2, maximo: 6 }),
    esperada: (b) =>
      comRegra(b, {
        ...omitir(regraDe(b), 'integrantes', ...SEM_UNANIMIDADE),
        faixaDeIntegrantes: { minimo: 2, maximo: 6 },
      }),
  },
  {
    nome: 'trocar a composição para número exato',
    editar: (b) => trocarParaExato(b, 4),
    esperada: (b) =>
      comRegra(b, {
        ...omitir(regraDe(b), 'faixaDeIntegrantes', ...SEM_UNANIMIDADE),
        integrantes: 4,
      }),
  },
  {
    nome: 'definir o vice-presidente',
    editar: (b) => definirVicePresidente(b, false),
    esperada: (b) => comRegra(b, { ...regraDe(b), temVicePresidente: false }),
  },
  {
    nome: 'definir o limite de cadastros por avaliador',
    editar: (b) => definirLimiteDeCadastrosPorAvaliador(b, 9).banca,
    esperada: (b) => ({ ...b, limiteDeCadastrosPorAvaliador: 9 }),
  },
  {
    nome: 'definir a forma de atribuição aos avaliadores',
    editar: (b) =>
      definirFormaDeAtribuicaoAosAvaliadores(
        b,
        DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores.AUTOMATICA,
      ),
    esperada: (b) => ({
      ...b,
      formaDeAtribuicaoAosAvaliadores:
        DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores.AUTOMATICA,
    }),
  },
  {
    nome: 'limpar a forma de atribuição aos avaliadores',
    editar: (b) => definirFormaDeAtribuicaoAosAvaliadores(b, undefined),
    esperada: (b) => omitir(b, 'formaDeAtribuicaoAosAvaliadores'),
  },
  {
    nome: 'definir as modalidades da convocação',
    editar: (b) => definirModalidadesDaConvocacao(b, ['AC', 'AC']),
    esperada: (b) => ({ ...b, modalidadesDaConvocacao: ['AC'] }),
  },
  {
    nome: 'alterar o local da sessão presencial (o endereço da videoconferência sai)',
    editar: (b) => definirFormaDaSessao(b, { ...sessaoCompleta, local: 'Outro local fictício' }),
    esperada: (b) => ({
      ...b,
      formaDaSessao: {
        ...omitir(sessaoCompleta, 'enderecoInstitucional'),
        local: 'Outro local fictício',
      },
    }),
  },
  {
    nome: 'trocar a sessão para videoconferência (o local sai)',
    editar: (b) =>
      definirFormaDaSessao(b, {
        ...sessaoCompleta,
        forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.VIDEOCONFERENCIA,
      }),
    esperada: (b) => ({
      ...b,
      formaDaSessao: {
        ...omitir(sessaoCompleta, 'local'),
        forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.VIDEOCONFERENCIA,
      },
    }),
  },
  {
    nome: 'alterar a data de liberação da declaração',
    editar: (b) => definirDataDeLiberacao(b, '2027-03-01T10:30'),
    esperada: (b) => ({
      ...b,
      declaracaoDeParticipacao: { liberacao: { data: '2027-03-01T13:30:00Z' } },
    }),
  },
  {
    nome: 'alterar o quórum na tela de deliberação',
    editar: (b) => editarPelaTelaDeDeliberacao(b, 'quorum', '3'),
    esperada: (b) => comRegra(b, { ...omitir(regraDe(b), ...SEM_UNANIMIDADE), quorum: 3 }),
  },
  {
    nome: 'alterar o critério na tela de deliberação (o desempate deixa de valer)',
    editar: (b) =>
      editarPelaTelaDeDeliberacao(
        b,
        'criterio',
        DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio.UNANIMIDADE,
      ),
    esperada: (b) =>
      comRegra(b, {
        ...omitir(regraDe(b), 'criterioRotulo', 'desempate', 'desempateRotulo'),
        criterio: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio.UNANIMIDADE,
      }),
  },
];

const bases = [
  ['a banca completa', bancaCompleta],
  ['a banca com campos desconhecidos', bancaComCamposDesconhecidos],
] as const;

describe('cobertura do contrato pela banca de partida', () => {
  it('a banca de partida cobre todos os campos do contrato, inclusive os aninhados', () => {
    const doContrato = caminhosDoEsquema('DocumentoDaConfiguracaoBancas');
    const daBanca = semRepetidos(caminhosDoValor(bancaCompleta));
    expect(doContrato.filter((caminho) => !daBanca.includes(caminho))).toEqual([]);
  });

  it('a banca de partida não traz campo fora do contrato', () => {
    const doContrato = caminhosDoEsquema('DocumentoDaConfiguracaoBancas');
    const daBanca = semRepetidos(caminhosDoValor(bancaCompleta));
    expect(daBanca.filter((caminho) => !doContrato.includes(caminho))).toEqual([]);
  });

  it('o documento de partida carrega a banca completa dentro de uma etapa', () => {
    expect(bancasDaPrimeiraEtapa(documentoCom(bancaCompleta))).toEqual([bancaCompleta]);
  });

  it('a condição do item usa um operador do contrato', () => {
    const operador = bancaCompleta.itensDeConferencia?.[0]?.condicoes?.[0]?.[0]?.operador;
    expect(operador).toBe(DocumentoDaConfiguracaoCondicoesCondicaoOperador.IGUAL);
  });
});

describe.each(bases)('edições da banca sobre %s', (_nome, base) => {
  describe.each(casos)('$nome', ({ editar, esperada }) => {
    it('altera só o que foi pedido na banca', () => {
      const antes = structuredClone(base);
      expect(editar(base)).toEqual(esperada(antes));
    });

    it('altera só o que foi pedido no documento inteiro', () => {
      const antes = structuredClone(base);
      const depois = alterarBanca(documentoCom(base), lugarDaBanca, base.chave, editar);
      expect(depois).toEqual(documentoCom(esperada(antes)));
    });

    it('não altera o documento de partida', () => {
      const partida = documentoCom(base);
      const copia = structuredClone(partida);
      alterarBanca(partida, lugarDaBanca, base.chave, editar);
      expect(partida).toEqual(copia);
    });
  });

  describe('edições que mexem na lista de bancas do documento', () => {
    it('incluir uma banca acrescenta só ela ao fim da lista', () => {
      const partida = documentoCom(base);
      const antes = structuredClone(partida);
      const reservas = { original: partida, criadas: [], chaveSolicitada: 'banca_nova_ficticia' };
      const depois = incluirBanca(partida, lugarDaBanca, 'TIPO_NOVO_FICTICIO', reservas);
      const nova = { chave: 'banca_nova_ficticia', tipoBancaCodigo: 'TIPO_NOVO_FICTICIO' };
      expect(depois).toEqual({
        ...antes,
        etapas: antes.etapas?.map((etapa, indice) =>
          indice === 0 ? { ...etapa, bancas: [...(etapa.bancas ?? []), nova] } : etapa,
        ),
      });
    });

    it('remover a banca tira só ela da lista', () => {
      const partida = documentoCom(base);
      const antes = structuredClone(partida);
      const depois = removerBanca(partida, lugarDaBanca, base.chave);
      expect(depois).toEqual({
        ...antes,
        etapas: antes.etapas?.map((etapa, indice) =>
          indice === 0 ? { ...etapa, bancas: [] } : etapa,
        ),
      });
    });

    it('incluir um item acrescenta só ele ao fim dos itens da banca', () => {
      const partida = documentoCom(base);
      const antes = structuredClone(base);
      const reservas = { original: partida, criadas: [] as readonly string[] };
      const depois = alterarBanca(partida, lugarDaBanca, base.chave, (banca) =>
        incluirItemDeConferencia(partida, banca, 'Novo item fictício', reservas),
      );
      const novo = bancasDaPrimeiraEtapa(depois)[0]?.itensDeConferencia?.at(-1);
      expect(novo).toEqual({ chave: expect.stringMatching(/\S/), texto: 'Novo item fictício' });
      const chaves = bancasDaPrimeiraEtapa(depois)[0]?.itensDeConferencia?.map((i) => i.chave);
      expect(new Set(chaves).size).toBe(chaves?.length);
      expect(depois).toEqual(
        documentoCom(comItens(antes, primeiroItem, segundoItem, novo ?? primeiroItem)),
      );
    });
  });
});

describe('data de liberação da declaração', () => {
  it('guarda a data válida e preserva o resto da banca', () => {
    expect(definirDataDeLiberacao(bancaCompleta, '2027-03-01T10:30')).toEqual({
      ...bancaCompleta,
      declaracaoDeParticipacao: { liberacao: { data: '2027-03-01T13:30:00Z' } },
    });
  });

  it('mantém o instante já gravado quando a data digitada é a mesma', () => {
    expect(definirDataDeLiberacao(bancaCompleta, '2027-02-01T00:00')).toEqual(bancaCompleta);
  });

  it('preserva o valor quando a entrada é inválida', () => {
    expect(definirDataDeLiberacao(bancaCompleta, '2027-03-01T03:00:00Z')).toEqual(bancaCompleta);
  });

  it('retira a declaração quando o campo fica vazio', () => {
    expect(definirDataDeLiberacao(bancaCompleta, '')).toEqual(
      omitir(bancaCompleta, 'declaracaoDeParticipacao'),
    );
  });
});

describe('reaplicação dos itens de conferência', () => {
  it('reaplica o texto editado sem conflito e sem tocar nos demais campos', () => {
    const editada = alterarItemDeConferencia(bancaCompleta, primeiroItem.chave, {
      texto: 'Texto novo fictício',
    });
    const conflitos: InclusaoEmConflito[] = [];
    const reaplicada = reaplicarItensDeConferencia(
      [bancaCompleta, bancaCompleta, editada],
      bancaCompleta,
      conflitos,
    );
    expect(reaplicada).toEqual(editada);
    expect(conflitos).toEqual([]);
  });
});
