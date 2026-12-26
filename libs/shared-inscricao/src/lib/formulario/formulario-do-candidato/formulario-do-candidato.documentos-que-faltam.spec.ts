import { beforeEach, describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import {
  arquivoVerificado,
  configurarOBloco,
  documento,
  entradasDoBloco,
  FORMULARIO,
  montarOBloco,
  naTela,
  nestaFase,
  NO_PROCESSO,
} from './documentos-da-inscricao.testing';
import type { EnvioDeDocumentos } from './envio-de-documentos';
import { CenarioDoEnvio } from './envio-do-documento.testing';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import { apresentacaoDaPagina } from './formularios-de-exemplo.testing';

/** Os documentos primeiro e outra seção depois, para onde «Avançar» leva. */
const DOCUMENTOS_E_OUTRA: FormularioDoCandidato = {
  ...FORMULARIO,
  paginas: [
    { ...FORMULARIO.paginas[1], ordem: 0 },
    {
      codigo: 'OUTRA',
      codigoNasRegras: 'Inscricao:OUTRA',
      ordem: 1,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Outra seção'),
    },
  ],
  coleta: { itens: [], grupos: [] },
  regras: { paginas: [{ codigo: 'Inscricao:OUTRA', itens: [] }] },
};

describe('a seção dos documentos com documento obrigatório sem arquivo', () => {
  let envio: EnvioDeDocumentos;

  beforeEach(() => {
    configurarOBloco();
    envio = new CenarioDoEnvio().envio;
  });

  const montar = (documentos: DocumentoAvaliado[], comEnvio = true) => {
    const avaliacao = naTela(nestaFase(...documentos));
    const fixture = montarOBloco(
      { ...entradasDoBloco(avaliacao, comEnvio ? envio : null, null), exigirSecaoValida: true },
      DOCUMENTOS_E_OUTRA,
      NO_PROCESSO,
    );
    const tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    const passo = (nome: string): HTMLElement =>
      [...tela.querySelectorAll('li.ui-steps__item')].find((li) =>
        li.textContent?.includes(nome),
      ) as HTMLElement;
    const avancar = (): void => {
      [...tela.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Outra seção') && !b.closest('li'))
        ?.click();
      fixture.detectChanges();
    };
    const atualizar = (...novos: DocumentoAvaliado[]): void => {
      fixture.componentRef.setInput('avaliacao', naTela(nestaFase(...novos)));
      fixture.detectChanges();
    };
    const tituloAtual = (): string => tela.querySelector('h3')?.textContent ?? '';
    return { fixture, tela, passo, avancar, atualizar, tituloAtual };
  };

  it('«Avançar» fica na seção, leva o foco ao cartão e diz o que falta', () => {
    const { tela, passo, avancar, tituloAtual } = montar([documento('Contracheque')]);

    avancar();

    expect(tituloAtual()).toContain('Documentos');
    expect(document.activeElement?.tagName).toBe('H4');
    expect(document.activeElement?.textContent).toBe('Contracheque');
    expect(tela.querySelector('.alert__title')?.textContent).toContain('Falta enviar 1 documento');
    expect(tela.querySelector('.alert ul')?.textContent).toContain('Contracheque');
    expect(passo('Documentos').classList).toContain('is-error');
    expect(passo('Documentos').classList).not.toContain('is-done');
    expect(passo('Documentos').textContent).toContain('(com documento por enviar)');
    tela.remove();
  });

  it('com mais de um documento, diz quantos faltam enviar', () => {
    const { tela, avancar } = montar([documento('Contracheque'), documento('Identidade')]);

    avancar();

    expect(tela.querySelector('.alert__title')?.textContent).toContain(
      'Faltam enviar 2 documentos',
    );
    tela.remove();
  });

  it('cada item da lista é um botão que leva ao cartão do documento', () => {
    const { tela, avancar } = montar([documento('Contracheque'), documento('Identidade')]);
    avancar();
    const itens = tela.querySelectorAll<HTMLButtonElement>('.alert li button');

    itens[1].click();

    expect([...itens].map((item) => item.textContent?.trim())).toEqual([
      'Contracheque',
      'Identidade',
    ]);
    expect(document.activeElement?.tagName).toBe('H4');
    expect(document.activeElement?.textContent).toBe('Identidade');
    tela.remove();
  });

  it('o leitor de tela ouve quantos documentos faltam, e nada na carga', () => {
    const faltando = [documento('Contracheque'), documento('Identidade')];
    const { tela, atualizar } = montar(faltando);
    const ouvido = (): string =>
      tela.querySelectorAll('ui-regiao-de-aviso')[1].textContent?.trim() ?? '';
    expect(ouvido()).toBe('');

    atualizar(documento('Contracheque', { situacao: 'SATISFEITA' }), faltando[1]);
    expect(ouvido()).toBe('Falta enviar 1 documento.');

    atualizar(
      documento('Contracheque', { situacao: 'SATISFEITA' }),
      documento('Identidade', { situacao: 'SATISFEITA' }),
    );
    expect(ouvido()).toBe('Todos os documentos obrigatórios foram anexados.');

    atualizar(...faltando);
    expect(ouvido()).toBe('Faltam enviar 2 documentos.');
    tela.remove();
  });

  it('o documento que deixa de ser pedido não é anunciado como anexado', () => {
    const { tela, atualizar } = montar([documento('Contracheque')]);

    atualizar();

    const ouvido = tela.querySelectorAll('ui-regiao-de-aviso')[1].textContent;
    expect(ouvido).toContain('Deixou de ser exigido: Contracheque.');
    expect(ouvido).toContain('Nenhum documento obrigatório falta enviar.');
    expect(ouvido).not.toContain('anexados');
    tela.remove();
  });

  it('o documento facultativo não barra', () => {
    const { tela, passo, avancar, tituloAtual } = montar([
      documento('Extrato', { obrigatorio: false }),
    ]);

    avancar();

    expect(tituloAtual()).toContain('Outra seção');
    expect(passo('Documentos').classList).toContain('is-done');
    tela.remove();
  });

  it('a inscrição que não pede documentos segue como antes', () => {
    const { fixture, tela, passo, avancar, tituloAtual } = montar([]);

    avancar();

    expect(tituloAtual()).toContain('Outra seção');
    expect(passo('Documentos').classList).toContain('is-done');
    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(tela.textContent).not.toContain('Falta enviar');
    tela.remove();
  });

  it('a tela que não envia arquivo, como a simulação, não conta documento que falta', () => {
    const { fixture, tela } = montar([documento('Contracheque')], false);

    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    tela.remove();
  });

  it('com o arquivo em verificação, não diz que falta, mas a seção não fica concluída', () => {
    const arquivos = [{ ...arquivoVerificado('a1'), situacao: 'EM_VERIFICACAO' as const }];
    const { fixture, tela, passo, avancar, tituloAtual } = montar([
      documento('Contracheque', { arquivos }),
    ]);

    avancar();

    expect(tituloAtual()).toContain('Documentos');
    expect(fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(passo('Documentos').classList).not.toContain('is-done');
    expect(tela.textContent).toContain('Aguarde a verificação completa');
    tela.remove();
  });

  it('a situação da seção acompanha o arquivo anexado e o retirado', () => {
    const { tela, passo, avancar, atualizar } = montar([documento('Contracheque')]);
    avancar();

    atualizar(documento('Contracheque', { situacao: 'SATISFEITA' }));

    expect(passo('Documentos').classList).toContain('is-done');
    expect(tela.textContent).not.toContain('Falta enviar');

    atualizar(documento('Contracheque'));

    expect(passo('Documentos').classList).not.toContain('is-done');
    expect(tela.textContent).toContain('Falta enviar 1 documento');
    tela.remove();
  });
});
