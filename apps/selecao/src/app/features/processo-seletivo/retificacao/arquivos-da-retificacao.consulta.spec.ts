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

const snapshot = { obterSnapshotVigente: vi.fn() };
const atos = { listarAtosDoProcesso: vi.fn() };
const anexo = (id: string, nome: string) => ({
  documentoAPublicarId: id,
  nomeArquivo: `${id}.pdf`,
  nomeDeExibicao: nome,
  tipoDeMidia: 'application/pdf',
  hashSha256: null,
});
const edital = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'edital-confirmado',
};
const novo = {
  id: 'novo',
  nome: 'Novo',
  nomeArquivo: 'novo.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'novo-confirmado',
};

beforeEach(() => {
  vi.clearAllMocks();
  snapshot.obterSnapshotVigente.mockReturnValue(of({ ok: true, data: { atoId: 'ato' } }));
  atos.listarAtosDoProcesso.mockReturnValue(
    of({ ok: true, data: [{ id: 'ato', anexos: [anexo('primeiro', 'Primeiro')] }] }),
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

describe('consulta e releitura dos arquivos', () => {
  it.each(['renomear', 'retirar'])(
    'preserva ao %s quando a lista publicada não mudou',
    async (acao) => {
      const arquivos = TestBed.inject(ArquivosDaRetificacao);
      await arquivos.lerAnexosDaVersaoVigente('processo');
      arquivos.formulario.controls.escolha.setValue('alterar');
      if (acao === 'renomear')
        arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Editado');
      else arquivos.retirarHerdado('primeiro');
      expect(await arquivos.relerAnexosDaVersaoVigente('processo')).toBe(false);
      expect(arquivos.anexos()).toEqual(
        acao === 'renomear' ? [{ documentoId: 'primeiro', nome: 'Editado' }] : [],
      );
    },
  );
  it('apresenta somente a versão vigente e restaura a edição quando a permissão volta', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Editado');
    arquivos.edital.arquivos.set([edital]);
    arquivos.novos.arquivos.set([novo]);
    arquivos.somenteConsulta.set(true);
    fixture.detectChanges();
    expect(arquivos.documentoEditalId()).toBeNull();
    expect(arquivos.anexos()).toBeUndefined();
    expect(arquivos.faltas()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Primeiro — primeiro.pdf');
    expect(fixture.nativeElement.querySelector('ui-file-upload')).toBeNull();
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Retirar');
    arquivos.retirarHerdado('primeiro');
    arquivos.somenteConsulta.set(false);
    fixture.detectChanges();
    expect(arquivos.documentoEditalId()).toBe('edital-confirmado');
    expect(arquivos.anexos()).toEqual([
      { documentoId: 'primeiro', nome: 'Editado' },
      { documentoId: 'novo-confirmado', nome: 'Novo' },
    ]);
    expect(fixture.nativeElement.querySelectorAll('ui-file-upload')).toHaveLength(2);
  });

  it.each(['renomear', 'retirar'])('preserva edição ao %s anexo herdado', async (acao) => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.edital.arquivos.set([edital]);
    arquivos.novos.arquivos.set([novo]);
    if (acao === 'renomear')
      arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Editado');
    else arquivos.retirarHerdado('primeiro');
    atos.listarAtosDoProcesso.mockReturnValue(
      of({ ok: true, data: [{ id: 'ato', anexos: [anexo('segundo', 'Segundo')] }] }),
    );
    expect(await arquivos.relerAnexosDaVersaoVigente('processo')).toBe(true);
    expect(arquivos.alterando()).toBe(true);
    expect(arquivos.documentoEditalId()).toBe('edital-confirmado');
    expect(arquivos.anexos()).toEqual([
      ...(acao === 'renomear' ? [{ documentoId: 'primeiro', nome: 'Editado' }] : []),
      { documentoId: 'segundo', nome: 'Segundo' },
      { documentoId: 'novo-confirmado', nome: 'Novo' },
    ]);
  });

  it('conserva a escolha de manter e informa que não havia edição substituída', async () => {
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    await arquivos.lerAnexosDaVersaoVigente('processo');
    expect(await arquivos.relerAnexosDaVersaoVigente('processo')).toBe(false);
    expect(snapshot.obterSnapshotVigente).toHaveBeenCalledTimes(2);
    expect(arquivos.alterando()).toBe(false);
  });

  it('mostra falha da releitura, volta a manter e conserva os envios', async () => {
    const fixture = TestBed.createComponent(ArquivosDaRetificacaoComponent);
    fixture.componentRef.setInput('processoSeletivoId', 'processo');
    fixture.detectChanges();
    await fixture.whenStable();
    const arquivos = TestBed.inject(ArquivosDaRetificacao);
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.edital.arquivos.set([edital]);
    arquivos.novos.arquivos.set([novo]);
    snapshot.obterSnapshotVigente.mockReturnValue(throwError(() => new Error('falha')));
    expect(await arquivos.relerAnexosDaVersaoVigente('processo')).toBe(false);
    fixture.detectChanges();
    expect(arquivos.leitura()).toBe('falha');
    expect(arquivos.alterando()).toBe(false);
    expect(arquivos.documentoEditalId()).toBe('edital-confirmado');
    expect(arquivos.novos.arquivos()).toEqual([novo]);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler os anexos');
  });
});
