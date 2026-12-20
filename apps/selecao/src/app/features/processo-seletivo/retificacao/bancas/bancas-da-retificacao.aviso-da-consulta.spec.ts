import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import {
  andamento,
  comRegra,
  comRecurso,
  documento,
  montar,
} from './controles-da-retificacao.testing';

const sufixo = '-aviso-da-consulta';
const id = `retificacao-fase-fase${sufixo}`;
const idDaEtapa = `retificacao-etapa-etapa${sufixo}`;
const comEtapa = {
  ...documento,
  etapas: [
    {
      chave: 'etapa',
      nome: 'Prova',
      faseChave: 'fase',
      bancas: [{ chave: 'banca-etapa', tipoBancaCodigo: 'TIPO' }],
      recursos: [{ prazoValor: 2, admiteInstanciaSuperior: false, prazoSegundaInstanciaValor: 3 }],
    },
  ],
};

function conteudo(tela: ReturnType<typeof montar>['tela']): HTMLElement {
  return tela.nativeElement as HTMLElement;
}

function citacoes(elemento: HTMLElement): HTMLElement[] {
  return [...elemento.querySelectorAll<HTMLElement>('[aria-describedby]')].filter((e) =>
    e
      .getAttribute('aria-describedby')
      ?.split(/\s+/)
      .some((valor) => valor.endsWith(sufixo)),
  );
}

function baseCompleta() {
  return comRecurso(comRegra(documento), {
    prazoValor: 2,
    admiteInstanciaSuperior: false,
    prazoSegundaInstanciaValor: 3,
  });
}

function grupoPorRotulo(raiz: HTMLElement, nome: string) {
  return [...raiz.querySelectorAll<HTMLElement>('[role="group"]')].find((e) => {
    const rotulo = e.getAttribute('aria-labelledby');
    return rotulo && raiz.querySelector(`[id="${rotulo}"]`)?.textContent?.trim() === nome;
  });
}

function controle(raiz: HTMLElement, nome: string): HTMLElement | undefined {
  const botoes = [...raiz.querySelectorAll<HTMLButtonElement>('button')];
  if (nome === 'grupo da lista')
    return (
      botoes
        .find((e) => e.textContent?.trim() === 'Acrescentar banca')
        ?.closest('[role="group"]') ?? undefined
    );
  if (nome === 'Deliberação da banca') return grupoPorRotulo(raiz, nome);
  if (nome.startsWith('Prazo'))
    return [...raiz.querySelectorAll<HTMLFieldSetElement>('fieldset')].find((e) =>
      e.querySelector(':scope > legend')?.textContent?.trim().startsWith(nome),
    );
  return botoes.find((e) => e.textContent?.trim() === nome);
}

function secaoDaEtapa(raiz: HTMLElement): HTMLElement {
  const secao = raiz.querySelector<HTMLElement>(
    'section[aria-labelledby="retificacao-etapa-etapa-titulo"]',
  );
  if (secao === null) throw new Error('Seção da etapa não encontrada');
  return secao;
}

function semCitacao(secao: HTMLElement, nome: string, avisoId: string) {
  expect(controle(secao, nome)).toBeTruthy();
  expect(controle(secao, nome)?.getAttribute('aria-describedby')?.split(/\s+/) ?? []).not.toContain(
    avisoId,
  );
}

function conferirDescricao(raiz: HTMLElement, alvo: HTMLElement | undefined, avisoId: string) {
  const aviso = raiz.querySelector<HTMLParagraphElement>(`p[id="${avisoId}"]`);
  const ids = alvo?.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
  expect(aviso?.textContent?.trim()).toBeTruthy();
  expect(ids).toContain(avisoId);
  const descricao = ids
    .map((valor) => raiz.querySelector(`[id="${valor}"]`)?.textContent ?? '')
    .join(' ');
  expect(descricao).toContain(aviso?.textContent?.trim());
}

