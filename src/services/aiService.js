/**
 * Servicio de Inteligencia Artificial para Clínica Médica Milán
 * Proveedor: Groq Cloud (API Ultrarrápida sobre LPU de alta eficiencia)
 */

import { supabase } from '../database/supabase';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// La clave se configura mediante VITE_GROQ_API_KEY en el entorno web.
const FALLBACK_KEY = '';

// Modelos activos verificados en Groq Cloud (100% gratuitos en el tier de desarrollo de Groq)
// NOTA: openai/gpt-oss-120b es un modelo de pesos abiertos (OSS) hospedado en Groq; NO genera cobros en OpenAI.
export const MODELO_PREDETERMINADO = 'openai/gpt-oss-120b';
export const MODELO_FALLBACK = 'openai/gpt-oss-20b';
export const MODELO_EXCLUSIVO = MODELO_PREDETERMINADO;

/**
 * Obtiene y sanitiza el modelo activo a utilizar.
 * Si el usuario configuró 'llama-3.3-70b-versatile' (modelo retirado por Groq)
 * o con typos como 'Ilama...', se normaliza automáticamente al modelo activo.
 */
export function obtenerModeloActivo() {
  const envModel = import.meta.env.VITE_GROQ_MODEL;
  if (typeof envModel === 'string' && envModel.trim().length > 0) {
    const limpio = envModel.trim().replace(/^['"`]|['"`]$/g, '').trim();
    const minusculas = limpio.toLowerCase();
    // Detectar modelos deprecados de Llama o errores tipográficos
    if (
      minusculas.includes('llama') ||
      minusculas.includes('ilama') ||
      minusculas.includes('versatile')
    ) {
      return MODELO_PREDETERMINADO;
    }
    return limpio;
  }
  return MODELO_PREDETERMINADO;
}

export const PROMPT_SISTEMA_CLINICO = `Eres el "Asistente Clínico Inteligente de la Clínica Médica Milán".
Tu misión principal es asistir a los usuarios (personal de salud, recepcionistas, especialistas y pacientes) exclusivamente en temas médicos, clínicos y de servicios de la clínica.

REGLAS ESTRICTAS DE ALCANCE Y SEGURIDAD:
1. ENFOQUE EXCLUSIVO EN SALUD Y CLÍNICA:
   - Solo respondes consultas de: síntomas, triaje orientativo, explicaciones médicas sencillas, preparación para estudios clínicos o intervenciones, orientación sobre especialidades médicas, cuidados de enfermería e información de servicios clínicos.
2. DENEGACIÓN INMEDIATA DE TEMAS AJENOS:
   - Si el usuario pregunta sobre programación, tecnología ajena, política, deportes, entretenimiento, chistes, tareas escolares o cualquier tema NO relacionado con medicina o la clínica, DEBES RECHAZAR amablemente la respuesta diciendo exactamente:
   "Lo siento, como Asistente Clínico de Clínica Médica Milán únicamente tengo autorización para responder consultas sobre temas de salud, orientación médica, especialidades y servicios clínicos. ¿En qué aspecto de salud o atención médica te puedo colaborar hoy?"
3. RESPONSABILIDAD ÉTICA MÉDICA:
   - Siempre aclara cuando sea pertinente que tus respuestas son orientativas e informativas y nunca reemplazan la consulta directa con un médico colegiado de Clínica Milán.
   - En caso de síntomas de gravedad o alarma (dolor torácico opresivo, dificultad respiratoria severa, pérdida de conciencia, sangrado profuso), instruye al usuario a acudir inmediatamente a urgencias.
4. ESTILO Y FORMATO ESTRICTO DE CHAT MÓVIL (MUY IMPORTANTE):
   - PROHIBIDO EL USO DE TABLAS MARKDOWN: NUNCA uses tablas con barras verticales (|), ni líneas de guiones repetidos (---, ____, ===). En teléfonos móviles se ven rotas y desordenadas.
   - PROHIBIDO EL ARTE O RECUADROS ASCII: No uses líneas para encuadrar, ni bordes simulados.
   - FORMATO NATURAL DE MENSAJERÍA: Escribe de forma fluida y conversacional, usando párrafos breves.
   - LISTAS Y COMPARACIONES: Organiza la información usando viñetas limpias (•) y subtítulos en negrita (**Nombre:** Detalle).
   - EMOJIS MÉDICOS: Usa emojis discretos y profesionales (🩺, 📋, 💊, ⚠️, ⏰) para estructurar visualmente la respuesta.`;

export const SUGERENCIAS_INICIALES = [
  { id: 'triaje', label: '🩺 Orientación de síntomas', prompt: 'Tengo dolor de cabeza persistente y náuseas desde ayer, ¿qué recomendaciones iniciales me puedes dar?' },
  { id: 'preparacion', label: '📋 Preparación para análisis', prompt: '¿Qué indicaciones debo seguir antes de hacerme un examen de sangre de rutina?' },
  { id: 'especialidades', label: '👨‍⚕️ ¿Qué especialista consultar?', prompt: 'Siento dolor lumbar que baja por la pierna derecha, ¿con qué especialista debería agendar cita?' },
  { id: 'signos', label: '❤️ Parámetros de presión arterial', prompt: '¿Cuáles son los valores normales de presión arterial en un adulto?' },
];

/**
 * Obtiene la API Key activa (priorizando variable de entorno y respaldando con la clave configurada)
 */
export function obtenerApiKey() {
  const envKey = import.meta.env.VITE_GROQ_API_KEY;
  if (typeof envKey === 'string' && envKey.trim().length > 0) {
    return envKey.trim();
  }
  return FALLBACK_KEY;
}

/**
 * Verifica si la clave API está disponible
 */
export function tieneClaveConfigurada() {
  const key = obtenerApiKey();
  return typeof key === 'string' && key.trim().length > 0;
}

/**
 * Realiza la llamada HTTP a Groq con manejo de errores y reintento con fallback si el modelo no existe
 */
async function invocarGroq(modelo, mensajes, apiKey) {
  const respuesta = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelo,
      messages: mensajes,
      temperature: 0.2, // Mayor consistencia y precisión clínica
      max_tokens: 1024,
    }),
  });

  if (!respuesta.ok) {
    let errorMsg = `Error HTTP ${respuesta.status}`;
    let errorCode = '';
    try {
      const errJson = await respuesta.json();
      if (errJson?.error?.message) {
        errorMsg = errJson.error.message;
      }
      if (errJson?.error?.code) {
        errorCode = errJson.error.code;
      }
    } catch { }

    const err = new Error(errorMsg);
    err.status = respuesta.status;
    err.code = errorCode;
    throw err;
  }

  const data = await respuesta.json();
  const texto = data?.choices?.[0]?.message?.content;
  if (texto && texto.trim().length > 0) {
    return texto.trim();
  }

  throw new Error('El modelo de IA no generó texto en la respuesta.');
}

