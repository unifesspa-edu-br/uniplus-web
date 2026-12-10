import { describe, expect, it } from 'vitest';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { ID_AVALIACAO, ID_RESULTADO, ROTA_FASES } from './cronograma.testing';
import { aresta, DEFINITIVO, fase } from './cronograma-do-certame.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { CatalogoDeFases } from './catalogos/catalogo-de-fases.service';
import { AjudantesDeRecusasDasFases } from './cronograma-recusas-das-fases.testing';

describe('datas da fase definidas na execução', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each([
    ['sem definitivo', []],
    ['com definitivo', [DEFINITIVO]],
  ])('associa os campos vazios ao aviso %s', (_caso, produtos) => {
    tela.comFaseAjustada(ID_RESULTADO, { inicio: null, fim: null, produtos });
    tela.expansao.abrirFases([0]);
    tela.detectar();
    for (const campo of ['inicio', 'fim']) {
      const input = tela.nativo.querySelector<HTMLInputElement>(`#cr-${campo}-0`);
      expect(input?.value).toBe('');
      expect(input?.getAttribute('aria-describedby')).toContain('cr-datas-na-execucao-0');
      expect(tela.nativo.querySelector(`label[for="cr-${campo}-0"]`)).not.toBeNull();
    }
  });

  it('mostra as datas importadas e envia null ao apagá-las', async () => {
    tela.comFaseAjustada(ID_RESULTADO, {
      inicio: '2026-03-01T08:00:00-03:00',
      fim: '2026-03-10T18:00:00-03:00',
      produtos: [DEFINITIVO],
    });
    tela.expansao.abrirFases([0]);
    tela.detectar();
    for (const campo of ['inicio', 'fim']) {
      const input = tela.nativo.querySelector<HTMLInputElement>(`#cr-${campo}-0`);
      if (input === null) throw new Error(`Campo ${campo} ausente`);
      expect(input.value).not.toBe('');
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
    tela.detectar();
    tela.store.processoSeletivoId.set('01960000-0000-7000-0000-0000000007aa');
    const gravacao = tela.componente.persistir();
    const requisicao = tela.controller.expectOne(ROTA_FASES);
    expect(requisicao.request.body).toMatchObject([{ inicio: null, fim: null }]);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await tela.proximoPasso();
    await tela.gravouEtapas();
    await tela.gravouExigencias();
    await expect(gravacao).resolves.toEqual({ valid: true });
  });

  it('envia o início e o fim informados', async () => {
    tela.comFaseAjustada(ID_RESULTADO, { inicio: null, fim: null, produtos: [DEFINITIVO] });
    tela.expansao.abrirFases([0]);
    tela.detectar();
    for (const [campo, valor] of [
      ['inicio', '2026-03-01T08:00'],
      ['fim', '2026-03-10T18:00'],
    ]) {
      const input = tela.nativo.querySelector<HTMLInputElement>(`#cr-${campo}-0`);
      if (input === null) throw new Error(`Campo ${campo} ausente`);
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    }
    tela.detectar();
    tela.store.processoSeletivoId.set('01960000-0000-7000-0000-0000000007aa');
    const gravacao = tela.componente.persistir();
    const requisicao = tela.controller.expectOne(ROTA_FASES);
    expect(requisicao.request.body).toMatchObject([
      {
        inicio: '2026-03-01T08:00:00-03:00',
        fim: '2026-03-10T18:00:00-03:00',
      },
    ]);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await tela.proximoPasso();
    await tela.gravouEtapas();
    await tela.gravouExigencias();
    await expect(gravacao).resolves.toEqual({ valid: true });
  });

  it('envia datas invertidas e apresenta a recusa no Fim mesmo com etapa datada', async () => {
    tela.comFaseAjustada(ID_RESULTADO, {
      inicio: '2026-03-10T08:00:00-03:00',
      fim: '2026-03-01T08:00:00-03:00',
      produtos: [DEFINITIVO],
    });
    const fases = tela.store.draft().cronograma.fases;
    tela.store.patchObjectSection('cronograma', {
      fases: [
        ...fases,
        fase({
          tipoFaseId: ID_AVALIACAO,
          codigo: 'AVALIACAO',
          ordem: 2,
          inicio: '2026-02-28T08:00:00-03:00',
          fim: '2026-03-02T08:00:00-03:00',
        }),
      ],
    });
    tela.elementoDaTela.injector
      .get(CatalogoDeFases)
      .precedencias.set([
        aresta({ antecessoraCodigo: 'RESULTADO_FINAL', sucessoraCodigo: 'AVALIACAO' }),
      ]);
    tela.comEtapasEmFases(['RESULTADO_FINAL']);
    tela.cronograma.etapas.at(0).controls.inicio.setValue('2026-03-05T08:00');
    tela.cronograma.etapas.at(0).controls.fim.setValue('2026-03-06T08:00');
    tela.expansao.abrirFases([0]);
    tela.detectar();
    const recusas = new AjudantesDeRecusasDasFases(tela);
    await recusas.recusarFases([
      {
        field: 'fases[0].fim',
        code: 'uniplus.selecao.fase_cronograma.janela_invertida',
        message: 'Fim anterior ao início.',
      },
    ]);
    expect(recusas.bloco('cr-fim-erro-0')).toContain('Fim anterior ao início.');
    expect(tela.nativo.querySelector('#cr-fim-0')?.getAttribute('aria-describedby')).toContain(
      'cr-fim-erro-0',
    );
  });

  it.each([
    ['com definitivo', [DEFINITIVO], 'A unidade responsável define na execução'],
    ['sem definitivo', [], 'Não informado'],
  ])('mostra os textos para datas vazias na consulta %s', (_caso, produtos, fimVazio) => {
    tela.comFaseAjustada(ID_RESULTADO, { inicio: null, fim: null, produtos });
    tela.store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    } as unknown as ProcessoSeletivoDto);
    tela.detectar();
    const inicio = tela.nativo.querySelector('ui-valor-em-consulta[rotulo="Início"]');
    const fim = tela.nativo.querySelector('ui-valor-em-consulta[rotulo="Fim"]');
    expect(inicio?.textContent).toContain('A unidade responsável define na execução');
    expect(fim?.textContent).toContain(fimVazio);
  });
});
