import { ExigenciaDoCalculoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  SEM_DOCUMENTO,
  comDocumento,
  documento,
} from './resultado-da-classificacao/resultado-da-classificacao.page.testing';
import {
  POLITICA,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  aviso,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

describe('Orientação antes de publicar', () => {
  let tela: TelaDePublicarDocumento;
  const rota = ROTA_PRODUTO.replace('/publicacoes', '/impedimentos-da-publicacao');

  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  async function abrirClassificacao(): Promise<void> {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: POLITICA,
      corrigido: null,
    });
  }

  it('mostra a orientação e a associa ao botão quando gera o documento', async () => {
    await abrirClassificacao();
    tela.controller.expectOne(rota).flush(SEM_DOCUMENTO);
    await tick();
    tela.fixture.detectChanges();
    const orientacao = tela.host.querySelector('#pub-orientacao');
    expect(orientacao?.textContent).toContain('Confira antes de publicar');
    expect(orientacao?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Confira se a lista assinada é a mesma que o sistema gerou e se todas as pessoas indicadas assinaram.',
    );
    expect(
      tela.host.querySelector('button[type="submit"]')?.getAttribute('aria-describedby'),
    ).toContain('pub-orientacao');
  });

  it('mostra a orientação e o motivo enquanto aguarda e retira a orientação se não gera', async () => {
    await abrirClassificacao();
    expect(tela.host.querySelector('#pub-orientacao')).not.toBeNull();
    const botao = tela.host.querySelector('button[type="submit"]');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')?.split(' ')).toEqual(
      expect.arrayContaining(['pub-orientacao', 'pub-leitura']),
    );
    expect(tela.host.querySelector('#pub-leitura')?.textContent).toContain('Lendo a lista gerada.');
    tela.controller.expectOne(rota).flush({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo',
      },
    });
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-orientacao')).toBeNull();
    expect(
      tela.host.querySelector('button[type="submit"]')?.getAttribute('aria-describedby') ?? '',
    ).not.toContain('pub-orientacao');
  });

  it('mantém a orientação quando a consulta falha', async () => {
    await abrirClassificacao();
    const recusa = problema(500, 'indisponivel', 'Indisponível');
    tela.controller.expectOne(rota).flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-orientacao')).not.toBeNull();
    const botao = tela.host.querySelector('button[type="submit"]');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')?.split(' ')).toEqual(
      expect.arrayContaining(['pub-orientacao', 'pub-leitura']),
    );
    expect(tela.host.querySelector('#pub-leitura')?.textContent).toContain(
      'Não foi possível ler a lista gerada.',
    );
    expect(tela.host.querySelector('.pub__resumo')).toBeNull();
  });

  it('mostra os impedimentos recebidos na mesma ordem antes do rodapé', async () => {
    await abrirClassificacao();
    tela.controller.expectOne(rota).flush({
      ...SEM_DOCUMENTO,
      impedimentosDaPrimeiraPublicacao: [
        { mensagem: 'Primeiro impedimento.' },
        { mensagem: 'Segundo impedimento.' },
      ],
    });
    await tick();
    tela.fixture.detectChanges();
    const itens = tela.host.querySelectorAll('#pub-form > ul li');
    expect(Array.from(itens, (item) => item.textContent?.trim())).toEqual([
      'Primeiro impedimento.',
      'Segundo impedimento.',
    ]);
  });

  it('dispensa quem assina quando há documento do sistema', async () => {
    await abrirClassificacao();
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    tela.controller
      .expectOne(ROTA_PRODUTO.replace('/publicacoes', '/documentos-do-resultado/documento-1'))
      .flush(documento('PRONTO', 'Pronto'));
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    const formulario = tela.fixture.componentInstance as unknown as {
      form: { controls: { assinante: { disabled: boolean } } };
    };
    expect(formulario.form.controls.assinante.disabled).toBe(true);
  });

  it('não consulta nem mostra a orientação para outro item', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item(),
      politica: POLITICA,
      corrigido: null,
    });
    tela.controller.expectNone(rota);
    expect(tela.host.querySelector('#pub-orientacao')).toBeNull();
  });

  it('não consulta nem mostra a orientação para documento avulso', async () => {
    await tela.abrir({ tipo: 'avulso' });
    tela.controller.expectNone(rota);
    expect(tela.host.querySelector('#pub-orientacao')).toBeNull();
  });

  it('não consulta impedimentos na correção de um item de classificação', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: POLITICA,
      corrigido: aviso,
    });
    tela.controller.expectNone(rota);
    expect(tela.host.querySelector('#pub-orientacao')).toBeNull();
  });
});
