import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { SituacaoDaBancaCodigo } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FASE, ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import { assentar, clicar, provedoresDaBanca, textoDe } from '../dialogos.testing';
import { MudancasNasBancas } from '../mudancas-nas-bancas';
import { BancasCadastradasDaFaseComponent } from './bancas-cadastradas-da-fase.component';
import {
  LISTA,
  analiseComBancas,
  bancaCadastrada,
  processoPublicado,
} from './cadastro-das-bancas.testing';

const NOME = 'Banca de heteroidentificação 1';

describe('BancasCadastradasDaFaseComponent', () => {
  let fixture: ComponentFixture<BancasCadastradasDaFaseComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MudancasNasBancas,
        ...provedoresDaBanca(() => [PERMISSAO.selecao.bancasDesignar]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    raiz.remove();
  });

  async function montar(analises = [analiseComBancas()]): Promise<void> {
    fixture = TestBed.createComponent(BancasCadastradasDaFaseComponent);
    fixture.componentRef.setInput('processo', processoPublicado());
    fixture.componentRef.setInput('faseId', FASE);
    fixture.componentRef.setInput('nomeDaFase', 'Habilitação');
    raiz = fixture.nativeElement as HTMLElement;
    document.body.appendChild(raiz);
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne(LISTA).flush({ analises });
    await assentar(fixture);
  }

  const botao = (texto: string) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(texto));

  it('mostra a análise com a fase no título, as regras do edital e a banca sem nome', async () => {
    await montar();

    expect(raiz.querySelector('h3')?.textContent).toBe(
      'Banca de heteroidentificação — Habilitação',
    );
    expect(textoDe(fixture)).toContain('Composição e forma de decidir');
    expect(textoDe(fixture)).toContain(NOME);
    const resultado = await axe.run(raiz, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it('diz que não pôde mostrar as regras quando a banca do edital não está no processo', async () => {
    await montar([analiseComBancas({ bancaDeclaradaId: 'outra' })]);

    expect(textoDe(fixture)).toContain('não puderam ser mostradas');
  });

  it('separa pelas modalidades as análises de mesmo nome', async () => {
    await montar([
      analiseComBancas(),
      analiseComBancas({ bancaDeclaradaId: 'outra', modalidades: ['LI_PPI'], bancas: [] }),
    ]);

    const titulos = [...raiz.querySelectorAll('h3')].map((titulo) => titulo.textContent);
    expect(titulos[0]).toContain('(LB_PPI)');
    expect(titulos[1]).toContain('(LI_PPI)');
  });

  it('mostra o local do edital, identificado, na banca sem local próprio', async () => {
    const banca = bancaCadastrada({ localDoEdital: 'Sala do edital' });
    await montar([analiseComBancas({ bancas: [banca] })]);

    expect(textoDe(fixture)).toContain('Sala do edital (local do edital)');
  });

  it('não consulta de novo quando o processo é relido', async () => {
    await montar();

    fixture.componentRef.setInput('processo', processoPublicado());
    await assentar(fixture);

    http.expectNone(LISTA);
    expect(raiz.querySelector('sel-analise-das-bancas')).not.toBeNull();
  });

  it('não oferece ação a quem não pode alterar a análise', async () => {
    await montar([analiseComBancas({ podeAlterar: false })]);

    expect(botao('Cadastrar banca')).toBeUndefined();
    expect(botao('Encerrar banca')).toBeUndefined();
  });

  it('cadastra outra banca na análise e relê a fase', async () => {
    await montar();
    await clicar(fixture, 'Cadastrar banca');
    const nome = raiz.querySelector('sel-banca-dialog input') as HTMLInputElement;
    nome.value = 'Banca da tarde';
    nome.dispatchEvent(new Event('input'));
    await assentar(fixture);
    const rodape = [...raiz.querySelectorAll<HTMLButtonElement>('sel-banca-dialog button')];
    rodape.find((b) => b.textContent?.trim() === 'Cadastrar')?.click();
    TestBed.tick();

    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE}/bancas-cadastradas`)
      .flush({ bancaId: 'nova' }, { status: 201, statusText: 'Created' });
    TestBed.tick();
    await assentar(fixture);
    http.expectOne(LISTA).flush({ analises: [analiseComBancas()] });
    await assentar(fixture);
  });

  it('diz que a duração não foi informada e a pede onde a análise tem entrevista', async () => {
    await montar([analiseComBancas({ temEntrevista: true })]);
    expect(textoDe(fixture)).toContain('não informada');

    await clicar(fixture, 'Informar a duração da entrevista');

    expect(textoDe(fixture)).toContain('Duração da entrevista — Banca de heteroidentificação');
  });

  it('não fala de entrevista na análise que não a tem', async () => {
    await montar();

    expect(textoDe(fixture)).not.toContain('Duração da entrevista');
  });

  it('leva o foco ao título da banca quando ela é encerrada e perde os botões', async () => {
    await montar();
    botao('Encerrar banca')?.focus();
    botao('Encerrar banca')?.click();
    await assentar(fixture);
    [...raiz.querySelectorAll<HTMLButtonElement>('sel-encerrar-banca-dialog button')]
      .find((b) => b.textContent?.trim() === 'Encerrar banca')
      ?.click();
    TestBed.tick();
    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE}/encerramento`)
      .flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();
    await assentar(fixture);

    const encerrada = bancaCadastrada({
      situacao: { codigo: SituacaoDaBancaCodigo.ENCERRADA, rotulo: 'Encerrada' },
    });
    http.expectOne(LISTA).flush({ analises: [analiseComBancas({ bancas: [encerrada] })] });
    await assentar(fixture);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Encerrada');
    expect(document.activeElement?.textContent).toContain(NOME);
  });
});
