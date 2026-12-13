import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { ArquivosDaRetificacaoComponent } from './arquivos-da-retificacao.component';

const anexo = {
  documentoAPublicarId: 'documento-1',
  nomeArquivo: 'regulamento.pdf',
  nomeDeExibicao: 'Regulamento',
  tipoDeMidia: 'application/pdf',
  hashSha256: null,
};
const snapshot = { obterSnapshotVigente: vi.fn() };
const atos = { listarAtosDoProcesso: vi.fn() };

beforeEach(() => {
  snapshot.obterSnapshotVigente.mockReturnValue(of({ ok: true, data: { atoId: 'ato' } }));
  atos.listarAtosDoProcesso.mockReturnValue(
    of({ ok: true, data: [{ id: 'ato', anexos: [anexo] }] }),
  );
  TestBed.configureTestingModule({
    imports: [ArquivosDaRetificacaoComponent],
    providers: [
      provideHttpClient(),
      ArquivosDaRetificacao,
      AnexosDoEdital,
      LeituraDosAnexosDaVersaoVigente,
      { provide: PublicacaoDoProcessoApi, useValue: snapshot },
      { provide: DocumentosEAtosDoProcessoApi, useValue: atos },
    ],
  });
});

function problemaNaConsulta(code: string) {
  return { title: 'Falha na consulta', code, type: 'about:blank', status: 503, traceId: '' };
}

