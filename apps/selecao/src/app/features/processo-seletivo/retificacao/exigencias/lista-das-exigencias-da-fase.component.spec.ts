import axe from 'axe-core';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { andamentoFicticio, baseDaRetificacao } from '../retificacao.testing';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'INSCRICAO',
  noMesmoMomentoDaAnterior: false,
};
const exigencia = {
  chave: 'a',
  tipoDocumentoCodigo: 'DOC',
  tipoDocumentoNome: 'DOC',
  faseChave: 'fase',
  obrigatorio: true,
};
const grupo = {
  restauracao: {
    exigencias: [
      { ...exigencia, chave: 'b' },
      { ...exigencia, chave: 'c' },
    ],
    regras: [],
  },
  voltaForaDoGrupo: false,
};

function preparar(
  podeEnviar = true,
  andamento = 'EM_ANDAMENTO',
  publicadas: readonly object[] = [exigencia],
) {
  TestBed.configureTestingModule({
    imports: [ListaDasExigenciasDaFaseComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: andamentoFicticio(new Map([['fase', andamento]])),
      },
      { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(podeEnviar) } },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: { fases: [fase] },
    documentosExigidos: { exigencias: publicadas, regrasDeComprovacao: [] },
  } as DocumentoDaConfiguracao;
  edicao.abrir({ ...base, documento });
  edicao.registrarExigenciasRetiradasAntes(grupo.restauracao.exigencias);
  const tela = TestBed.createComponent(ListaDasExigenciasDaFaseComponent);
  tela.componentRef.setInput('fase', fase);
  tela.componentRef.setInput('tipos', []);
  tela.componentRef.setInput('retiradasAntes', [grupo]);
  tela.detectChanges();
  return { tela, edicao, documento };
}

describe('Lista das exigências da fase', () => {
  it('retira e desfaz, com rótulos e foco na ação correspondente', async () => {
    const { tela, edicao, documento } = preparar();
    const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe('Retirar DOC (1º de 3) da fase INSCRICAO');
    expect(botao.getAttribute('aria-label')).toContain(botao.textContent?.trim());
    botao.click();
    tela.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(botao);
    expect(botao.getAttribute('aria-label')).toBe(
      'Desfazer a retirada de DOC (1º de 3) da fase INSCRICAO',
    );
    expect(botao.getAttribute('aria-label')).toContain(botao.textContent?.trim());
    botao.click();
    tela.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(botao);
    expect(edicao.documento()).toBe(documento);
  });
  it('pede confirmação para retirar a exigência em que outra envia o arquivo', () => {
    const dependente = { ...exigencia, chave: 'd', exigenciaDeEnvioChave: 'a' };
    const { tela, edicao } = preparar(true, 'EM_ANDAMENTO', [exigencia, dependente]);
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('O arquivo enviado nesta vale também para DOC');
    expect(elemento.textContent).toContain('Usa o arquivo enviado em DOC');

    elemento.querySelector<HTMLButtonElement>('button[data-exigencia="a"]')?.click();
    tela.detectChanges();

    expect(edicao.alteracoesDasExigencias().retiradas).toEqual([]);
    expect(elemento.textContent).toContain('usa o arquivo enviado em DOC');
    const confirmar = Array.from(elemento.querySelectorAll<HTMLButtonElement>('ui-dialog button'));
    confirmar.find((botao) => botao.textContent?.trim() === 'Retirar')?.click();
    tela.detectChanges();
    elemento.querySelector('dialog')?.dispatchEvent(new Event('close'));

    expect(edicao.alteracoesDasExigencias().retiradas).toEqual(['a']);
  });
  it('restaura e desfaz o grupo inteiro', () => {
    const { tela, edicao } = preparar();
    const botao = tela.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe(
      'Restaurar o grupo: DOC (2º de 3) da fase INSCRICAO, DOC (3º de 3) da fase INSCRICAO',
    );
    expect(botao.getAttribute('aria-label')).toContain(botao.textContent?.trim());
    botao.click();
    tela.detectChanges();
    expect(botao.getAttribute('aria-label')).toBe(
      'Desfazer a restauração de DOC (2º de 3) da fase INSCRICAO, DOC (3º de 3) da fase INSCRICAO',
    );
    expect(botao.getAttribute('aria-label')).toContain(botao.textContent?.trim());
    expect(edicao.alteracoesDasExigencias().restauracoes).toHaveLength(1);
    botao.click();
    expect(edicao.alteracoesDasExigencias().restauracoes).toHaveLength(0);
  });
  it('impede retirada e restauração de fase concluída também pelos handlers', () => {
    const { tela, edicao, documento } = preparar(true, 'CONCLUIDA');
    const botoes = [...tela.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    expect(botoes.every((botao) => botao.disabled)).toBe(true);
    expect(tela.nativeElement.textContent).toContain('Fase concluída: só consulta.');
    tela.componentInstance['alternarRetirada'](exigencia);
    tela.componentInstance['alternarRestauracao'](grupo, botoes[1]);
    expect(edicao.documento()).toBe(documento);
    expect(edicao.alteracoesDasExigencias().restauracoes).toHaveLength(0);
  });
  it('permite apenas consulta sem permissão', () => {
    const { tela } = preparar(false);
    expect(tela.nativeElement.querySelectorAll('button')).toHaveLength(0);
  });
  it('explica quando a restauração volta fora do grupo', () => {
    const { tela } = preparar();
    tela.componentRef.setInput('retiradasAntes', [{ ...grupo, voltaForaDoGrupo: true }]);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain(
      'A consequência definida para o grupo não o acompanha.',
    );
  });
  it('não apresenta violações detectáveis de acessibilidade', async () => {
    const { tela } = preparar();
    const resultado = await axe.run(tela.nativeElement, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });

  it('tem as ações desabilitadas pelo fieldset durante o envio', () => {
    const { tela } = preparar();
    const grupoDeCampos = document.createElement('fieldset');
    grupoDeCampos.disabled = true;
    grupoDeCampos.append(tela.nativeElement);
    const botoes = Array.from(grupoDeCampos.querySelectorAll('button'));
    expect(botoes.length).toBeGreaterThan(0);
    expect(botoes.every((botao) => botao.matches(':disabled'))).toBe(true);
  });
});
