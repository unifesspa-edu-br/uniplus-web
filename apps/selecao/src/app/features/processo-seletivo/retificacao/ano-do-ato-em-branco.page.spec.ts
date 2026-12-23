import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import {
  PROCESSO_ID,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  tick,
} from './retificacao.testing';

describe('Ano do ato em branco com o edital já enviado', () => {
  let pagina: ComponentFixture<RetificacaoDoProcessoPage>;
  let publicacao: PublicacaoDaRetificacao;

  beforeEach(async () => {
    montarPagina();
    pagina = iniciarPagina();
    publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
    responderLeitura(TestBed.inject(HttpTestingController), PROCESSO_ID);
    await tick();
    pagina.detectChanges();
    publicacao.arquivos.edital.arquivos.set([
      {
        id: 'edital',
        nome: 'Edital',
        nomeArquivo: 'edital.pdf',
        progress: 100,
        fase: 'confirmado',
        documentoAPublicarId: 'documento',
      },
    ]);
  });

  it('mantém a página aberta e aponta o ano que falta ao tentar enviar', async () => {
    expect(() => pagina.detectChanges()).not.toThrow();
    expect(publicacao.pedido()).toBeNull();
    const tela = pagina.nativeElement as HTMLElement;
    [...tela.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Enviar retificação'))
      ?.click();
    await tick();
    pagina.detectChanges();
    expect(tela.querySelector('#resumo-das-faltas')?.textContent).toContain(
      'Informe o ano do ato de publicação.',
    );
  });

  it.each(['', '  ', 'dois mil'])('não monta o pedido com o ano "%s"', (ano) => {
    publicacao.ato.formulario.controls.ato.controls.ano.setValue(ano);
    expect(publicacao.pedido()).toBeNull();
    expect(publicacao.corpoDaAnalise()).toBeNull();
  });

  it('monta o pedido e o corpo da conferência com o ano informado', () => {
    publicacao.ato.formulario.controls.ato.patchValue({
      ano: '2027',
      tipoAtoCodigo: 'EDITAL_RETIFICACAO',
    });
    expect(publicacao.pedido()).toMatchObject({
      documentoEditalId: 'documento',
      ato: { ano: 2027 },
    });
    expect(publicacao.corpoDaAnalise()).toMatchObject({
      ciclosNovos: [],
      ato: { tipoAtoCodigo: 'EDITAL_RETIFICACAO' },
    });
  });
});