describe('arquivos da retificação', () => {
  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.consulta.falhou', 'Falha na consulta'],
  ])('escolhe o texto da leitura: %s', async (code, esperado) => {
    const problem = problemaNaConsulta(code);
    snapshot.obterSnapshotVigente.mockReturnValue(of({ ok: false, problem }));
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(esperado);
  });

  it.each([true, false])(
    'anuncia a falha dos anexos na mesma caixa: problema %s',
    async (comProblema) => {
      snapshot.obterSnapshotVigente.mockReturnValue(
        comProblema
          ? of({ ok: false, problem: problemaNaConsulta('uniplus.consulta.falhou') })
          : throwError(() => new Error('falha')),
      );
      const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
      fixture.componentRef.setInput('processoSeletivoId', 'processo');
      fixture.detectChanges();
      await fixture.whenStable();
      if (!comProblema)
        await TestBed.inject(ArquivosDaRetificacao).lerAnexosDaVersaoVigente('processo');
      fixture.detectChanges();
      const raiz = fixture.nativeElement as HTMLElement;
      const caixa = raiz.querySelector('ui-falha-de-leitura') as HTMLElement;
      expect(caixa.querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(caixa.querySelector('[role="alert"]')?.textContent).toContain(
        comProblema ? 'Falha na consulta' : 'Não foi possível ler os anexos',
      );
      if (!comProblema)
        expect(caixa.querySelector('[role="alert"]')?.textContent).toContain(
          TestBed.inject(ArquivosDaRetificacao).mensagemDaLeitura(),
        );
      expect(raiz.querySelectorAll('sel-falha-da-api')).toHaveLength(comProblema ? 1 : 0);
      expect(caixa.querySelector('[role="alert"] [role="alert"]')).toBeNull();
      expect(caixa.querySelectorAll('p p')).toHaveLength(0);
      expect(caixa.querySelectorAll('p ul')).toHaveLength(0);
      caixa.querySelector<HTMLButtonElement>('button')?.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(caixa.querySelectorAll('[role="alert"]')).toHaveLength(1);
    },
  );

  it('mantém por padrão e conserva a identidade dos anexos ao alterar', async () => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    expect(arquivos.anexos()).toBeUndefined();
    arquivos.formulario.controls.escolha.setValue('alterar');
    expect(arquivos.anexos()).toEqual([{ documentoId: 'documento-1', nome: 'Regulamento' }]);
    arquivos.retirarHerdado('documento-1');
    expect(arquivos.anexos()).toEqual([]);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    expect(arquivos.anexos()).toEqual([]);
  });

  it('oferece somente manter quando a leitura falha', async () => {
    snapshot.obterSnapshotVigente.mockReturnValue(throwError(() => new Error('falha')));
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler os anexos');
    expect(fixture.nativeElement.textContent).not.toContain('Alterar os anexos');
  });

  it('acumula faltas do edital e dos anexos, mesmo sem confirmação', async () => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.edital.arquivos.set([
      { id: 'edital', nome: 'edital', nomeArquivo: 'edital.pdf', progress: 0, fase: 'iniciando' },
    ]);
    arquivos.novos.arquivos.set([
      { id: 'novo', nome: '', nomeArquivo: 'novo.pdf', progress: 0, fase: 'iniciando' },
    ]);
    expect(arquivos.documentoEditalId()).toBeNull();
    expect(arquivos.faltas().map((falta) => falta.campo)).toEqual([
      'documentoEditalId',
      'anexos[1].nome',
      'anexos[1].documentoId',
    ]);
  });

  it('mostra a recusa no item da posição enviada', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'anexos[0].nome',
        mensagem: 'Nome recusado',
        codigo: 'nome',
        pagina: null,
        ordem: 0,
        identificadores: [],
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const item = fixture.nativeElement.querySelector(
      'ul[aria-label="Anexos mantidos"] li',
    ) as HTMLElement;
    expect(item.textContent).toContain('Nome recusado');
    expect(item.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('limpa o preenchimento e volta ao estado inicial', async () => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    expect(arquivos.preenchido()).toBe(false);
    arquivos.formulario.controls.escolha.setValue('alterar');
    expect(arquivos.preenchido()).toBe(true);
    arquivos.limpar();
    expect(arquivos.preenchido()).toBe(false);
    expect(arquivos.anexos()).toBeUndefined();
    expect(arquivos.documentoEditalId()).toBeNull();
    expect(arquivos.leitura()).toBe('lida');
    arquivos.formulario.controls.escolha.setValue('alterar');
    expect(arquivos.anexos()).toEqual([{ documentoId: 'documento-1', nome: 'Regulamento' }]);
  });
  it('restaura os anexos lidos ao voltar a manter', async () => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Outro nome');
    arquivos.retirarHerdado('documento-1');
    arquivos.formulario.controls.escolha.setValue('manter');
    arquivos.formulario.controls.escolha.setValue('alterar');
    expect(arquivos.anexos()).toEqual([{ documentoId: 'documento-1', nome: 'Regulamento' }]);
  });

  it('marca manter depois de descartar', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    arquivos.formulario.controls.escolha.setValue('alterar');
    fixture.detectChanges();
    arquivos.limpar();
    fixture.detectChanges();
    const manter = fixture.nativeElement.querySelector('#retificacao-anexos') as HTMLInputElement;
    expect(manter.checked).toBe(true);
  });

  it('usa o nome digitado depois de reler os anexos', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    arquivos.formulario.controls.escolha.setValue('alterar');
    await arquivos.relerAnexosDaVersaoVigente('processo');
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('#retificacao-herdado-0') as HTMLInputElement;
    campo.value = 'Nome atualizado';
    campo.dispatchEvent(new Event('input'));
    expect(arquivos.anexos()).toEqual([{ documentoId: 'documento-1', nome: 'Nome atualizado' }]);
  });

  it('mostra detalhes da falha devolvida pela API e identifica ato ausente', async () => {
    const problema = {
      title: 'Falha na consulta',
      detail: 'Detalhe da consulta',
      code: 'uniplus.consulta.falhou',
      type: 'https://exemplo.org/erros/uniplus.consulta.falhou',
      status: 500,
      traceId: '',
    };
    snapshot.obterSnapshotVigente.mockReturnValue(of({ ok: false, problem: problema }));
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Falha na consulta');
    expect(fixture.nativeElement.textContent).toContain('Detalhe da consulta');
    expect(fixture.nativeElement.textContent).not.toContain('uniplus.consulta.falhou');
    expect(fixture.nativeElement.querySelector('a')?.href).toBe(problema.type);
    snapshot.obterSnapshotVigente.mockReturnValue(of({ ok: true, data: { atoId: 'ausente' } }));
    await TestBed.inject(ArquivosDaRetificacao).lerAnexosDaVersaoVigente('processo');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'O ato da versão vigente não está na lista de atos.',
    );
  });

  it('só mostra a falta de edital vazio após a primeira tentativa', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(TestBed.inject(ArquivosDaRetificacao).faltas()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain(
      'Envie o PDF do edital de retificação.',
    );
    fixture.componentRef.setInput('mostrarFaltas', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Envie o PDF do edital de retificação.');
  });

  it('mantém a recusa do anexo retirado no cabeçalho ao incluir outro', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'anexos[0].nome',
        mensagem: 'Nome recusado',
        codigo: 'nome',
        pagina: null,
        ordem: 0,
        identificadores: [],
      },
    ]);
    fixture.detectChanges();
    arquivos.retirarHerdado('documento-1');
    arquivos.novos.arquivos.set([
      { id: 'novo', nome: 'Outro', nomeArquivo: 'outro.pdf', progress: 0, fase: 'iniciando' },
    ]);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('#retificacao-anexos-recusas').textContent,
    ).toContain('Regulamento: Nome recusado');
    expect(
      fixture.nativeElement.querySelector('sel-anexos-da-publicacao').textContent,
    ).not.toContain('Nome recusado');
  });

  it('mantém na lista a recusa que não identifica um documento enviado', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.novos.arquivos.set([
      { id: 'novo', nome: 'Anexo', nomeArquivo: 'anexo.pdf', progress: 0, fase: 'iniciando' },
    ]);
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'anexos[1].documentoId',
        mensagem: 'Documento recusado',
        codigo: 'documento',
        pagina: null,
        ordem: 0,
        identificadores: [],
      },
    ]);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('sel-anexos-da-publicacao').textContent,
    ).not.toContain('Documento recusado');
    expect(
      fixture.nativeElement.querySelector('#retificacao-anexos-recusas').textContent,
    ).toContain('Documento recusado');
    arquivos.novos.arquivos.set([]);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('#retificacao-anexos-recusas').textContent,
    ).toContain('Documento recusado');
  });
});
