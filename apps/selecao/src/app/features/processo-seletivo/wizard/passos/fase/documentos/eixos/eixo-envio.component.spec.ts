import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { beforeEach, describe, expect, it } from 'vitest';

import { formularioDoRascunho } from '../../../formulario/formulario-de-inscricao.testing';
import { usarFase, type ContextoDaFase } from '../../fase-passo.testing';
import { fase, ID_CPF } from '../../fase.testing';
import { DocumentosDaFaseComponent } from '../documentos-da-fase.component';
import { RecusasDasExigencias } from '../recusas-das-exigencias.service';

const PERGUNTA = 'Como a pessoa envia este documento?';

describe('escolha de como a pessoa envia o documento', () => {
  let tela: ContextoDaFase;
  // Na aplicação quem fornece as recusas é o cronograma, que o passo da fase sozinho não monta.
  beforeEach(() => {
    TestBed.overrideComponent(DocumentosDaFaseComponent, {
      add: { providers: [RecusasDasExigencias] },
    });
  });
  usarFase((montada) => {
    tela = montada;
  });

  /** Duas exigências do mesmo documento, a primeira já gravada, com a segunda aberta na tela. */
  function preparar(): readonly [string, string] {
    tela.comCronograma(fase({}));
    tela.store.patchObjectSection('formulario', {
      formularios: [formularioDoRascunho(conteudoInicial(), { faseCodigo: 'AVALIACAO' })],
    });
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    const [primeira, segunda] = identificadores();
    tela.exigencias().escreverExigencia(primeira, { chave: 'gravada' });
    tela.detectar();
    return [primeira, segunda];
  }

  function identificadores(): string[] {
    return tela
      .exigencias()
      .declaracoesDaFase()
      .map((item) => item.identificadorNoRascunho);
  }

  function escolha(identificador: string): HTMLSelectElement {
    const campo = tela.nativo.querySelector<HTMLSelectElement>(
      `#fase-AVALIACAO-doc-envio-${identificador}`,
    );
    if (!campo) throw new Error('Escolha do envio ausente');
    return campo;
  }

  function escolher(identificador: string, valor: string): void {
    escolha(identificador).value = valor;
    escolha(identificador).dispatchEvent(new Event('change'));
    tela.detectar();
  }

  const arquivoProprio = (identificador: string) =>
    tela.nativo.querySelector(`#fase-AVALIACAO-doc-arquivo-${identificador}-qualquer`);
  const texto = () => tela.nativo.textContent?.replace(/\s+/g, ' ') ?? '';

  it('oferece o arquivo da exigência gravada, grava a escolha e a desfaz', () => {
    const [primeira, segunda] = preparar();

    const rotulo = tela.nativo.querySelector(`label[for="${escolha(segunda).id}"]`);
    expect(rotulo?.textContent).toContain(PERGUNTA);
    expect(Array.from(escolha(segunda).options, (opcao) => opcao.value)).toEqual(['', 'gravada']);

    escolher(segunda, 'gravada');

    expect(tela.exigencias().exigenciaDoDocumento(segunda).exigenciaDeEnvioChave).toBe('gravada');
    expect(texto()).toContain('Formatos, tamanho e quantidade são os de CPF (1º de 2)');
    expect(arquivoProprio(segunda)).toBeNull();
    expect(arquivoProprio(primeira)).not.toBeNull();
    expect(texto()).toContain('Usa o arquivo enviado em CPF (1º de 2)');

    escolher(segunda, '');

    expect(tela.exigencias().exigenciaDoDocumento(segunda).exigenciaDeEnvioChave).toBeNull();
    expect(arquivoProprio(segunda)).not.toBeNull();
  });

  it('diz na exigência que recebe quais outras usam o arquivo, sem oferecer escolha', () => {
    const [primeira, segunda] = preparar();
    tela.exigencias().escreverExigencia(segunda, { exigenciaDeEnvioChave: 'gravada' });
    tela.detectar();

    expect(texto()).toContain('O arquivo enviado nesta vale também para CPF (2º de 2)');
    expect(tela.exigencias().exigenciaDoDocumento(primeira).exigenciaDeEnvioChave).toBeNull();
  });

  function recusar(...recusas: readonly (readonly [string, string, string])[]): void {
    tela.elementoDaTela
      .query(By.directive(DocumentosDaFaseComponent))
      .injector.get(RecusasDasExigencias)
      .registrar(
        recusas.map(([identificadorDaRegra, campo, mensagem]) => ({
          identificadorDaRegra,
          campo,
          mensagem,
          codigo: 'recusa.de.teste',
        })),
      );
    tela.detectar();
  }

  const junto = (identificador: string) => {
    const campo = escolha(identificador);
    const ids = campo.getAttribute('aria-describedby')?.split(' ') ?? [];
    const descricao = ids.map((id) => tela.nativo.querySelector(`#${id}`)?.textContent).join(' ');
    return { invalido: campo.getAttribute('aria-invalid'), descricao };
  };

  it('mostra duas recusas do servidor ao mesmo tempo, cada uma na sua exigência', () => {
    const [primeira, segunda] = preparar();
    recusar(
      [primeira, 'documento.exigenciaDeEnvioChave', 'Recusa da primeira.'],
      [segunda, 'documento.exigenciaDeEnvioChave', 'Recusa da segunda.'],
    );

    expect(junto(primeira)).toMatchObject({ invalido: 'true' });
    expect(junto(primeira).descricao).toContain('Recusa da primeira.');
    expect(junto(segunda).descricao).toContain('Recusa da segunda.');
    expect(junto(segunda).descricao).not.toContain('Recusa da primeira.');
  });

  it('mantém os campos do arquivo quando o servidor recusa o que está neles', () => {
    const [, segunda] = preparar();
    escolher(segunda, 'gravada');
    recusar([segunda, 'documento.requisitos.tamanhoMaximoBytes', 'Tamanho recusado.']);

    expect(arquivoProprio(segunda)).not.toBeNull();
    expect(texto()).toContain('Tamanho recusado.');
  });

  it('nomeia com a fase a dependente de outra fase, ao avisar da remoção', () => {
    const [primeira, segunda] = preparar();
    tela.exigencias().escreverExigencia(segunda, {
      exigenciaDeEnvioChave: 'gravada',
      faseCodigo: 'HOMOLOGACAO_INSCRICOES',
    });
    tela.detectar();

    tela.documentos().removerDocumento(primeira, tela.nativo);
    tela.detectar();

    expect(document.body.textContent?.replace(/\s+/g, ' ')).toContain('CPF da fase ');
  });

  it('avisa, antes de remover, que a dependente passa a pedir o próprio arquivo', () => {
    const [primeira, segunda] = preparar();
    tela.exigencias().escreverExigencia(segunda, { exigenciaDeEnvioChave: 'gravada' });
    tela.detectar();

    tela.documentos().removerDocumento(primeira, tela.nativo);
    tela.detectar();

    expect(document.body.textContent?.replace(/\s+/g, ' ')).toContain(
      'CPF (2º de 2) usa o arquivo enviado nesta exigência; ela passará a pedir o próprio arquivo.',
    );
  });
});
