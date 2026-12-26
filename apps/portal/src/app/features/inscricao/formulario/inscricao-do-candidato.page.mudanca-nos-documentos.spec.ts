import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  SituacaoDoArquivoDoCandidatoCodigo,
  TipoDeCampoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';

import {
  arquivoNaSituacao,
  ATENDIDO,
  documentoPedido,
} from '../convocacao/documentos-da-convocacao.testing';
import { semEspacos } from '../convocacao/formulario-da-convocacao.page.testing';
import { ESPERA_DA_CONSULTA_MS } from './consulta-da-avaliacao';
import { comNomesDaFamilia, MARINA } from './familia-com-documentos.page.testing';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  inscricao,
  MEDICINA,
  ok,
  RESPONDIDA,
  SEM_DERIVACAO,
} from './inscricao-do-candidato.page.testing';
import {
  campoColetado,
  comCampoColetado,
  comFormulario,
  comoEnum,
  FORMULARIO_DE_INSCRICAO_MOCK,
} from './inscricao-do-candidato.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

const { EM_VERIFICACAO, VERIFICADO } = SituacaoDoArquivoDoCandidatoCodigo;

/** A inscrição em que a escola decide os documentos da família. */
const COM_DOCUMENTOS = (() => {
  const base = comCampoColetado(
    comNomesDaFamilia(formularioComGrupo(false, true)),
    campoColetado('ESCOLA', 'Escola do ensino médio', TipoDeCampoCodigo.TEXTO, { ordem: 9 }),
  );
  const documentos = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 3,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  return {
    ...comFormulario(base, { paginas: [...base.formulario.paginas, documentos] }),
    dependenciasDaAvaliacao: { dados: ['ESCOLA'], grupos: [] },
  };
})();

const pensao = (exigenciaId: string, ajustes = {}): AvaliacaoDaInscricaoDto => {
  const documento = documentoPedido('Pensão', {
    exigenciaId,
    formularioCodigo: 'INSCRICAO',
    grupoCodigo: 'FAMILIA',
    ocorrenciaId: MARINA.id,
    ...ajustes,
  });
  const faseId = FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '';
  const fase = { faseId, codigo: 'INSCRICAO', ordem: 1, documentos: [documento], pendencias: [] };
  return { ...SEM_DERIVACAO, documentos: { fases: [fase] } };
};
const ANEXADA = pensao('pensao-obrigatoria', {
  arquivos: [arquivoNaSituacao(VERIFICADO)],
  ...ATENDIDO,
});
const FACULTATIVA = pensao('pensao-facultativa', { obrigatorio: false });

describe('o aviso da mudança nos documentos na inscrição', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;

  beforeEach(async () => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = [COM_DOCUMENTOS];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos: { FAMILIA: [MARINA] },
      ofertaCursoId: MEDICINA.id,
      avaliacao: ANEXADA,
    });
    tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Dados pessoais');
  });
  afterEach(() => cenario.encerrar());

  const responder = async (escola: string, avaliacao: AvaliacaoDaInscricaoDto): Promise<void> => {
    cenario.servico.avaliar = (_, request) => {
      cenario.servico.avaliacoes.push(request);
      return ok(avaliacao);
    };
    const campo = campoDe(tela, 'ESCOLA');
    campo.value = escola;
    campo.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.fixture.detectChanges();
  };
  const itens = (): string[] =>
    [...tela.querySelectorAll('insc-aviso-da-mudanca-na-lista li')].map(semEspacos);

  it('a resposta que torna o documento facultativo mostra o aviso, que leva ao campo', async () => {
    await responder('Escola Nova', FACULTATIVA);

    expect(itens()).toEqual([
      'Passou a ser facultativo: Pensão — Marina Exemplo. O arquivo anexado antes não vale para ' +
        'este pedido. Se quiser enviá-lo, anexe de novo. Ir ao documento: Pensão — Marina Exemplo',
    ]);
    const anuncios = [...tela.querySelectorAll('ui-regiao-de-aviso')].map(semEspacos).join(' ');
    expect(anuncios).toContain('Passou a ser facultativo: Pensão — Marina Exemplo.');

    await cenario.clicar(botao(tela, 'Ir ao documento'));

    expect(document.activeElement?.tagName).toBe('H4');
    expect(semEspacos(document.activeElement)).toBe('Pensão — Marina Exemplo');
  });

  it('a volta à resposta anterior diz que o arquivo foi mantido', async () => {
    await responder('Escola Nova', FACULTATIVA);

    const arquivos = [arquivoNaSituacao(EM_VERIFICACAO)];
    await responder('Escola Antiga', pensao('pensao-obrigatoria', { arquivos }));

    expect(itens()).toEqual([
      'Passou a ser obrigatório: Pensão — Marina Exemplo. O arquivo anexado antes foi mantido.',
    ]);
  });

  it('a resposta que não muda a lista não mostra aviso', async () => {
    await responder('Escola Nova', ANEXADA);

    expect(cenario.servico.avaliacoes).toHaveLength(1);
    expect(itens()).toEqual([]);
  });
});
