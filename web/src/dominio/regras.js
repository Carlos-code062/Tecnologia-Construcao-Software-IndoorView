// Regras usadas pela interface. São as mesmas da API (api/src/dominio): a interface valida antes de
// enviar para dar retorno imediato, e a API valida de novo porque não pode confiar no navegador.

export const NOMES_STATUS = { ativa: "Ativa", futura: "Futura", encerrada: "Encerrada" };

export function hojeLocal(agora = new Date()) {
  return [agora.getFullYear(), String(agora.getMonth() + 1).padStart(2, "0"),
    String(agora.getDate()).padStart(2, "0")].join("-");
}

export function calcularStatus(inicio, fim, hoje = hojeLocal()) {
  if (!inicio || !fim) return null;
  if (hoje < inicio) return "futura";
  if (hoje > fim) return "encerrada";
  return "ativa";
}

export function formatarData(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "")) return data ?? "";
  const [ano, mes, dia] = data.split("-");
  return dia + "/" + mes + "/" + ano;
}

export function normalizar(texto) {
  return String(texto ?? "").trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function texto(valores, campo, rotulo, erros) {
  const valor = (valores[campo] ?? "").trim();
  if (!valor) erros[campo] = rotulo + " é obrigatório.";
  else if (valor.length < 3 || valor.length > 80) erros[campo] = rotulo + " deve ter entre 3 e 80 caracteres.";
}

// Retorna { campo: mensagem } — objeto vazio quando está tudo certo.
export function validarCampanha(valores) {
  const erros = {};
  texto(valores, "nome", "O nome", erros);
  if (!valores.anuncianteId) erros.anuncianteId = "Selecione o anunciante.";
  if ((valores.descricao ?? "").trim().length > 500) erros.descricao = "A descrição deve ter no máximo 500 caracteres.";
  if (!valores.inicio) erros.inicio = "A data de início é obrigatória.";
  if (!valores.fim) erros.fim = "A data de término é obrigatória.";
  else if (valores.inicio && valores.fim < valores.inicio) erros.fim = "O término não pode ser anterior ao início.";
  if (!valores.estabelecimentoId) erros.estabelecimentoId = "Selecione o estabelecimento.";
  return erros;
}

export function validarAnunciante(valores) {
  const erros = {};
  texto(valores, "nome", "O nome", erros);
  const telefone = (valores.telefone ?? "").trim();
  if (telefone) {
    const digitos = telefone.replace(/\D/g, "");
    if (!/^[\d\s()+-]+$/.test(telefone) || digitos.length < 10 || digitos.length > 13) {
      erros.telefone = "Informe um telefone com DDD, por exemplo (62) 99999-9999.";
    }
  }
  const email = (valores.email ?? "").trim();
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    erros.email = "Informe um e-mail válido, por exemplo contato@empresa.com.";
  }
  return erros;
}
