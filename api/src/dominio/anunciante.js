// Regras de negócio do anunciante.
import { validarTextoObrigatorio } from "./entrada.js";

export const REGRAS_ANUNCIANTE = {
  textos: ["nome", "telefone", "email"],
  somenteLeitura: ["totalCampanhas", "criadoEm", "atualizadoEm"]
};

export const CAMPOS_ANUNCIANTE = ["nome", "telefone", "email"];

export function anuncianteCompleto(valores) {
  return {
    nome: valores.nome,
    telefone: valores.telefone ?? "",
    email: valores.email ?? ""
  };
}

// Telefone e e-mail são opcionais, mas se informados precisam ser válidos.
export function validarAnunciante(anunciante) {
  const detalhes = [];
  validarTextoObrigatorio(anunciante, "nome", "O nome", detalhes);

  const telefone = anunciante.telefone ?? "";
  if (telefone !== "") {
    const digitos = telefone.replace(/\D/g, "");
    if (!/^[\d\s()+-]+$/.test(telefone) || digitos.length < 10 || digitos.length > 13) {
      detalhes.push({ campo: "telefone", mensagem: "Informe um telefone com DDD, por exemplo (62) 99999-9999." });
    }
  }

  const email = anunciante.email ?? "";
  if (email !== "" && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    detalhes.push({ campo: "email", mensagem: "Informe um e-mail válido, por exemplo contato@empresa.com." });
  }
  return detalhes;
}
