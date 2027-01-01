import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ACOES,
  DADOS_PARA_QUEM_MARCA,
  SEM_SESSAO,
  montar,
  responder,
  sessaoPresencial,
} from './sessoes-da-banca.testing';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

describe('dados da pessoa', () => {
  it('mostra os dados nas duas listas sem alterar o nome dos controles', async () => {
    const montagem = await montar();
    const participante = {
      participacaoId: 'x1',
      convocacaoId: 'v1',
      numeroInscricao: '123',
      nome: 'Pessoa Exemplo',
      ...DADOS_PARA_QUEM_MARCA,
    };
    await responder(montagem, {
      semSessao: [{ ...SEM_SESSAO[0], ...DADOS_PARA_QUEM_MARCA }],
      sessoes: [sessaoPresencial({ participantes: [participante], acoes: ACOES })],
    });
    const listas = document.querySelectorAll('sel-dados-da-pessoa');
    expect(listas).toHaveLength(2);
    for (const lista of listas) {
      for (const dado of [
        'Curso de Exemplo',
        'Cidade de Exemplo',
        'pessoa.exemplo@gmail.com',
        'Modalidade de Exemplo',
        'Deficiência de Exemplo',
      ]) {
        expect(lista.textContent).toContain(dado);
      }
    }
    const controles = Array.from(document.querySelectorAll('label.checkbox'));
    expect(controles.map((label) => label.textContent?.replace(/\s+/g, ' ').trim())).toEqual(
      expect.arrayContaining(['Marcar 20270000111', 'Marcar 123, Pessoa Exemplo']),
    );
    expect(controles.every((label) => !label.querySelector('sel-dados-da-pessoa'))).toBe(true);
  });

  it('não mostra dados ou coluna vazia quando os campos são omitidos', async () => {
    const montagem = await montar();
    await responder(montagem);
    const dados = Array.from(document.querySelectorAll('sel-dados-da-pessoa'));
    expect(dados.length).toBeGreaterThan(0);
    expect(dados.every((elemento) => elemento.textContent?.trim() === '')).toBe(true);
    expect(document.querySelector('th')?.textContent).not.toContain('Curso');
  });

  it('trata campo nulo como omitido', async () => {
    const montagem = await montar();
    await responder(montagem, {
      semSessao: [
        {
          ...SEM_SESSAO[0],
          curso: null,
          cidadeDoLocalDeOferta: null,
          gmail: null,
          modalidade: null,
          deficiencias: null,
        },
      ],
      sessoes: [],
    });
    expect(document.querySelector('sel-dados-da-pessoa')?.textContent?.trim()).toBe('');
  });

  it('distingue deficiência não declarada do campo omitido e não inventa Gmail', async () => {
    const montagem = await montar();
    await responder(montagem, {
      semSessao: [{ ...SEM_SESSAO[0], deficiencias: [] }, { ...SEM_SESSAO[1] }],
      sessoes: [],
    });
    const dados = document.querySelectorAll('sel-dados-da-pessoa');
    expect(dados[0].textContent).toContain('Não declarou deficiência');
    expect(dados[1].textContent?.trim()).toBe('');
    expect(document.querySelector('sel-pessoas-sem-sessao')?.textContent).not.toContain('Gmail');
  });

  it('informa a confirmação do Gmail somente quando conhecida', async () => {
    const montagem = await montar();
    await responder(montagem, {
      semSessao: [
        { ...SEM_SESSAO[0], gmail: 'pessoa.exemplo@gmail.com', gmailConfirmado: false },
        { ...SEM_SESSAO[1], gmail: 'outra.exemplo@gmail.com', gmailConfirmado: true },
        {
          ...SEM_SESSAO[0],
          convocacaoId: 'v7',
          gmail: 'pessoa.exemplo@gmail.com',
          gmailConfirmado: null,
        },
        { ...SEM_SESSAO[1], convocacaoId: 'v8', gmail: 'outra.exemplo@gmail.com' },
      ],
      sessoes: [],
    });
    const dados = document.querySelectorAll('sel-dados-da-pessoa');
    expect(dados[0].textContent).toContain('ainda não confirmado pela pessoa');
    expect(dados[1].textContent).toContain('— confirmado pela pessoa');
    expect(dados[2].textContent).not.toContain('confirmado pela pessoa');
    expect(dados[3].textContent).not.toContain('confirmado pela pessoa');
  });

  it('mostra os dados recebidos por integrante da banca sem Gmail', async () => {
    const montagem = await montar();
    await responder(montagem, {
      semSessao: [],
      sessoes: [
        sessaoPresencial({
          participantes: [
            {
              participacaoId: 'x1',
              convocacaoId: 'v1',
              numeroInscricao: '123',
              nome: 'Pessoa Exemplo',
              curso: DADOS_PARA_QUEM_MARCA.curso,
              cidadeDoLocalDeOferta: DADOS_PARA_QUEM_MARCA.cidadeDoLocalDeOferta,
              modalidade: DADOS_PARA_QUEM_MARCA.modalidade,
              deficiencias: DADOS_PARA_QUEM_MARCA.deficiencias,
            },
          ],
        }),
      ],
    });
    const texto = document.querySelector('sel-participantes-da-sessao')?.textContent;
    for (const dado of [
      'Curso de Exemplo',
      'Cidade de Exemplo',
      'Modalidade de Exemplo',
      'Deficiência de Exemplo',
    ]) {
      expect(texto).toContain(dado);
    }
    expect(texto).not.toContain('Gmail');
  });
});
