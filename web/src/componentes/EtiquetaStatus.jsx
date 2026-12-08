import { NOMES_STATUS } from "../dominio/regras.js";

export function EtiquetaStatus({ status }) {
  if (!status) return null;
  return <span className={"etiqueta etiqueta--" + status}>{NOMES_STATUS[status]}</span>;
}
