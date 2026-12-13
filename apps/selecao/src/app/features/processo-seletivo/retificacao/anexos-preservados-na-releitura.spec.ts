import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of, throwError } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';

const anexo = (identificador: string, nome: string) => ({
  documentoAPublicarId: identificador,
  nomeArquivo: `${identificador}.pdf`,
  nomeDeExibicao: nome,
  tipoDeMidia: 'application/pdf',
  hashSha256: null,
});

it('preserva o nome escolhido quando a lista publicada muda', async () => {
  const arquivos = await prepararEdicao(resposta([anexo('segundo', 'Segundo')]));
  await arquivos.relerAnexosDaVersaoVigente('processo');
  expect(arquivos.anexos()).toEqual([
    { documentoId: 'primeiro', nome: 'Editado' },
    { documentoId: 'segundo', nome: 'Segundo' },
  ]);
});

function resposta(anexos: ReturnType<typeof anexo>[]) {
  return of({ ok: true, data: [{ id: 'ato', anexos }] });
}

function preparar(listar: ReturnType<typeof vi.fn>): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      ArquivosDaRetificacao,
      AnexosDoEdital,
      LeituraDosAnexosDaVersaoVigente,
      {
        provide: PublicacaoDoProcessoApi,
        useValue: { obterSnapshotVigente: () => of({ ok: true, data: { atoId: 'ato' } }) },
      },
      { provide: DocumentosEAtosDoProcessoApi, useValue: { listarAtosDoProcesso: listar } },
    ],
  });
}

it('mantém a edição quando a leitura falha e a escolha volta a manter', async () => {
  const arquivos = await prepararEdicao(throwError(() => new Error('falha')));
  await arquivos.relerAnexosDaVersaoVigente('processo');
  expect(arquivos.formulario.controls.escolha.value).toBe('manter');
  arquivos.formulario.controls.escolha.setValue('alterar');
  expect(arquivos.anexos()).toEqual([{ documentoId: 'primeiro', nome: 'Editado' }]);
});

async function prepararEdicao(proximaResposta: ReturnType<typeof resposta>) {
  const listar = vi
    .fn()
    .mockReturnValueOnce(resposta([anexo('primeiro', 'Primeiro')]))
    .mockReturnValue(proximaResposta);
  preparar(listar);
  const arquivos = TestBed.inject(ArquivosDaRetificacao);
  await arquivos.lerAnexosDaVersaoVigente('processo');
  arquivos.formulario.controls.escolha.setValue('alterar');
  arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Editado');
  return arquivos;
}

it.each(['nome', 'retirada'])('preserva %s após falha e nova leitura', async (edicao) => {
  const arquivos = await prepararTentativa();
  if (edicao === 'nome')
    arquivos.formulario.controls.herdados.at(0).controls.nome.setValue('Editado');
  else arquivos.retirarHerdado(arquivos.herdados()[0].chave);
  await arquivos.relerAnexosDaVersaoVigente('processo');
  await arquivos.relerAnexosDaVersaoVigente('processo');
  arquivos.formulario.controls.escolha.setValue('alterar');
  expect(arquivos.anexos()).toEqual(anexosEsperados(edicao));
});

async function prepararTentativa() {
  const listar = vi
    .fn()
    .mockReturnValueOnce(resposta([anexo('primeiro', 'Primeiro')]))
    .mockReturnValueOnce(throwError(() => new Error('falha')))
    .mockReturnValue(resposta([anexo('primeiro', 'Publicado'), anexo('segundo', 'Segundo')]));
  preparar(listar);
  const arquivos = TestBed.inject(ArquivosDaRetificacao);
  await arquivos.lerAnexosDaVersaoVigente('processo');
  arquivos.formulario.controls.escolha.setValue('alterar');
  return arquivos;
}

function anexosEsperados(edicao: string) {
  return edicao === 'nome'
    ? [
        { documentoId: 'primeiro', nome: 'Editado' },
        { documentoId: 'segundo', nome: 'Segundo' },
      ]
    : [{ documentoId: 'segundo', nome: 'Segundo' }];
}
