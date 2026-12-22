import { expect, it } from 'vitest';
import {
  montarTela,
  partes,
  type Estado,
  type Estados,
  type Parte,
} from './inventario-do-preenchimento.testing';

const obrigatorios: Estado[] = ['DISPONIVEL', 'FORA_COM_SUBSTITUTA', 'FORA_SEM_SUBSTITUTA'];
const momentos: Estado[] = [...obrigatorios, 'SEM_REGRA'];
const siglas: Record<Estado, string> = {
  DISPONIVEL: 'D',
  FORA_COM_SUBSTITUTA: 'C',
  FORA_SEM_SUBSTITUTA: 'S',
  SEM_REGRA: 'N',
};
const documentos = obrigatorios.flatMap((ocupacao) =>
  obrigatorios.flatMap((quadro) => momentos.map((momento) => ({ ocupacao, quadro, momento }))),
);
const casos = documentos.flatMap((estados) =>
  partes.map((parte) => ({
    estados,
    parte,
    nome: `O${siglas[estados.ocupacao]} Q${siglas[estados.quadro]} M${siglas[estados.momento]} ${parte}`,
  })),
);

function esperado(parte: Parte, estado: Estado, extra = false) {
  const momentoComOpcao =
    parte === 'momento' && estado !== 'SEM_REGRA' && estado !== 'FORA_SEM_SUBSTITUTA';
  const radio = extra || momentoComOpcao || estado === 'FORA_COM_SUBSTITUTA';
  const texto = estado.startsWith('FORA_')
    ? 'Regra atual do processo, que não está mais entre as opções: X, versão 1.'
    : radio
      ? ''
      : `ANTIGA_${parte} — versão 1`;
  return { radio, texto, semOpcoes: parte !== 'momento' && estado === 'FORA_SEM_SUBSTITUTA' };
}

function conferir(tela: HTMLElement, parte: Parte, estado: Estado, extra = false) {
  const grupo = tela.querySelector(`[data-grupo-foco="${parte}"]`);
  if (parte === 'momento' && estado === 'SEM_REGRA' && !extra) {
    expect(grupo).toBeNull();
    return;
  }
  const texto = grupo?.textContent?.replace(/\s+/g, ' ') ?? '';
  const exp = esperado(parte, estado, extra);
  expect({
    radio: !!grupo?.querySelector('input[type="radio"]'),
    texto: !exp.texto || texto.includes(exp.texto),
    semOpcoes: texto.includes('Nenhuma regra do catálogo serve a este conjunto de modalidades.'),
  }).toEqual({ radio: exp.radio, texto: true, semOpcoes: exp.semOpcoes });
}

it.each(casos)('$nome', ({ estados, parte }) => {
  conferir(montarTela(estados), parte, estados[parte]);
});

it('mostra a regra de momento gravada sem controle quando o catálogo está vazio', () => {
  const tela = montarTela({
    ocupacao: 'DISPONIVEL',
    quadro: 'DISPONIVEL',
    momento: 'FORA_SEM_SUBSTITUTA',
  });
  const grupo = tela.querySelector('[data-grupo-foco="momento"]');
  expect(grupo?.querySelector('input[type="radio"]')).toBeNull();
  expect(grupo?.textContent).toContain('O catálogo não tem regra do momento do remanejamento.');
  expect(grupo?.textContent).toContain(
    'Regra atual do processo, que não está mais entre as opções: X, versão 1.',
  );
});

it.each(partes)('%s oferece escolha com duas regras disponíveis', (parte) => {
  const estados: Estados = { ocupacao: 'DISPONIVEL', quadro: 'DISPONIVEL', momento: 'DISPONIVEL' };
  conferir(montarTela(estados, parte), parte, estados[parte], true);
});