describe('Aviso da consulta das bancas', () => {
  it.each(['CONCLUIDA', 'ausente'])('exibe aviso para andamento %s', (situacao) => {
    andamento.set(situacao === 'ausente' ? new Map() : new Map([['fase', situacao]]));
    const elemento = conteudo(montar().tela);
    const aviso = elemento.querySelector<HTMLParagraphElement>(`p#${id}`);
    expect(aviso?.textContent?.trim()).toBeTruthy();
    expect(elemento.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  });

  it('mantém ids únicos para fase, etapa e duas bancas', () => {
    andamento.set(new Map([['fase', 'CONCLUIDA']]));
    const fase = comEtapa.cronograma!.fases![0];
    const base = {
      ...comEtapa,
      cronograma: {
        fases: [
          {
            ...fase,
            bancasRequeridas: [
              ...fase.bancasRequeridas!,
              { chave: 'outra', tipoBancaCodigo: 'TIPO' },
            ],
          },
        ],
      },
    };
    const elemento = conteudo(montar(base).tela);
    const avisos = [...elemento.querySelectorAll<HTMLElement>(`[id$="${sufixo}"]`)];
    expect(avisos.map((aviso) => aviso.id)).toEqual([id, `retificacao-etapa-etapa${sufixo}`]);
    for (const aviso of avisos)
      expect(elemento.querySelectorAll(`[id="${aviso.id}"]`)).toHaveLength(1);
  });

  it.each([
    'grupo da lista',
    'Acrescentar banca',
    'Deliberação da banca',
    'Prazo de interposição',
    'Prazo para recorrer em 2ª instância',
    'Retirar o prazo da 2ª instância',
  ])('associa o aviso da fase a %s', (nome) => {
    andamento.set(new Map([['fase', 'CONCLUIDA']]));
    const elemento = conteudo(montar(baseCompleta()).tela);
    conferirDescricao(elemento, controle(elemento, nome), id);
  });

  it.each(['Prazo para recorrer em 2ª instância', 'Retirar o prazo da 2ª instância'])(
    'associa e remove o aviso da etapa em %s',
    (nome) => {
      andamento.set(new Map([['fase', 'CONCLUIDA']]));
      const { tela } = montar(comEtapa);
      const elemento = conteudo(tela);
      const secao = secaoDaEtapa(elemento);
      conferirDescricao(elemento, controle(secao, nome), idDaEtapa);
      semCitacao(secao, nome, id);
      andamento.set(new Map([['fase', 'EM_ANDAMENTO']]));
      tela.detectChanges();
      expect(elemento.querySelector(`p[id="${idDaEtapa}"]`)).toBeNull();
      semCitacao(secao, nome, idDaEtapa);
      semCitacao(secao, nome, id);
    },
  );

  it('associa o aviso ao botão de retirar votação do recurso', () => {
    andamento.set(new Map([['fase', 'CONCLUIDA']]));
    const base = comRegra(documento);
    const banca = base.cronograma!.fases![0].bancasRequeridas![0];
    Object.assign(banca.regraDeDeliberacao!, { modo: 'ATO_INDIVIDUAL' });
    const elemento = conteudo(montar(base).tela);
    const botao = [...elemento.querySelectorAll('button')].find((e) =>
      e.textContent?.includes('Retirar a votação do recurso'),
    );
    expect(botao?.getAttribute('aria-describedby')?.split(/\s+/)).toContain(id);
    expect(elemento.querySelector(`#${id}`)?.textContent?.trim()).toBeTruthy();
  });

  it.each(['EM_ANDAMENTO', 'POR_COMECAR'])('remove aviso e bloqueios em %s', (situacao) => {
    andamento.set(new Map([['fase', situacao]]));
    const elemento = conteudo(montar(baseCompleta()).tela);
    expect(elemento.querySelector(`#${id}`)).toBeNull();
    expect(citacoes(elemento)).toHaveLength(0);
    expect(elemento.querySelector('[aria-disabled]')).toBeNull();
  });

  it('remove aviso e referências juntos ao liberar', () => {
    andamento.set(new Map([['fase', 'CONCLUIDA']]));
    const { tela } = montar(baseCompleta());
    const elemento = conteudo(tela);
    expect(citacoes(elemento).length).toBeGreaterThan(0);
    andamento.set(new Map([['fase', 'EM_ANDAMENTO']]));
    tela.detectChanges();
    expect(elemento.querySelector(`#${id}`)).toBeNull();
    expect(citacoes(elemento)).toHaveLength(0);
  });

  it('não apresenta violações de acessibilidade na consulta', async () => {
    andamento.set(new Map([['fase', 'CONCLUIDA']]));
    const elemento = conteudo(montar(baseCompleta()).tela);
    document.body.append(elemento);
    const resultado = await axe.run(elemento, {
      rules: { region: { enabled: false }, 'heading-order': { enabled: false } },
    });
    elemento.remove();
    expect(resultado.violations).toEqual([]);
  });
});
