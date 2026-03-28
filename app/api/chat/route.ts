import { NextResponse } from "next/server";
import OpenAI from "openai";
import { CosmosClient } from "@azure/cosmos";

type OilForm = {
  patente?: string;
  marca?: string;
  modelo?: string;
  anio?: string;
  motor?: string;
  kilometraje?: string;
  combustible?: string;
  nombre?: string;
  telefono?: string;
};

type ChatRequestBody = {
  step?: string;
  message?: string;
  formData?: OilForm;
};

function fallbackRecommendation(data: OilForm) {
  const marca = (data.marca || "").toLowerCase();
  const kilometraje = Number(data.kilometraje || 0);
  const combustible = (data.combustible || "").toLowerCase();

  let aceite = "5W-30 sintético";
  let filtro = "Filtro de aceite equivalente OEM";
  let precioAceite = "$28.000 a $42.000 CLP";
  let precioFiltro = "$6.000 a $18.000 CLP";
  let motivo = "Recomendación base para motores livianos modernos.";

  if (kilometraje > 120000) {
    aceite = "10W-40 semisintético";
    precioAceite = "$26.000 a $39.000 CLP";
    motivo = "Se considera un kilometraje alto para una recomendación inicial más conservadora.";
  }

  if (combustible.includes("diésel") || combustible.includes("diesel")) {
    aceite = "5W-40 diésel sintético";
    filtro = "Filtro de aceite para diésel compatible";
    precioAceite = "$34.000 a $52.000 CLP";
    precioFiltro = "$8.000 a $22.000 CLP";
    motivo = "Los motores diésel suelen requerir especificaciones de lubricación distintas.";
  }

  if (marca.includes("toyota")) {
    aceite = "0W-20 sintético";
    filtro = "Filtro de aceite Toyota equivalente OEM";
    precioAceite = "$30.000 a $46.000 CLP";
    precioFiltro = "$8.000 a $20.000 CLP";
    motivo = "Muchos Toyota usan 0W-20 como referencia de fábrica.";
  }

  return { aceite, filtro, precioAceite, precioFiltro, motivo };
}

async function saveInteraction(data: {
  service: string;
  formData?: OilForm;
  recommendation: string;
}) {
  const endpoint = process.env.COSMOS_ENDPOINT;
  const key = process.env.COSMOS_KEY;
  const databaseId = process.env.COSMOS_DATABASE;
  const containerId = process.env.COSMOS_CONTAINER;

  if (!endpoint || !key || !databaseId || !containerId) return;

  const client = new CosmosClient({ endpoint, key });
  const container = client.database(databaseId).container(containerId);

  const sessionId = crypto.randomUUID();

  await container.items.create({
    id: crypto.randomUUID(),
    sessionId,
    createdAt: new Date().toISOString(),
    ...data,
  });
}

async function askAzure(data: OilForm) {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_KEY;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION;

  if (!endpoint || !apiKey || !deployment || !apiVersion) return null;

  const cleanEndpoint = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;

  const client = new OpenAI({
    apiKey,
    baseURL: `${cleanEndpoint}openai/deployments/${deployment}`,
    defaultQuery: { "api-version": apiVersion },
    defaultHeaders: { "api-key": apiKey },
  });

  const prompt = `
Eres un asesor técnico automotriz en Chile.
Con los datos entregados, responde en español y en formato breve.
Debes incluir:
1. Aceite recomendado
2. Valor estimado del aceite en CLP
3. Filtro sugerido
4. Valor estimado del filtro en CLP
5. Total estimado en CLP
6. Respaldo breve
7. Dónde comprar aceite en Chile
8. Dónde comprar filtro en Chile
9. Aviso de validación final por patente o VIN

Datos:
- Patente: ${data.patente || ""}
- Marca: ${data.marca || ""}
- Modelo: ${data.modelo || ""}
- Año: ${data.anio || ""}
- Motor: ${data.motor || ""}
- Kilometraje: ${data.kilometraje || ""}
- Combustible: ${data.combustible || ""}
`.trim();

  const response = await client.chat.completions.create({
    model: deployment,
    messages: [
      { role: "system", content: "Responde con precisión y no inventes catálogos exactos no confirmados. Da valores estimados en pesos chilenos." },
      { role: "user", content: prompt },
    ],
    temperature: 0.4,
    max_tokens: 550,
  });

  return response.choices[0]?.message?.content ?? null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    const { step, message, formData } = body;

    if (step === "start") {
      return NextResponse.json({
        reply: "¿Qué servicio desea realizar?",
        next: "await_service",
      });
    }

    if (step === "await_service") {
      const text = String(message || "").toLowerCase();

      if (text.includes("aceite")) {
        return NextResponse.json({
          reply: "Perfecto. Complete los datos para recomendar aceite y filtro.",
          next: "show_oil_form",
          form: { type: "oil_change" },
        });
      }

      if (text.includes("mantención") || text.includes("mantencion")) {
        return NextResponse.json({
          reply: "Indique marca, modelo y año para orientar la mantención.",
          next: "done",
        });
      }

      if (text.includes("freno")) {
        return NextResponse.json({
          reply: "Indique síntomas o tipo de revisión de frenos que desea realizar.",
          next: "done",
        });
      }

      if (text.includes("diagn")) {
        return NextResponse.json({
          reply: "Describa la falla o testigo encendido para orientar el diagnóstico.",
          next: "done",
        });
      }

      return NextResponse.json({
        reply: "Seleccione un servicio o escriba cambio de aceite.",
        next: "await_service",
      });
    }

    if (step === "submit_oil_form") {
      const fallback = fallbackRecommendation(formData || {});
      let aiReply: string | null = null;

      try {
        aiReply = await askAzure(formData || {});
      } catch {
        aiReply = null;
      }

      const finalReply =
        aiReply ||
        [
          `Aceite recomendado: ${fallback.aceite}`,
          `Valor estimado del aceite: ${fallback.precioAceite}`,
          `Filtro sugerido: ${fallback.filtro}`,
          `Valor estimado del filtro: ${fallback.precioFiltro}`,
          `Total estimado: valor referencial según marca y stock disponible.`,
          `Respaldo: ${fallback.motivo}`,
          "Dónde comprar aceite en Chile: distribuidores oficiales, tiendas automotrices y lubricentros confiables.",
          "Dónde comprar filtro en Chile: repuesteras, concesionario o tiendas con búsqueda por patente.",
          "Validación final: confirme compatibilidad con patente o VIN antes de comprar.",
        ].join("\n\n");

      await saveInteraction({
        service: "cambio de aceite",
        formData,
        recommendation: finalReply,
      });

      return NextResponse.json({
        reply: finalReply,
        next: "done",
      });
    }

    return NextResponse.json({
      reply: "No entendí la solicitud.",
      next: "start",
    });
  } catch {
    return NextResponse.json(
      { reply: "Ocurrió un error procesando la solicitud.", next: "start" },
      { status: 500 }
    );
  }
}
