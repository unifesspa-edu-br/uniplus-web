import { ErroMensagemSegura as ErroSeguro } from '../relatorio/erro-mensagem-segura';
import '@angular/compiler';
import {
  derivadosDoSistema,
  interpretarFormulario,
  type ValorJson,
} from '@uniplus/shared-inscricao/formulario';
import base from '../../dados/respostas-base.json';
import type { CenarioRegressao } from '../config/tipos';
import type { FormularioApresentadoDto } from './cliente-selecao-api';

function lerToken(token: string): Record<string, unknown> {
  try {
    return JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
  } catch {
    throw new ErroSeguro('Não foi possível ler o token da pessoa candidata.');
  }
}

function identidadeDoToken(token: string): Record<string, ValorJson> {
  const dados = lerToken(token);
  if (['name', 'cpf', 'email'].some((chave) => typeof dados[chave] !== 'string' || !dados[chave]))
    throw new ErroSeguro('O token da pessoa candidata não contém nome, CPF e e-mail válidos.');
  return {
    NOME: dados['name'] as string,
    CPF: dados['cpf'] as string,
    EMAIL: dados['email'] as string,
  };
}

function obterFormulario(formularios: readonly FormularioApresentadoDto[]) {
  const formulario = formularios.find((item) => item.codigo === 'INSCRICAO')?.formulario;
  if (!formulario?.coleta || !formulario.regras)
    throw new ErroSeguro('Formulário de inscrição ou suas regras não foram apresentados.');
  return formulario;
}

function validarDadosDoCenario(cenario: CenarioRegressao, codigos: Set<string>): void {
  for (const codigo of [...Object.keys(cenario.respostas), 'DATA_NASCIMENTO']) {
    if (!codigos.has(codigo))
      throw new ErroSeguro(`Cenário ${cenario.id} cita dado ausente no formulário: ${codigo}.`);
    if (['NOME', 'CPF', 'EMAIL'].includes(codigo))
      throw new ErroSeguro(`Cenário ${cenario.id} não pode substituir o dado da conta: ${codigo}.`);
  }
}

function simulacaoDasRespostas(
  respostas: Record<string, ValorJson>,
  referencia: string | undefined,
  adicionais: Record<string, ValorJson>,
) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(new Date());
  const pressupostos = Object.fromEntries(
    derivadosDoSistema(respostas, referencia, hoje).map((dado) => [dado.dadoCodigo, dado.valor]),
  );
  return {
    respostas,
    pressupostos: { ...pressupostos, ...adicionais },
    envio: { instante: new Date().toISOString(), fuso: 'America/Belem' },
  };
}

function referenciaDaIdade(formulario: NonNullable<FormularioApresentadoDto['formulario']>) {
  return formulario.pressupostos?.datasDeReferenciaDosDados?.find(
    (item) => item.dado === 'FAIXA_ETARIA',
  )?.data;
}

export function avaliarRegrasDoFormulario(
  formulario: NonNullable<FormularioApresentadoDto['formulario']>,
  respostas: Record<string, ValorJson>,
  adicionais: Record<string, ValorJson> = {},
) {
  const resultado = interpretarFormulario(
    formulario.regras,
    simulacaoDasRespostas(respostas, referenciaDaIdade(formulario), adicionais),
    new Set(['NOME', 'CPF', 'EMAIL']),
  );
  if (!resultado.valida)
    throw new ErroSeguro('Não foi possível interpretar as regras do formulário de inscrição.');
  return resultado.avaliacao;
}

function camposVisiveis(
  formulario: NonNullable<FormularioApresentadoDto['formulario']>,
  respostas: Record<string, ValorJson>,
): Set<string> {
  return new Set(
    avaliarRegrasDoFormulario(formulario, respostas)
      .campos.filter((campo) => campo.regras.visivel === 'VERDADEIRO')
      .map((campo) => campo.dadoCodigo),
  );
}

function respostasCompletas(cenario: CenarioRegressao, token: string): Record<string, ValorJson> {
  return {
    ...base,
    ...cenario.respostas,
    DATA_NASCIMENTO: cenario.dataNascimento,
    ...identidadeDoToken(token),
  } as Record<string, ValorJson>;
}

export function montarRespostas(
  cenario: CenarioRegressao,
  formularios: readonly FormularioApresentadoDto[],
  token: string,
): Record<string, ValorJson> {
  const formulario = obterFormulario(formularios);
  const codigos = new Set(formulario.coleta.itens.map((item) => item.dadoCodigo));
  validarDadosDoCenario(cenario, codigos);
  const respostas = respostasCompletas(cenario, token);
  const visiveis = camposVisiveis(formulario, respostas);
  return Object.fromEntries(
    Object.entries(respostas).filter(([codigo]) => codigos.has(codigo) && visiveis.has(codigo)),
  );
}
