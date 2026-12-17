import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import {
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoBancasFormaDaSessaoForma,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoDesempate,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoEncerramento,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoModo,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoSemUnanimidade,
  DocumentoDaConfiguracaoCondicoesCondicaoOperador,
} from '@uniplus/shared-data/selecao';
import { bancaParaDocumento, bancaParaModelo } from '../adaptadores/banca.adaptador';
import {
  alterarItemDeConferencia,
  incluirItemDeConferencia,
  reordenarItemDeConferencia,
  retirarItemDeConferencia,
} from './conferencia.edicao';
import { definirFormaDaSessao, definirDataDeLiberacao } from './sessao-e-declaracao.edicao';
import {
  definirLimiteDeCadastrosPorAvaliador,
  definirFormaDeAtribuicaoAosAvaliadores,
  definirModalidadesDaConvocacao,
  definirVicePresidente,
  trocarParaExato,
  trocarParaFaixa,
} from './composicao-da-banca.edicao';
import type { InclusaoEmConflito } from '../../../retificacao/configuracao-preparada/conflitos-com-edicao';
import { reaplicarItensDeConferencia } from '../../../retificacao/configuracao-preparada/reaplicacao-dos-itens-de-conferencia';
import {
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores,
  DocumentoDaConfiguracaoComunsConsequenciaDoDescumprimento,
} from '@uniplus/shared-data/selecao';

// Espelha as propriedades de DocumentoDaConfiguracaoBancas e dos dois objetos
// aninhados na cópia contratual em shared-data/.../documento-da-configuracao.esquemas.json.
const camposBanca = [
  'id',
  'chave',
  'tipoBancaCodigo',
  'tipoBancaNome',
  'consequenciaDaAusencia',
  'consequenciaDaAusenciaRotulo',
  'categoriasDocumentoCodigos',
  'categoriasDocumentoNomes',
  'limiteDeCadastrosPorAvaliador',
  'formaDeAtribuicaoAosAvaliadores',
  'formaDeAtribuicaoAosAvaliadoresRotulo',
  'modalidadesDaConvocacao',
  'itensDeConferencia',
  'impedeQuemAvaliouDeJulgarORecurso',
  'formaDaSessao',
  'declaracaoDeParticipacao',
  'regraDeDeliberacao',
] as const;
const camposItem = ['chave', 'texto', 'condicoes'] as const;
const camposRegra = [
  'modo',
  'modoRotulo',
  'integrantes',
  'minimoDeIntegrantesExigido',
  'faixaDeIntegrantes',
  'temVicePresidente',
  'suplentes',
  'quorum',
  'criterio',
  'criterioRotulo',
  'desempate',
  'desempateRotulo',
  'encerramento',
  'encerramentoRotulo',
  'semUnanimidade',
  'semUnanimidadeRotulo',
] as const;

type ItemDeConferenciaDaBanca = NonNullable<
  DocumentoDaConfiguracaoBanca['itensDeConferencia']
>[number];
type RegraDeDeliberacaoDaBanca = NonNullable<DocumentoDaConfiguracaoBanca['regraDeDeliberacao']>;
type FormaDaSessaoDaBanca = NonNullable<DocumentoDaConfiguracaoBanca['formaDaSessao']>;

const itemCompleto: ItemDeConferenciaDaBanca = {
  chave: 'item_ficticio',
  texto: 'Texto original fictício',
  condicoes: [
    [
      {
        codigoDoDado: 'DADO_FICTICIO',
        operador: DocumentoDaConfiguracaoCondicoesCondicaoOperador.IGUAL,
        valor: true,
      },
    ],
  ],
};

const regraCompleta: RegraDeDeliberacaoDaBanca = {
  modo: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoModo.COLEGIADA_COM_VOTACAO,
  modoRotulo: 'Colegiada',
  integrantes: 3,
  minimoDeIntegrantesExigido: 2,
  faixaDeIntegrantes: { minimo: 2, maximo: 5 },
  suplentes: 1,
  quorum: 2,
  criterio: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio.MAIORIA_SIMPLES,
  criterioRotulo: 'Maioria simples',
  desempate: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoDesempate.VOTO_DA_PRESIDENCIA,
  desempateRotulo: 'Presidência',
  encerramento: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoEncerramento.PRESIDENCIA_NO_QUORUM,
  encerramentoRotulo: 'Quórum atingido',
  semUnanimidade: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoSemUnanimidade.NOVA_VOTACAO,
  semUnanimidadeRotulo: 'Nova votação',
  temVicePresidente: true,
};

