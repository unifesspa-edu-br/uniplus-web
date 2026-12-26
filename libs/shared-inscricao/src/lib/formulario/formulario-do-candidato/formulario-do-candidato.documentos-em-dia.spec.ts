import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ComponentFixture } from '@angular/core/testing';

import type { DocumentoAvaliado } from './documentos-avaliados';
import {
  arquivoVerificado,
  configurarOBloco,
  documento,
  DOCUMENTOS_E_OUTRA,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
  NO_PROCESSO,
} from './documentos-da-inscricao.testing';
import { CenarioDoEnvio, CONFIRMADO } from './envio-do-documento.testing';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';

const NOME = 'Contracheque';
const atendido = (nome: string, ...ids: string[]): DocumentoAvaliado =>
  documento(nome, { situacao: 'SATISFEITA', arquivos: ids.map(arquivoVerificado) });

describe('a seção dos documentos logo depois de a API confirmar um envio ou uma retirada', () => {
  let envio: CenarioDoEnvio['envio'];
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;
  let tela: HTMLElement;

  beforeEach(() => {
    configurarOBloco();
    envio = new CenarioDoEnvio().envio;
  });
  afterEach(() => tela.remove());

  const montar = (...documentos: DocumentoAvaliado[]): void => {
    const entradas = entradasDoBloco(naTela(nestaFase(...documentos)), envio, null);
    fixture = montarOBloco(
      { ...entradas, exigirSecaoValida: true },
      DOCUMENTOS_E_OUTRA,
      NO_PROCESSO,
    );
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
  };
  const remover = async (posicao = 0): Promise<void> => {
    const botoes = tela.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remover"]');
    botoes[posicao].click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const confirmar = (id: string): void => {
    const chave = `exigencia-${NOME}:`;
    const situacao = 'EM_VERIFICACAO';
    envio.arquivos.set([
      { ...CONFIRMADO, chave, situacao, arquivoId: id, apresentacaoId: `apresentacao-${id}` },
    ]);
    fixture.detectChanges();
  };
  /** A avaliação pedida depois de tudo o que o envio já confirmou. */
  const avaliar = (...documentos: DocumentoAvaliado[]): void => {
    const alteracoesConsideradas = envio.alteracoes();
    const avaliacao = naTela(nestaFase(...documentos), { alteracoesConsideradas });
    fixture.componentRef.setInput('avaliacao', avaliacao);
    fixture.detectChanges();
  };
  const avancar = (): string => {
    const botoes = [...tela.querySelectorAll('button')];
    botoes.find((b) => b.textContent?.includes('Outra seção') && !b.closest('li'))?.click();
    fixture.detectChanges();
    return tela.querySelector('h3')?.textContent ?? '';
  };
  const concluida = (): boolean =>
    [...tela.querySelectorAll('li.ui-steps__item')]
      .find((passo) => passo.textContent?.includes('Documentos'))
      ?.classList.contains('is-done') ?? false;

  it('retirado o único arquivo de um obrigatório, a seção fica pendente e «Avançar» não sai dela', async () => {
    montar(atendido(NOME, 'a1'));

    await remover();

    expect(avancar()).toContain('Documentos');
    expect(tela.querySelector('.alert__title')?.textContent).toContain('Falta enviar 1 documento');
    expect(concluida()).toBe(false);
    expect(tela.textContent).toContain('O arquivo foi retirado.');
  });

  const etiquetasDaSituacao = (): string[] =>
    [...tela.querySelectorAll('.lista-de-documentos__situacao')].map(
      (etiqueta) => etiqueta.textContent?.trim() ?? '',
    );

  it('a etiqueta da situação antiga some até a nova avaliação', async () => {
    montar(atendido(NOME, 'a1'));
    expect(etiquetasDaSituacao()).toEqual(['Exigido pelas suas respostas']);

    await remover();
    expect(etiquetasDaSituacao()).toEqual([]);

    avaliar(documento(NOME));
    expect(etiquetasDaSituacao()).toEqual(['Exigido pelas suas respostas']);
  });

  it('retirado um de dois arquivos aceitos, não fica pendência', async () => {
    montar(atendido(NOME, 'a1', 'a2'));

    await remover();

    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(avancar()).toContain('Outra seção');
  });

  it('retirado o arquivo aceito, o que está em verificação ainda precisa do resultado', async () => {
    const emVerificacao = { ...arquivoVerificado('a2'), situacao: 'EM_VERIFICACAO' as const };
    const arquivos = [arquivoVerificado('a1'), emVerificacao];
    montar(documento(NOME, { situacao: 'SATISFEITA', arquivos }));

    await remover();

    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(avancar()).toContain('Documentos');
    expect(tela.textContent).toContain('Aguarde a verificação completa');
  });

  it('retirado o arquivo de um facultativo, não fica pendência', async () => {
    montar({ ...atendido(NOME, 'a1'), obrigatorio: false });

    await remover();

    expect(avancar()).toContain('Outra seção');
  });

  it('confirmado o envio, «Avançar» espera a verificação ainda com a avaliação antiga', () => {
    montar(documento(NOME));

    confirmar('novo');

    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(fixture.componentInstance.haArquivoEmVerificacao()).toBe(true);
    expect(avancar()).toContain('Documentos');
    expect(tela.textContent).toContain('Aguarde a verificação completa');
  });

  it('se a nova avaliação não traz o arquivo, a seção volta a pendente e aceita outro', () => {
    montar(documento(NOME));
    confirmar('novo');

    avaliar(documento(NOME));

    expect(avancar()).toContain('Documentos');
    expect(tela.querySelector('.alert__title')?.textContent).toContain('Falta enviar 1 documento');
    expect(tela.querySelector<HTMLInputElement>('input[type="file"]')?.disabled).toBe(false);

    confirmar('outro');
    avaliar(atendido(NOME, 'outro'));
    expect(avancar()).toContain('Outra seção');
  });

  describe('o que o cartão diz da situação', () => {
    const HISTORICO = 'Histórico escolar';
    const satisfeito = (documentoAvaliado: DocumentoAvaliado): DocumentoAvaliado => ({
      ...documentoAvaliado,
      situacao: { rotulo: 'Satisfeita', variante: 'success' },
    });
    const peloArquivoDeOutro = (): DocumentoAvaliado =>
      documento(HISTORICO, {
        exigenciaDeEnvioId: `exigencia-${NOME}`,
        acoes: { podeEnviarArquivo: false },
        situacao: 'SATISFEITA',
      });
    const detalhes = (): string[] =>
      [...tela.querySelectorAll('.lista-de-documentos__meta')].map(
        (p) => p.textContent?.trim() ?? '',
      );

    it('retirado o arquivo, nem quem o recebe nem quem o usa dizem a situação antiga', async () => {
      montar(satisfeito(atendido(NOME, 'a1')), satisfeito(peloArquivoDeOutro()));
      const formatos = detalhes();
      expect(etiquetasDaSituacao()).toEqual(['Satisfeita', 'Satisfeita']);

      await remover();
      expect(etiquetasDaSituacao()).toEqual([]);
      expect(detalhes()).toEqual(formatos);

      avaliar(documento(NOME), documento(HISTORICO, { exigenciaDeEnvioId: `exigencia-${NOME}` }));
      expect(etiquetasDaSituacao()).toEqual([
        'Exigido pelas suas respostas',
        'Exigido pelas suas respostas',
      ]);
    });
  });

  describe('o que o leitor de tela ouve', () => {
    const FALTA_UM = 'Falta enviar 1 documento.';
    const TERMINOU = 'A verificação dos documentos obrigatórios terminou.';
    const ouvido = (): string =>
      tela.querySelectorAll('ui-regiao-de-aviso')[1].textContent?.trim() ?? '';
    const comArquivo = (situacao: 'EM_VERIFICACAO' | 'RECUSADO'): DocumentoAvaliado =>
      documento(NOME, { arquivos: [{ ...arquivoVerificado('a1'), situacao }] });

    it('na retirada, que o documento falta', async () => {
      montar(atendido(NOME, 'a1'));

      await remover();

      expect(ouvido()).toBe(FALTA_UM);
    });

    it('no fim da verificação, que ela terminou', () => {
      montar(comArquivo('EM_VERIFICACAO'));

      avaliar(atendido(NOME, 'a1'));

      expect(ouvido()).toBe(TERMINOU);
    });

    it('na recusa, que o documento falta, sem dizer que a verificação terminou', () => {
      montar(comArquivo('EM_VERIFICACAO'));

      avaliar(comArquivo('RECUSADO'));

      expect(ouvido()).toBe(FALTA_UM);
    });

    it('do documento que deixou de ser pedido, só isso', () => {
      montar(comArquivo('EM_VERIFICACAO'));

      avaliar();

      expect(ouvido()).toContain(`Deixou de ser pedido: ${NOME}.`);
      expect(ouvido()).not.toContain(TERMINOU);
    });
  });
});
