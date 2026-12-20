import { expect, it } from 'vitest';
import { exigencia, rascunho, ID_RG } from '../../shared/exigencias/exigencias.testing';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { ID_INSCRICAO, ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { TIPOS_DOCUMENTO } from '../fase/fase.testing';
import { TestBed } from '@angular/core/testing';

const prazo = {
  escolha: 'COM_PRAZO',
  valor: 90,
  unidade: 'DIAS',
  referencia: { tipo: 'INICIO_DA_FASE', data: null, faseCodigo: 'AVALIACAO' },
  efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
};

describe('remoção de fase referenciada por documento', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function declararDocumento(faseCodigo: string, referenciaFaseCodigo = 'AVALIACAO'): void {
    tela.store.patchSection(
      'documentos',
      rascunho(
        exigencia({
          faseCodigo,
          prazoDeEmissao: {
            ...prazo,
            referencia: { ...prazo.referencia, faseCodigo: referenciaFaseCodigo },
          },
        }),
      ),
    );
    TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([
      { ...TIPOS_DOCUMENTO[0], id: ID_RG, nome: 'RG' },
    ]);
    tela.detectar();
  }

  function declararDocumentoComReferenciaForaDoCadastro(): void {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    tela.store.patchSection(
      'documentos',
      rascunho(
        exigencia({
          faseCodigo: 'COLETA_INSCRICAO',
          tipoDocumentoNome: 'Histórico escolar',
          prazoDeEmissao: prazo,
        }),
      ),
    );
    TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([]);
    tela.expansao.pedirRemocaoDaFase(1);
    tela.detectar();
  }

  function verificarAvisoDeReferencia(botao: HTMLButtonElement | null): void {
    expect(
      document.getElementById(botao?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain(
      'Troque a referência do prazo ou da validade destes documentos antes de remover a fase.',
    );
  }

  it('lista o documento de outra fase e impede confirmar', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    declararDocumento('COLETA_INSCRICAO');
    tela.expansao.pedirRemocaoDaFase(1);
    tela.detectar();
    const botao = tela.nativo.querySelector<HTMLButtonElement>('.btn--danger');
    expect(tela.nativo.textContent).toContain('RG');
    expect(tela.nativo.textContent).toContain('Inscrição');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    verificarAvisoDeReferencia(botao);
    botao?.click();
    expect(tela.expansao.remocaoAConfirmar()).toBe(1);
    tela.expansao.confirmarRemocaoDaFase(1);
    expect(tela.store.draft().cronograma.fases).toHaveLength(2);
  });

  it('mantém a confirmação quando a edição para depois de aberta', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.pedirRemocaoDaFase(1);
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
    const botao = tela.nativo.querySelector<HTMLButtonElement>('.btn--danger');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
    botao?.click();
    expect(tela.store.draft().cronograma.fases).toHaveLength(2);
    expect(tela.expansao.remocaoAConfirmar()).toBe(1);
  });

  it('nomeia pelo nome gravado o documento cujo tipo saiu do cadastro', () => {
    declararDocumentoComReferenciaForaDoCadastro();

    expect(tela.expansao.referenciasDaFase(1).map((item) => item.nome)).toEqual([
      'Histórico escolar',
    ]);
    expect(tela.nativo.textContent).toContain('Histórico escolar');
    expect(tela.nativo.textContent).not.toContain(ID_RG);
  });

  it('permite remover após trocar a referência', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    declararDocumento('COLETA_INSCRICAO');
    tela.expansao.pedirRemocaoDaFase(1);
    declararDocumento('COLETA_INSCRICAO', 'COLETA_INSCRICAO');
    tela.detectar();
    expect(tela.nativo.querySelector<HTMLButtonElement>('.btn--danger')?.disabled).toBe(false);
    tela.expansao.confirmarRemocaoDaFase(1);
    expect(tela.store.draft().cronograma.fases).toHaveLength(1);
  });

  it('não bloqueia referência de documento da própria fase', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    declararDocumento('AVALIACAO');
    tela.expansao.pedirRemocaoDaFase(1);
    expect(tela.cronograma.dependentesDaFase(1).referencias).toHaveLength(0);
    tela.expansao.confirmarRemocaoDaFase(1);
    expect(tela.store.draft().documentos.regrasDeComprovacao).toHaveLength(0);
  });
});
