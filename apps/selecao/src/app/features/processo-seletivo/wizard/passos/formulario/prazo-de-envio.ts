import type { FormularioDto } from '@uniplus/shared-data/selecao';
import type { FormularioDoProcessoNoRascunho } from '../../processo-seletivo.models';

/** Prazo próprio do formulário, preservado ao gravar seu cabeçalho. */
export function prazoDeEnvio(formulario: FormularioDoProcessoNoRascunho) {
  return { inicioDoEnvio: formulario.inicioDoEnvio, fimDoEnvio: formulario.fimDoEnvio };
}

/** Prazo próprio recebido na leitura do formulário. */
export function prazoDoServidor(formulario: FormularioDto) {
  return {
    inicioDoEnvio: formulario.inicioDoEnvio ?? null,
    fimDoEnvio: formulario.fimDoEnvio ?? null,
  };
}
