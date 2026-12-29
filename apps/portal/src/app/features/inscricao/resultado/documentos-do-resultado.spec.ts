import { describe, expect, it } from 'vitest';
import type {
  PublicacaoDoCertame,
  PublicacoesDoCertame,
} from '../../publicacoes/publicacoes.model';
import { resultado } from './resultado-da-inscricao.testing';
import { documentosDoResultado } from './documentos-do-resultado';

const documento = { nome: 'resultado.pdf', formato: 'PDF', tamanho: '1 KB', url: '/resultado.pdf' };
const documentoVigente = {
  nome: 'corrigido.pdf',
  formato: 'PDF',
  tamanho: '3 KB',
  url: '/corrigido.pdf',
};
const anexo = { nome: 'lista.pdf', formato: 'PDF', tamanho: '2 KB', url: '/lista.pdf' };
const original: PublicacaoDoCertame = {
  id: 'original',
  data: '2027-01-26',
  titulo: 'Resultado',
  tipo: 'Resultado',
  documentos: { principal: documento, anexos: [] },
};
const vigente: PublicacaoDoCertame = {
  ...original,
  id: 'vigente',
  documentos: { principal: documentoVigente, anexos: [anexo] },
};
const certame: PublicacoesDoCertame = { publicacoes: [original, vigente] };

describe('documentos do resultado', () => {
  it('associa resultados distintos pelo identificador do ato', () => {
    expect(
      documentosDoResultado(
        { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'original' } },
        certame,
      ),
    ).toEqual(original.documentos);
    expect(
      documentosDoResultado(
        { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'vigente' } },
        certame,
      ),
    ).toEqual(vigente.documentos);
  });
  it('usa somente os documentos do ato vigente após correção', () => {
    const corrigido = { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'vigente' } };
    expect(documentosDoResultado(corrigido, certame)).toEqual({
      principal: documentoVigente,
      anexos: [anexo],
    });
    expect(documentosDoResultado(corrigido, certame)?.principal?.url).not.toBe(documento.url);
  });
  it('não devolve documentos do ato original quando o vigente está ausente', () => {
    const corrigido = { ...resultado, publicacao: { ...resultado.publicacao, atoId: 'vigente' } };
    expect(documentosDoResultado(corrigido, { publicacoes: [original] })).toBeNull();
  });
});
