import { describe, expect, it } from 'vitest';
import { PROCESSO_DTO_MINIMO } from '../wizard/passos/revisao/revisao.testing';
import {
  aguardar,
  atualizar,
  botao,
  enviar,
  prepararPublicacao,
  processo,
  rascunho,
  recusar,
  simularConfirmacao,
} from './apoio-da-tela-de-publicacao.testing';

describe('operações de publicação descartadas ao sair', () => {
  it.each(['/saida', '/processo-seletivo/rascunhos/outro'])(
    'não publica após aceitar saída para %s durante leitura dos anexos',
    async (destino) => {
      const tela = await prepararPublicacao();
      const pergunta = simularConfirmacao(true);
      botao(tela, 'Publicar').click();
      tela.fixture.detectChanges();
      botao(tela, 'Publicar processo').click();
      await aguardar();
      const anexos = tela.http.expectOne(`${processo}/edital/anexos`);
      await tela.router.navigateByUrl(destino);
      await atualizar(tela);
      expect(pergunta).toHaveBeenCalled();
      anexos.flush([]);
      await atualizar(tela);
      tela.http.expectNone(`${rascunho}/publicacao`);
      expect(tela.router.url).toBe(destino);
    },
  );

  it('continua a publicação quando a saída durante leitura dos anexos é recusada', async () => {
    const tela = await prepararPublicacao();
    simularConfirmacao(false);
    botao(tela, 'Publicar').click();
    tela.fixture.detectChanges();
    botao(tela, 'Publicar processo').click();
    await aguardar();
    const anexos = tela.http.expectOne(`${processo}/edital/anexos`);
    await tela.router.navigateByUrl('/saida');
    anexos.flush([]);
    await aguardar();
    const publicacao = tela.http.expectOne(`${rascunho}/publicacao`);
    await recusar(tela, publicacao, 403);
    expect(tela.router.url).toBe('/processo-seletivo/rascunhos/exemplo');
  });

  it.each(['/saida', '/processo-seletivo/rascunhos/outro'])(
    'ignora leitura do rascunho após saída para %s durante conferência',
    async (destino) => {
      const tela = await prepararPublicacao();
      simularConfirmacao(true);
      await recusar(tela, await enviar(tela));
      botao(tela, 'Conferir publicação').click();
      const leitura = tela.http.expectOne(rascunho);
      await tela.router.navigateByUrl(destino);
      await atualizar(tela);
      leitura.flush({}, { status: 404, statusText: 'Ausente' });
      await atualizar(tela);
      tela.http.expectNone(processo);
      expect(tela.router.url).toBe(destino);
      expect(tela.elemento.textContent).not.toContain('Não foi possível conferir');
    },
  );

  it.each(['/saida', '/processo-seletivo/rascunhos/outro'])(
    'ignora processo publicado após saída para %s durante conferência',
    async (destino) => {
      const tela = await prepararPublicacao();
      simularConfirmacao(true);
      await recusar(tela, await enviar(tela));
      botao(tela, 'Conferir publicação').click();
      tela.http.expectOne(rascunho).flush({}, { status: 404, statusText: 'Ausente' });
      await aguardar();
      const detalhe = tela.http.expectOne(processo);
      await tela.router.navigateByUrl(destino);
      await atualizar(tela);
      detalhe.flush({ ...PROCESSO_DTO_MINIMO, id: 'exemplo' });
      await atualizar(tela);
      expect(tela.router.url).toBe(destino);
      expect(tela.elemento.textContent).not.toContain('publicação foi aceita');
    },
  );
});
