import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, type ParamMap } from '@angular/router';
import type { BehaviorSubject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CAPACIDADES_DA_BANCA,
  URL_DOS_PARECERES,
  atualizar,
  carregar,
  comParecer,
  configurarTela,
  cursoClassificado,
  inscricaoFavoravel,
  leitura,
  lerParecer,
  pedidoDaLeitura,
  pessoaDaSessao,
  recusar,
  texto,
  textoDaLeitura,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

/** A pessoa é de duas bancas: trocar de uma para a outra não tira o acesso a nada. */
const DUAS_BANCAS = {
  ...CAPACIDADES_DA_BANCA,
  bancasDaClassificacao: [
    ...CAPACIDADES_DA_BANCA.bancasDaClassificacao,
    { faseId: 'fase', bancaId: 'outra', nome: 'Outra banca avaliadora' },
  ],
};

const COM_PARECER = comParecer(inscricaoFavoravel('001'), 'VALE');
const DEIXOU_DE_VALER = comParecer(inscricaoFavoravel('001'), 'DEIXOU_DE_VALER');

/** O curso que a banca confere na leitura, com as notas do ENEM que só ela envia. */
const CURSO_COM_NOTAS = cursoClassificado({
  modalidades: [{ codigo: 'AMPLA_CONCORRENCIA', nome: 'Ampla concorrência' }],
  edicoes: [
    {
      edicao: '2024',
      situacao: { codigo: 'VALIDA', rotulo: 'Válida' },
      valor: 612.5,
      valorSemAcrescimo: 580,
      usada: true,
      motivoDaEscolha: { codigo: 'MAIOR_NOTA', rotulo: 'Maior nota' },
      areaDoDesempate: null,
      zeroPorAusencia: false,
      causas: [],
      notasDasAreas: [
        { area: { codigo: 'REDACAO', rotulo: 'Redação' }, nota: 640, presente: true },
      ],
    },
  ],
});

/** A consulta de uma inscrição devolve a inscrição pedida, com o curso de conferência. */
function respostaDaInscricao(id: string, semParecer = false) {
  const base = comParecer(inscricaoFavoravel(id), 'VALE');
  return { ...base, parecer: semParecer ? null : base.parecer, cursos: [CURSO_COM_NOTAS] };
}

async function abrirLeituraDaPrimeira(): Promise<TelaDeTeste> {
  const tela = await carregar([COM_PARECER]);
  await lerParecer(tela);
  pedidoDaLeitura(tela).flush(respostaDaInscricao('001'));
  await atualizar(tela);
  return tela;
}

function trocarDeBanca(): void {
  const parametros = TestBed.inject(ActivatedRoute).paramMap as BehaviorSubject<ParamMap>;
  parametros.next(convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'outra' }));
}

describe('parecer da classificação: dados da inscrição no diálogo de leitura', () => {
  beforeEach(() => configurarTela(DUAS_BANCAS));

  it('sem parecer, não pede a inscrição antes do clique e mostra os dados depois', async () => {
    const tela = await carregar([inscricaoFavoravel('002')]);
    tela.http.expectNone((req) => req.url.startsWith(`${URL_DOS_PARECERES}/0`));

    await lerParecer(tela, '2027-002');
    const pedido = pedidoDaLeitura(tela, '002');
    expect(pedido.request.params.toString()).toBe('calculoId=calculo-1');
    pedido.flush(respostaDaInscricao('002', true));
    await atualizar(tela);

    expect(textoDaLeitura(tela)).toContain('Esta inscrição não tem parecer.');
    expect(textoDaLeitura(tela)).toContain('Ampla concorrência');
    expect(textoDaLeitura(tela)).toContain('612,5');
    expect(textoDaLeitura(tela)).not.toContain('612.5');
    tela.http.verify();
  });

  it('com parecer, mostra o parecer e os dados, sem aviso de cálculo atual', async () => {
    const tela = await abrirLeituraDaPrimeira();

    expect(textoDaLeitura(tela)).toContain('Sentido');
    expect(textoDaLeitura(tela)).toContain('Ampla concorrência');
    expect(textoDaLeitura(tela)).toContain('612,5');
    expect(textoDaLeitura(tela)).not.toContain('Os dados abaixo são do cálculo atual');
  });

  it('com parecer que deixou de valer, avisa que os dados são do cálculo atual', async () => {
    const tela = await carregar([DEIXOU_DE_VALER]);
    await lerParecer(tela);
    pedidoDaLeitura(tela).flush({ ...DEIXOU_DE_VALER, cursos: [CURSO_COM_NOTAS] });
    await atualizar(tela);

    expect(textoDaLeitura(tela)).toContain('Deixou de valer');
    expect(textoDaLeitura(tela)).toContain(
      'Os dados abaixo são do cálculo atual, e não do cálculo que este parecer avaliou.',
    );
    expect(textoDaLeitura(tela)).toContain('Ampla concorrência');
  });

  it.each([
    ['de conta', () => pessoaDaSessao.set('conta-2')],
    ['de banca', trocarDeBanca],
  ])('com o diálogo aberto, trocar %s apaga os dados da inscrição', async (_troca, trocar) => {
    const tela = await abrirLeituraDaPrimeira();
    expect(textoDaLeitura(tela)).toContain('612,5');

    trocar();
    await atualizar(tela);

    expect(leitura(tela)).toBeNull();
    expect(texto(tela)).not.toContain('Ampla concorrência');
    expect(texto(tela)).not.toContain('612,5');
  });

  it('com o cálculo substituído, o diálogo avisa que a lista mudou e não mostra dados', async () => {
    const tela = await carregar([COM_PARECER]);
    await lerParecer(tela);
    recusar(pedidoDaLeitura(tela), 409, 'uniplus.selecao.classificacao.calculo_substituido');
    await atualizar(tela);

    expect(textoDaLeitura(tela)).toContain('A lista mudou');
    expect(textoDaLeitura(tela)).not.toContain('Ampla concorrência');
    expect(textoDaLeitura(tela)).not.toContain('612,5');
  });
});
