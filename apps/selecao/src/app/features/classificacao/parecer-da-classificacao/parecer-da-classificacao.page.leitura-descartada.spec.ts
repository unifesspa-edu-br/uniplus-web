import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, type ParamMap } from '@angular/router';
import type { BehaviorSubject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CAPACIDADES_DA_BANCA,
  atualizar,
  carregar,
  comParecer,
  configurarTela,
  fecharLeitura,
  inscricaoFavoravel,
  leitura,
  lerParecer,
  parecerRelido,
  pedidoDaLeitura,
  pessoaDaSessao,
  recusar,
  responderLista,
  responderSituacao,
  texto,
  textoDaLeitura,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const DUAS = ['001', '002'].map((id) => comParecer(inscricaoFavoravel(id), 'VALE'));
const TEXTO = 'Texto reservado da primeira pessoa.';
/** A pessoa é de duas bancas: trocar de uma para a outra não tira o acesso a nada. */
const DUAS_BANCAS = {
  ...CAPACIDADES_DA_BANCA,
  bancasDaClassificacao: [
    ...CAPACIDADES_DA_BANCA.bancasDaClassificacao,
    { faseId: 'fase', bancaId: 'outra', nome: 'Outra banca avaliadora' },
  ],
};

async function lerPrimeira(): Promise<TelaDeTeste> {
  const tela = await carregar(DUAS);
  await lerParecer(tela);
  pedidoDaLeitura(tela).flush(parecerRelido({}, TEXTO));
  await atualizar(tela);
  expect(textoDaLeitura(tela)).toContain(TEXTO);
  return tela;
}

function trocarDeBanca(): void {
  const parametros = TestBed.inject(ActivatedRoute).paramMap as BehaviorSubject<ParamMap>;
  parametros.next(convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'outra' }));
}

describe('parecer da classificação: o texto lido sai da tela', () => {
  beforeEach(() => configurarTela(DUAS_BANCAS));

  it.each([
    ['de conta', () => pessoaDaSessao.set('conta-2')],
    ['de banca', trocarDeBanca],
  ])('ao trocar %s', async (_troca, trocar) => {
    const tela = await lerPrimeira();

    trocar();
    await atualizar(tela);

    expect(leitura(tela)).toBeNull();
    expect(texto(tela)).not.toContain(TEXTO);
  });

  it('ao fechar, e a leitura de outra inscrição começa vazia', async () => {
    const tela = await lerPrimeira();

    await fecharLeitura(tela);
    expect(leitura(tela)).toBeNull();
    await lerParecer(tela, '2027-002');

    expect(textoDaLeitura(tela)).toContain('Dados e parecer da inscrição 2027-002');
    expect(texto(tela)).not.toContain(TEXTO);
    pedidoDaLeitura(tela, '002');
  });

  it('cancela a leitura fechada antes da resposta, que não aparece na seguinte', async () => {
    const tela = await carregar(DUAS);
    await lerParecer(tela);
    const atrasada = pedidoDaLeitura(tela);

    await fecharLeitura(tela);
    await lerParecer(tela, '2027-002');

    expect(atrasada.cancelled).toBe(true);
    pedidoDaLeitura(tela, '002').flush({ ...parecerRelido(), textoComplementar: 'Da segunda.' });
    await atualizar(tela);
    expect(textoDaLeitura(tela)).toContain('Da segunda.');
  });

  it('devolve o foco ao botão que abriu a leitura', async () => {
    const tela = await carregar(DUAS);
    const acao = await lerParecer(tela);

    await fecharLeitura(tela);

    expect(document.activeElement).toBe(acao);
  });

  it('leva o foco ao título quando a lista foi relida e o botão deixou de existir', async () => {
    const tela = await carregar(DUAS);
    await lerParecer(tela);
    recusar(pedidoDaLeitura(tela), 409, 'uniplus.selecao.classificacao.calculo_substituido');
    await atualizar(tela);
    await responderSituacao(tela);
    await responderLista(tela, []);

    await fecharLeitura(tela);

    expect(document.activeElement).toBe(tela.fixture.nativeElement.querySelector('h1'));
  });
});