const formaDaSessaoCompleta: FormaDaSessaoDaBanca = {
  forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.PRESENCIAL,
  formaRotulo: 'Presencial',
  local: 'Sala fictícia',
};

const bancaCompleta: DocumentoDaConfiguracaoBanca = {
  id: '0196b3c2-7d4e-7a51-9c2f-3e8b5a1d6f40',
  chave: 'banca_ficticia',
  tipoBancaCodigo: 'BANCA_ANALISE_RECURSOS',
  tipoBancaNome: 'Banca de recursos',
  consequenciaDaAusencia:
    DocumentoDaConfiguracaoComunsConsequenciaDoDescumprimento.ELIMINA_DO_PROCESSO,
  consequenciaDaAusenciaRotulo: 'Eliminação',
  categoriasDocumentoCodigos: ['CATEGORIA_FICTICIA'],
  categoriasDocumentoNomes: ['Categoria fictícia'],
  limiteDeCadastrosPorAvaliador: 8,
  formaDeAtribuicaoAosAvaliadores:
    DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores.MANUAL,
  formaDeAtribuicaoAosAvaliadoresRotulo: 'Manual',
  modalidadesDaConvocacao: ['AC'],
  impedeQuemAvaliouDeJulgarORecurso: true,
  formaDaSessao: formaDaSessaoCompleta,
  declaracaoDeParticipacao: { liberacao: { data: '2027-02-01T03:00:00Z' } },
  itensDeConferencia: [itemCompleto],
  regraDeDeliberacao: regraCompleta,
};

function chaves(objeto: object): string[] {
  return Object.keys(objeto).sort();
}

function propriedadesDoContrato(nome: string): string[] {
  const arquivo = resolve(
    process.cwd(),
    '../../libs/shared-data/src/lib/api/selecao/documento-da-configuracao.esquemas.json',
  );
  const contrato = JSON.parse(readFileSync(arquivo, 'utf8')) as {
    [esquema: string]: { properties?: Record<string, unknown> };
  };
  const propriedades = contrato[nome]?.properties;
  if (!propriedades) throw new Error(`Esquema contratual ausente: ${nome}`);
  return Object.keys(propriedades).sort();
}