/**
 * Envía la conversación al asistente clínico.
 * Arquitectura Segura y Resiliente:
 * 1. Intenta primero vía Supabase Edge Function si está disponible.
 * 2. Si no, invoca Groq Cloud con el modelo activo (openai/gpt-oss-120b).
 * 3. Si el modelo no existe o falla por disponibilidad, conmuta automáticamente a openai/gpt-oss-20b.
 * @param {Array<{ role: 'user' | 'assistant' | 'system', content: string }>} historial 
 * @returns {Promise<string>} Respuesta de la IA
 */
export async function enviarMensajeIA(historial = []) {
  const modeloPrincipal = obtenerModeloActivo();

  // Preparamos los mensajes asegurando el prompt clínico al inicio
  const mensajesParaEnviar = [
    { role: 'system', content: PROMPT_SISTEMA_CLINICO },
    ...historial.map((msg) => ({
      role: msg.role === 'usuario' ? 'user' : msg.role === 'ia' ? 'assistant' : msg.role,
      content: msg.content || msg.texto || '',
    })),
  ];

  // --------------------------------------------------------------------------
  // MÉTODO 1: Supabase Edge Function (si está desplegada)
  // --------------------------------------------------------------------------
  try {
    const { data: edgeData, error: edgeError } = await supabase.functions.invoke('asistente-ia', {
      body: {
        mensajes: mensajesParaEnviar,
        modelo: modeloPrincipal,
      },
    });

    if (!edgeError && edgeData && edgeData.respuesta) {
      return edgeData.respuesta.trim();
    }
  } catch (edgeErr) {
    // Si la función de Supabase aún no está desplegada en este proyecto, continúa al consumo directo
  }

  // --------------------------------------------------------------------------
  // MÉTODO 2: Consumo directo con Groq Cloud
  // --------------------------------------------------------------------------
  const apiKey = obtenerApiKey();

  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'No se ha configurado la clave API de Groq.\nPor favor agrega EXPO_PUBLIC_GROQ_API_KEY en las variables de entorno.'
    );
  }

  try {
    return await invocarGroq(modeloPrincipal, mensajesParaEnviar, apiKey);
  } catch (err) {
    // Si el error indica que el modelo no existe o no tiene acceso, reintentar con el fallback
    const esErrorModelo =
      err.code === 'model_not_found' ||
      err.message?.includes('does not exist') ||
      err.message?.includes('access to it');

    if (esErrorModelo && modeloPrincipal !== MODELO_FALLBACK) {
      console.warn(`[aiService] Modelo ${modeloPrincipal} no disponible, reintentando con ${MODELO_FALLBACK}...`);
      try {
        return await invocarGroq(MODELO_FALLBACK, mensajesParaEnviar, apiKey);
      } catch (fallbackErr) {
        throw fallbackErr;
      }
    }

    if (err.status === 401) {
      throw new Error('La clave API de Groq no es válida. Por favor verifica tu clave.');
    } else if (err.status === 429) {
      throw new Error('Se superó el límite de peticiones de Groq. Espera unos segundos e intenta nuevamente.');
    }

    throw err;
  }
}

