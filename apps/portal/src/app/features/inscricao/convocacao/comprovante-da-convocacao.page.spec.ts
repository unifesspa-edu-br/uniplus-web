import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCpfProgressive } from '@uniplus/shared-utils';

import { CPF_DA_CONTA } from '../formulario/inscricao-do-candidato.page.testing';
import { ComprovanteDaConvocacaoPage } from './comprovante-da-convocacao.page';
import { comprovanteDaConvocacao } from './comprovante-da-convocacao.testing';
import { CenarioDaConvocacao, PEDIDO, recusaDaApi } from './convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const FORMULARIO = `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/formularios/HABILITACAO`;

describe('o comprovante de um envio da convocação', () => {
  let fixture: ComponentFixture<ComprovanteDaConvocacaoPage>;
  let tela: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...new CenarioDaConvocacao().provedores(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    });
    fixture = TestBed.createComponent(ComprovanteDaConvocacaoPage);
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
  });
  afterEach(() => {
    fixture.destroy();
    tela.remove();
  });

  const irAoNumero = (numero: string): void => {
    fixture.componentRef.setInput('processoId', PEDIDO.processoSeletivoId);
    fixture.componentRef.setInput('convocacaoId', PEDIDO.convocacaoId);
    fixture.componentRef.setInput('codigo', PEDIDO.formularioCodigo);
    fixture.componentRef.setInput('numero', numero);
    fixture.detectChanges();
  };
  const pedido = (numero: number): TestRequest =>
    TestBed.inject(HttpTestingController).expectOne((p) =>
      p.url.endsWith(`/formularios/HABILITACAO/comprovantes/${numero}`),
    );
  const atender = async (...resposta: Parameters<TestRequest['flush']>): Promise<void> => {
    pedido(2).flush(...resposta);
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const abrir = async (inscricao?: Parameters<typeof comprovanteDaConvocacao>[0]) => {
    irAoNumero('2');
    await atender(comprovanteDaConvocacao(inscricao));
  };
  const link = (texto: string): string | null | undefined =>
    [...tela.querySelectorAll('a')]
      .find((a) => semEspacos(a).includes(texto))
      ?.getAttribute('href');

  it('mostra o processo, o curso e a modalidade da convocação e o que foi enviado', async () => {
    await abrir();

    const texto = semEspacos(tela);
    for (const trecho of [
      'Comprovante do formulário da convocação',
      'Processo Seletivo Regular 2027',
      '2027000123',
      'Envio 2 de 2',
      'Física, licenciatura, Marabá, noturno',
      'Escola pública com baixa renda',
      'Laudo médico',
      'Declaração de veracidade',
    ]) {
      expect(texto).toContain(trecho);
    }
    expect(texto).not.toContain('HABILITACAO');
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('abre com o CPF mascarado, e a pessoa mostra e oculta sem novo pedido', async () => {
    await abrir();
    const cpf = () => semEspacos(tela.querySelector('ui-dado-revelavel .u-no-print'));
    expect(cpf()).toContain('***.');

    tela.querySelector<HTMLButtonElement>('ui-dado-revelavel button')?.click();
    fixture.detectChanges();
    expect(cpf()).toContain(formatCpfProgressive(CPF_DA_CONTA));
    TestBed.inject(HttpTestingController).verify();
  });

  it('leva aos outros envios do mesmo formulário e avisa quando este foi substituído', async () => {
    await abrir({ total: 3, vale: false, numeroSeguinte: 3 });

    expect(link('Envio anterior')).toBe(`${FORMULARIO}/comprovantes/1`);
    expect(link('Envio seguinte')).toBe(`${FORMULARIO}/comprovantes/3`);
    expect(link('Ver o envio mais recente')).toBe(`${FORMULARIO}/comprovantes/3`);
    expect(semEspacos(tela)).toContain('O envio que vale é o último.');
  });

  it('imprime pela ação da página', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await abrir();
    [...tela.querySelectorAll('button')]
      .find((b) => semEspacos(b) === 'Imprimir comprovante')
      ?.click();

    expect(imprimir).toHaveBeenCalledOnce();
  });

  it('o comprovante que não existe é explicado, sem oferecer nova tentativa', async () => {
    irAoNumero('2');
    await atender(...recusaDaApi(404, 'Não há comprovante com este número.'));

    expect(semEspacos(tela)).toContain('Comprovante não encontrado');
    expect(semEspacos(tela)).not.toContain('Tentar novamente');
    expect(link('Voltar às minhas inscrições')).toBe('/inscricao');
  });

  it('o comprovante de inscrição cancelada é explicado, sem oferecer nova tentativa', async () => {
    irAoNumero('2');
    const code = 'uniplus.selecao.inscricao.inscricao_cancelada';
    await atender(...recusaDaApi(422, 'A inscrição foi cancelada.', { code }));

    expect(semEspacos(tela)).toContain('Esta inscrição foi cancelada');
    expect(semEspacos(tela)).not.toContain('Tentar novamente');
  });

  it('o número que não é de envio nem pergunta à API', async () => {
    irAoNumero('abc');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(semEspacos(tela)).toContain('Comprovante não encontrado');
    TestBed.inject(HttpTestingController).verify();
  });

  it('a falha da leitura pode ser repetida', async () => {
    irAoNumero('2');
    await atender(...recusaDaApi(503, 'O sistema está ocupado.'));
    expect(semEspacos(tela)).toContain('O sistema está ocupado.');

    [...tela.querySelectorAll('button')].find((b) => semEspacos(b) === 'Tentar novamente')?.click();
    fixture.detectChanges();
    await atender(comprovanteDaConvocacao());
    expect(semEspacos(tela)).toContain('Envio 2 de 2');
  });

  it('trocar o número durante a nova tentativa recomeça o acompanhamento', async () => {
    irAoNumero('2');
    await atender(...recusaDaApi(503, 'O sistema está ocupado.'));
    [...tela.querySelectorAll('button')].find((b) => semEspacos(b) === 'Tentar novamente')?.click();
    fixture.detectChanges();
    const tentativa = pedido(2);

    irAoNumero('3');
    pedido(3).flush(...recusaDaApi(503, 'O sistema está ocupado.'));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(tentativa.cancelled).toBe(true);
    expect(semEspacos(tela)).not.toContain('também falhou');
    const tentar = [...tela.querySelectorAll('button')].find(
      (b) => semEspacos(b) === 'Tentar novamente',
    );
    expect(tentar?.getAttribute('aria-disabled')).toBeNull();
  });

  it('não apresenta violação de acessibilidade', async () => {
    await abrir({ total: 3, vale: false, numeroSeguinte: 3 });

    const { violations } = await axe.run(tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});
