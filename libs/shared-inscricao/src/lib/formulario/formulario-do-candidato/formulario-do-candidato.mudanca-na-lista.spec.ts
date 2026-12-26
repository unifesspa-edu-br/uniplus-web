import type { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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
} from './documentos-da-inscricao.testing';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import { CenarioDoEnvio } from './envio-do-documento.testing';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';

const COM_FAMILIA: FormularioDoCandidato = {
  ...FORMULARIO,
  coleta: { ...FORMULARIO.coleta, grupos: [COMPOSICAO_FAMILIAR] },
};
const PENSAO = 'Comprovante de pensão';
const DA_MARINA = `${PENSAO} — Marina Exemplo`;
const comprovante = (exigenciaId: string, ajustes: Parameters<typeof documento>[1] = {}) =>
  daPessoa(PENSAO, 'o2', { exigenciaId, ...ajustes });
const ANEXADO = { situacao: 'SATISFEITA', arquivos: [arquivoVerificado('a1')] };
const DO_CAIO = daPessoa('Renda', 'o3');
const NAO_VALE = 'O arquivo anexado antes não vale para este pedido.';

describe('o aviso da mudança na lista de documentos', () => {
  let envio: CenarioDoEnvio['envio'];
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;
  let tela: HTMLElement;

  beforeEach(() => {
    configurarOBloco();
    envio = new CenarioDoEnvio().envio;
  });
  afterEach(() => tela.remove());

  const montar = (...documentos: DocumentoAvaliado[]): void => {
    fixture = montarOBloco(
      {
        ...entradasDoBloco(naTela(nestaFase(...documentos)), envio, null),
        inicial: { respostas: {}, grupos: TRES_PESSOAS, paginasConcluidas: [] },
      },
      COM_FAMILIA,
    );
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    irAoPasso('Reserva');
  };
  const avaliar = (...documentos: DocumentoAvaliado[]): void => {
    const alteracoesConsideradas = envio.alteracoes();
    const avaliacao = naTela(nestaFase(...documentos), { alteracoesConsideradas });
    fixture.componentRef.setInput('avaliacao', avaliacao);
    fixture.detectChanges();
  };
  const semEspacos = (elemento: Element | null): string =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const aviso = (): HTMLElement | null => tela.querySelector('insc-aviso-da-mudanca-na-lista');
  const itens = (): string[] => [...(aviso()?.querySelectorAll('li') ?? [])].map(semEspacos);
  const clicar = (texto: string, dentroDe: Element | null = tela): void => {
    const botoes = [...(dentroDe?.querySelectorAll('button') ?? [])];
    const botao = botoes.find((b) => semEspacos(b).includes(texto));
    if (!botao) throw new Error(`Botão «${texto}» não encontrado`);
    botao.click();
    fixture.detectChanges();
  };
  function irAoPasso(nome: string): void {
    clicar(nome, tela.querySelector('ui-steps'));
  }

  it('diz o documento, a pessoa e a obrigatoriedade, abaixo da seção que muda a lista', () => {
    montar(documento('Histórico'));
    expect(aviso()).toBeNull();

    avaliar(comprovante('e1'));

    expect(semEspacos(aviso())).toContain('A lista de documentos mudou');
    expect(itens()).toEqual([
      `Passou a ser pedido: ${DA_MARINA} (obrigatório).`,
      'Deixou de ser pedido: Histórico.',
    ]);
    expect(aviso()?.previousElementSibling?.tagName).toBe('SECTION');
  });

  it('a avaliação que não muda a lista não o mostra', () => {
    montar(comprovante('e1'));

    avaliar(comprovante('e1', ANEXADO));

    expect(aviso()).toBeNull();
  });

  it('aparece sem tirar o foco do campo, com o texto numa única região de avisos', () => {
    montar();
    const campo = tela.querySelector<HTMLInputElement>('[data-campo="PCD"] input');
    campo?.focus();

    avaliar(comprovante('e1', { obrigatorio: false }));

    expect(campo).not.toBeNull();
    expect(document.activeElement).toBe(campo);
    const vivas = [...tela.querySelectorAll('[aria-live], [role="alert"], [role="status"]')];
    expect(vivas.filter((r) => semEspacos(r).includes(itens()[0]))).toHaveLength(1);
    expect(aviso()?.querySelector('[aria-live], [role="alert"]')).toBeNull();
  });

  it('leva ao cartão em que se anexa de novo, abrindo o grupo da pessoa', () => {
    montar(comprovante('e1', ANEXADO), DO_CAIO);
    avaliar(comprovante('e2', { obrigatorio: false }), DO_CAIO);
    expect(itens()).toEqual([
      `Passou a ser facultativo: ${DA_MARINA}. ${NAO_VALE} ` +
        `Se quiser enviá-lo, anexe de novo. Ir ao documento: ${DA_MARINA}`,
    ]);

    clicar('Ir ao documento');

    expect(document.activeElement?.tagName).toBe('H4');
    expect(semEspacos(document.activeElement)).toBe(DA_MARINA);
    expect(document.activeElement?.closest('[hidden]')).toBeNull();
  });

  it('anexado o arquivo, deixa de pedir o envio sem anunciar a mudança outra vez', () => {
    montar(comprovante('e1', ANEXADO));
    avaliar(comprovante('e2'));
    const anunciado = () => semEspacos(tela.querySelector('[aria-live]'));
    const antes = anunciado();

    avaliar(comprovante('e2', ANEXADO));

    expect(itens()).toEqual([`Continua pedido: ${DA_MARINA} (obrigatório).`]);
    expect(aviso()?.querySelector('li button')).toBeNull();
    expect(anunciado()).toBe(antes);
  });

  it('na volta à resposta anterior, diz que o arquivo foi mantido e não pede outro', () => {
    montar(comprovante('e1', ANEXADO));
    avaliar(comprovante('e2'));
    expect(itens()[0]).toContain('É preciso anexar de novo.');

    avaliar(comprovante('e1', ANEXADO));

    expect(itens()).toEqual([
      `Continua pedido: ${DA_MARINA} (obrigatório). O arquivo anexado antes foi mantido.`,
    ]);
    expect(aviso()?.querySelector('li button')).toBeNull();
  });

  it('continua depois de trocar de seção, anexar e retirar um arquivo', async () => {
    montar();
    avaliar(comprovante('e1'));
    const dito = itens();

    irAoPasso('Documentos');
    expect(itens()).toEqual(dito);
    avaliar(comprovante('e1', ANEXADO));
    expect(itens()).toEqual(dito);
    tela.querySelector<HTMLButtonElement>('button[aria-label^="Remover"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(envio.remover).toHaveBeenCalledOnce();
    expect(itens()).toEqual(dito);
  });

  it('fechado, leva o foco ao título da seção e só volta com outra mudança', () => {
    montar();
    avaliar(comprovante('e1'));

    clicar('Fechar aviso');

    expect(aviso()).toBeNull();
    expect(document.activeElement).toBe(tela.querySelector('h3'));
    avaliar(comprovante('e1', ANEXADO));
    expect(aviso()).toBeNull();

    avaliar(comprovante('e1', ANEXADO), DO_CAIO);
    expect(itens()).toEqual(['Passou a ser pedido: Renda — Caio Exemplo (obrigatório).']);
  });

  it('depois de fechado, a seção de documentos ainda diz o que falta anexar', () => {
    montar();
    avaliar(comprovante('e1'));
    clicar('Fechar aviso');

    irAoPasso('Documentos');

    expect(semEspacos(tela.querySelector('ui-recolhivel button'))).toBe(
      'Marina Exemplo: falta 1 de 1',
    );
    const queFaltam = fixture.componentInstance
      .pendenciasPorSecao()
      .flatMap((p) => p.itens.map((item) => item.rotulo));
    expect(queFaltam).toContain(DA_MARINA);
  });
});
