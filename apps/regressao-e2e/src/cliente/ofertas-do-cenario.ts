import type { OfertaDoProcesso } from './cliente-selecao-api';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';

const CURSOS: Readonly<Record<string, string>> = {
  FISICA: 'Física',
  MATEMATICA: 'Matemática',
  MED: 'Medicina',
};
const GRAUS: Readonly<Record<string, string>> = { LIC: 'Licenciatura', BACH: 'Bacharelado' };
const UNIDADES: Readonly<Record<string, string>> = {
  ICE: 'Instituto de Ciências Exatas',
  IESB: 'Instituto de Estudos em Saúde e Biológicas',
};

function normalizar(valor: string): string {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase();
}

export function resolverOferta(codigo: string, ofertas: readonly OfertaDoProcesso[]): string {
  const dados = dadosDaOferta(codigo);
  const encontradas = ofertas.filter((oferta) => corresponde(oferta, dados));
  if (encontradas.length !== 1)
    throw new ErroMensagemSegura(
      `Oferta ${codigo} ${encontradas.length ? 'ambígua' : 'não encontrada'} no processo.`,
    );
  return encontradas[0].ofertaCursoOrigemId;
}

function dadosDaOferta(codigo: string) {
  const partes = codigo.split('_');
  const unidade = UNIDADES[partes.pop() ?? ''];
  const grau = GRAUS[partes.pop() ?? ''];
  const curso = CURSOS[partes.join('_')];
  if (!curso || !grau || !unidade)
    throw new ErroMensagemSegura(`Código de oferta desconhecido: ${codigo}.`);
  return { curso, grau, unidade };
}

function corresponde(
  oferta: OfertaDoProcesso,
  dados: { curso: string; grau: string; unidade: string },
): boolean {
  return (
    normalizar(oferta.cursoNome) === normalizar(dados.curso) &&
    normalizar(oferta.cursoGrau) === normalizar(dados.grau) &&
    normalizar(oferta.unidadeOfertanteNome) === normalizar(dados.unidade)
  );
}
