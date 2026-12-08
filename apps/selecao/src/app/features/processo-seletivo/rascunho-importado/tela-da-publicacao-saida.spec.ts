import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { PROCESSO_DTO_MINIMO } from '../wizard/passos/revisao/revisao.testing';
import {
  aceitar,
  conferirAviso,
  simularConfirmacao,
  atualizar,
  botao,
  enviar,
  prepararPublicacao,
  mesmaIntencao,
  processo,
  rascunho,
  recusar,
  repetir,
  preencher,
} from './apoio-da-tela-de-publicacao.testing';

describe('conferência e saída da publicação', () => {
  it('9: conferir encontra processo publicado e navega sem perguntar', async () => {
    const tela = await prepararPublicacao();
    const pergunta = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    await recusar(tela, await enviar(tela));
    botao(tela, 'Conferir publicação').click();
    tela.http.expectOne(rascunho).flush({}, { status: 404, statusText: 'Ausente' });
    await atualizar(tela);
    tela.http.expectOne(processo).flush({ ...PROCESSO_DTO_MINIMO, id: 'exemplo' });
    await atualizar(tela);
    expect(tela.router.url).toBe('/processo-seletivo/exemplo');
    expect(pergunta).not.toHaveBeenCalled();
  });

  it('10: localidades permite editar o ato e enviar nova chave e corpo', async () => {
    const tela = await prepararPublicacao();
    const primeiro = await enviar(tela);
    await recusar(tela, primeiro, 503, 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel');
    preencher(tela, '#rev-numero', '456');
    const segundo = await enviar(tela);
    expect(primeiro.request.body.numero).toBe('123');
    expect(segundo.request.body.numero).toBe('456');
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush({}, { status: 422, statusText: 'Recusa' });
  });

  it('11: outra revisão mantém corpo, chave e ETag da repetição', async () => {
    const tela = await prepararPublicacao();
    const primeiro = await enviar(tela);
    await recusar(tela, primeiro);
    botao(tela, 'Conferir publicação').click();
    tela.http.expectOne(rascunho).flush({}, { headers: { ETag: '"8"' } });
    await atualizar(tela);
    expect(tela.elemento.textContent).not.toContain('Recarregar o rascunho');
    const segundo = await repetir(tela);
    mesmaIntencao(primeiro, segundo);
    await recusar(tela, segundo, 412);
  });

  it.each(['/saida', '/processo-seletivo/rascunhos/outro'])(
    '13: recusar saída para %s mantém o envio',
    async (destino) => {
      const tela = await prepararPublicacao();
      const pergunta = simularConfirmacao(false);
      const primeiro = await enviar(tela);
      await recusar(tela, primeiro);
      await tela.router.navigateByUrl(destino);
      await atualizar(tela);
      conferirAviso(pergunta);
      expect(tela.router.url).toBe('/processo-seletivo/rascunhos/exemplo');
      tela.http.expectNone(rascunho);
      const segundo = await repetir(tela);
      mesmaIntencao(primeiro, segundo);
      await recusar(tela, segundo, 412);
    },
  );

  it.each(['/saida', '/processo-seletivo/rascunhos/outro'])(
    '13: aceitar saída para %s ignora resposta atrasada',
    async (destino) => {
      const tela = await prepararPublicacao();
      const pergunta = simularConfirmacao(true);
      const pendente = await enviar(tela);
      await tela.router.navigateByUrl(destino);
      await atualizar(tela);
      conferirAviso(pergunta);
      pendente.flush({ id: 'exemplo' }, { status: 201, statusText: 'Criado' });
      await atualizar(tela);
      expect(tela.router.url).toBe(destino);
      expect(tela.elemento.textContent).not.toContain('publicação foi aceita');
      tela.http.expectNone(processo);
    },
  );

  it('14: sai de publicação aceita sem perguntar', async () => {
    const tela = await prepararPublicacao();
    const pergunta = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    await aceitar(tela, await enviar(tela), false);
    await tela.router.navigateByUrl('/saida');
    expect(tela.router.url).toBe('/saida');
    expect(pergunta).not.toHaveBeenCalled();
  });
});
