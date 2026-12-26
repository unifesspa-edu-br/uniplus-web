import { describe, expect, it } from 'vitest';

import {
  CANDIDATO,
  FAMILIA,
  MAE,
  PAI,
  comoTexto,
  documento,
  documentoRepetido,
} from './documentos-avaliados.testing';
import type { CampoApresentado } from './formulario-do-candidato.model';
import { titulosNaOrdemDaLista } from './documentos-por-pessoa';
import { regrasDeDocumentos } from './regras-de-documentos';

const PERGUNTA_DO_NOME: CampoApresentado = {
  dadoCodigo: 'NOME_MEMBRO_FAMILIA',
  ordem: 0,
  apresentacao: {
    rotulo: 'Nome',
    tipoDeCampo: { codigo: 'TEXTO', rotulo: 'Texto' },
    ajuda: null,
    pedirConfirmacao: false,
  },
};
const FAMILIA_COM_NOME = { ...FAMILIA, subitens: [PERGUNTA_DO_NOME] };
const comNome = (ocorrencia: typeof MAE, nome: string) => ({
  ...ocorrencia,
  respostas: { ...ocorrencia.respostas, NOME_MEMBRO_FAMILIA: nome },
});
const FAMILIARES = {
  FAMILIA: [CANDIDATO, comNome(MAE, 'Marina Exemplo'), comNome(PAI, 'Caio Exemplo')],
};
const daPessoa = (nome: string, ocorrenciaId: string) =>
  documento(nome, { grupoCodigo: 'FAMILIA', ocorrenciaId });

describe('documentos da lista com o nome de cada pessoa', () => {
  it('cada documento leva o nome da pessoa de quem se pede', () => {
    const regras = regrasDeDocumentos(
      [daPessoa('CPF', 'o2'), daPessoa('CPF', 'o3')],
      [FAMILIA_COM_NOME],
      FAMILIARES,
    );

    expect(comoTexto(regras)).toEqual(['CPF — Marina Exemplo', 'CPF — Caio Exemplo']);
  });

  it('o item que junta os integrantes pede "de" antes do nome e "do" antes do número', () => {
    const grupos = { FAMILIA: [comNome(MAE, 'Marina Exemplo'), PAI] };

    const regras = regrasDeDocumentos(
      [documentoRepetido('RG', 'o2'), documentoRepetido('RG', 'o3')],
      [FAMILIA_COM_NOME],
      grupos,
    );

    expect(JSON.stringify(comoTexto(regras))).toContain('RG — de Marina Exemplo e do Integrante 2');
  });

  it('os títulos saem na ordem da lista, que junta os documentos do mesmo grupo', () => {
    const escolha = { grupos: documentoRepetido('RG', 'o2').grupos };
    const documentos = [
      { ...documento('Certidão'), ...escolha },
      daPessoa('CPF', 'o2'),
      { ...documento('Declaração'), ...escolha },
    ];

    const titulos = titulosNaOrdemDaLista(documentos, [FAMILIA_COM_NOME], FAMILIARES);

    expect([...titulos.values()]).toEqual(['Certidão', 'Declaração', 'CPF — Marina Exemplo']);
  });

  it('o documento de pessoa que saiu do formulário não tem título', () => {
    const titulos = titulosNaOrdemDaLista(
      [daPessoa('CPF', 'removida')],
      [FAMILIA_COM_NOME],
      FAMILIARES,
    );

    expect(titulos.size).toBe(0);
  });
});