describe('ida e volta das edições da banca', () => {
  it('exige que a fixture cubra todos os campos contratuais e preserva campos não editados', () => {
    expect([...camposBanca].sort()).toEqual(
      propriedadesDoContrato('DocumentoDaConfiguracaoBancas'),
    );
    expect([...camposItem].sort()).toEqual(
      propriedadesDoContrato('DocumentoDaConfiguracaoBancasItemDeConferencia'),
    );
    expect([...camposRegra].sort()).toEqual(
      propriedadesDoContrato('DocumentoDaConfiguracaoBancasRegraDeDeliberacao'),
    );
    expect(chaves(bancaCompleta)).toEqual([...camposBanca].sort());
    expect(chaves(itemCompleto)).toEqual([...camposItem].sort());
    expect(chaves(regraCompleta)).toEqual([...camposRegra].sort());

    const textoEditado = alterarItemDeConferencia(bancaCompleta, 'item_ficticio', {
      texto: 'Texto atualizado fictício',
    });
    expect(textoEditado).toEqual({
      ...bancaCompleta,
      itensDeConferencia: [{ ...itemCompleto, texto: 'Texto atualizado fictício' }],
    });

    const modelo = bancaParaModelo(bancaCompleta);
    const regra = modelo.regraDeDeliberacao;
    if (!regra) throw new Error('A fixture deve conter regra de deliberação');
    const bancaEditada = bancaParaDocumento(bancaCompleta, {
      ...modelo,
      tipoBancaId: 'BANCA_OUTRA_FICTICIA',
      regraDeDeliberacao: { ...regra, quorum: '3' },
    });
    expect(bancaEditada).toEqual({
      ...bancaCompleta,
      tipoBancaCodigo: 'BANCA_OUTRA_FICTICIA',
      tipoBancaNome: undefined,
      regraDeDeliberacao: { ...bancaCompleta.regraDeDeliberacao, quorum: 3 },
    });

    const sessao = definirFormaDaSessao(bancaCompleta, {
      ...formaDaSessaoCompleta,
      local: 'Outro local fictício',
    });
    expect(sessao).toEqual({
      ...bancaCompleta,
      formaDaSessao: {
        forma: 'PRESENCIAL',
        formaRotulo: 'Presencial',
        local: 'Outro local fictício',
      },
    });
    expect(definirDataDeLiberacao(bancaCompleta, '2027-03-01T03:00:00Z')).toEqual({
      ...bancaCompleta,
      declaracaoDeParticipacao: { liberacao: { data: '2027-02-01T03:00:00Z' } },
    });

    const composicao = trocarParaFaixa(bancaCompleta, { minimo: 2, maximo: 6 });
    expect(composicao.regraDeDeliberacao).toMatchObject({
      faixaDeIntegrantes: { minimo: 2, maximo: 6 },
      minimoDeIntegrantesExigido: 2,
      temVicePresidente: true,
    });
    const exata = trocarParaExato(composicao, 4);
    expect(exata.regraDeDeliberacao).toMatchObject({ integrantes: 4, temVicePresidente: true });
    expect(definirVicePresidente(exata, false).regraDeDeliberacao?.temVicePresidente).toBe(false);
    expect(definirLimiteDeCadastrosPorAvaliador(bancaCompleta, 9).banca).toEqual({
      ...bancaCompleta,
      limiteDeCadastrosPorAvaliador: 9,
    });
    expect(definirFormaDeAtribuicaoAosAvaliadores(bancaCompleta, undefined)).not.toHaveProperty(
      'formaDeAtribuicaoAosAvaliadores',
    );
    expect(definirModalidadesDaConvocacao(bancaCompleta, ['AC', 'AC'])).toEqual({
      ...bancaCompleta,
      modalidadesDaConvocacao: ['AC'],
    });

    const exemplo = JSON.parse(
      readFileSync(
        resolve(
          process.cwd(),
          '../../libs/shared-data/openapi/exemplos/selecao/inscricao-pelo-sistema.json',
        ),
        'utf8',
      ),
    ) as DocumentoDaConfiguracao;
    const documento: DocumentoDaConfiguracao = {
      ...exemplo,
      etapas: (exemplo.etapas ?? []).map((etapa, indice) =>
        indice === 0 ? { ...etapa, bancas: [bancaCompleta] } : etapa,
      ),
    };
    const reservas = { original: documento, criadas: [] as readonly string[] };
    const comNovoItem = incluirItemDeConferencia(
      documento,
      bancaCompleta,
      'Novo item fictício',
      reservas,
    );
    expect(comNovoItem).toEqual({
      ...bancaCompleta,
      itensDeConferencia: [
        itemCompleto,
        expect.objectContaining({
          texto: 'Novo item fictício',
        }),
      ],
    });
    const bancaComDoisItens = {
      ...bancaCompleta,
      itensDeConferencia: [itemCompleto, { chave: 'segundo_ficticio', texto: 'Segundo' }],
    };
    const reordenada = reordenarItemDeConferencia(bancaComDoisItens, 'segundo_ficticio', 0);
    expect(reordenada.itensDeConferencia?.map((item) => item.chave)).toEqual([
      'segundo_ficticio',
      'item_ficticio',
    ]);
    expect(retirarItemDeConferencia(bancaCompleta, 'item_ficticio')).toEqual({
      ...bancaCompleta,
      itensDeConferencia: [],
    });

    const conflitos: InclusaoEmConflito[] = [];
    const itemReaplicado = reaplicarItensDeConferencia(
      [bancaCompleta, bancaCompleta, textoEditado],
      bancaCompleta,
      conflitos,
    );
    expect(itemReaplicado.itensDeConferencia).toEqual(textoEditado.itensDeConferencia);
    expect(conflitos).toEqual([]);
  });
});
