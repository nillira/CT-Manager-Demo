/* =========================================================================
   MEDIDAS CORPORAIS E CÁLCULOS (lado direito e esquerdo)
   Referências: IMC (OMS), relação cintura/quadril (OMS) e cintura/altura (< 0,5).
   Indicadores de referência — não substituem avaliação de profissional de saúde.
   ========================================================================= */
const MEDIDAS_SIMPLES = [["torax", "Tórax"], ["cintura", "Cintura"], ["abdomen", "Abdômen"], ["quadril", "Quadril"], ["pescoco", "Pescoço"]];
const MEDIDAS_PARES = [["braco", "Braço relaxado"], ["bracoContraido", "Bíceps contraído"], ["antebraco", "Antebraço"], ["coxa", "Coxa"], ["panturrilha", "Panturrilha"]];

function valorMedida(av, chave) {
  if (!av) return null;
  if (chave === "cintura") return av.cintura ?? null;
  const v = (av.medidas || {})[chave];
  return v === undefined || v === "" ? null : Number(v);
}

function analiseCorporal(aluno, av) {
  const altura = alturaMetros((av && av.altura) || aluno.altura);
  const peso = av && av.peso ? Number(av.peso) : (aluno.peso ? Number(aluno.peso) : null);
  const imc = calcularImc(peso, altura);
  const alertas = [];
  const r = { altura, peso, imc, classeImc: classificarImc(imc), alertas, assimetrias: [] };
  if (altura) {
    r.pesoMin = Math.round(18.5 * altura * altura * 10) / 10;
    r.pesoMax = Math.round(24.9 * altura * altura * 10) / 10;
    if (peso && peso > r.pesoMax) r.acima = Math.round((peso - r.pesoMax) * 10) / 10;
    if (peso && peso < r.pesoMin) r.abaixo = Math.round((r.pesoMin - peso) * 10) / 10;
  }
  if (imc != null) {
    if (imc >= 30) alertas.push({ tipo: "atencao", texto: `IMC elevado (${String(imc).replace(".", ",")} — ${r.classeImc}). Os treinos são adaptados para baixo impacto.` });
    else if (imc >= 25) alertas.push({ tipo: "neutro", texto: `IMC acima do adequado (${String(imc).replace(".", ",")} — sobrepeso). Atenção a saltos e impacto.` });
    else if (imc < 18.5) alertas.push({ tipo: "atencao", texto: `IMC abaixo de 18,5 — acompanhe com profissional de saúde e nutricionista.` });
  }
  const cintura = valorMedida(av, "cintura"), quadril = valorMedida(av, "quadril");
  if (cintura && quadril) {
    r.rcq = Math.round((cintura / quadril) * 100) / 100;
    const limite = aluno.sexo === "Feminino" ? 0.85 : 0.9;
    r.rcqElevada = r.rcq > limite;
    if (r.rcqElevada) alertas.push({ tipo: "atencao", texto: `Relação cintura/quadril ${String(r.rcq).replace(".", ",")} — acima da referência (${String(limite).replace(".", ",")}).` });
  }
  if (cintura && altura) {
    r.rce = Math.round((cintura / (altura * 100)) * 100) / 100;
    r.rceElevada = r.rce > 0.5;
    if (r.rceElevada) alertas.push({ tipo: "atencao", texto: `Relação cintura/altura ${String(r.rce).replace(".", ",")} — acima de 0,50 (gordura abdominal elevada).` });
  }
  for (const [chave, nome] of MEDIDAS_PARES) {
    const d = valorMedida(av, chave + "D"), e = valorMedida(av, chave + "E");
    if (d && e) {
      const pct = Math.round((Math.abs(d - e) / Math.max(d, e)) * 1000) / 10;
      r.assimetrias.push({ nome, d, e, pct, maior: d > e ? "direito" : d < e ? "esquerdo" : "" });
      if (pct >= 5) alertas.push({ tipo: "neutro", texto: `${nome}: lado ${d > e ? "direito" : "esquerdo"} ${String(pct).replace(".", ",")}% maior — trabalhe o lado mais fraco.` });
    }
  }
  r.adaptacao = imc == null ? null : imc >= 30 ? "baixo-impacto" : imc >= 25 ? "impacto-moderado" : null;
  return r;
}
