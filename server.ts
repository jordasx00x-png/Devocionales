import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGroqApiKey(): string | null {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GROQ_API_KEY') {
    return null;
  }
  return apiKey;
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const COMPREHENSION_QUIZ_SCHEMA = {
  type: Type.ARRAY,
  description:
    'Exactamente 5 preguntas de opción múltiple con 4 opciones cada una. DISTRIBUCIÓN ESTRICTA: exactamente 4 preguntas (preguntas 1, 2, 3 y 4) deben evaluar directamente lo que dicen los versículos bíblicos leídos del capítulo; y exactamente 1 pregunta (la quinta) debe evaluar lo que se explicó en la reflexión devocional.',
  items: {
    type: Type.OBJECT,
    properties: {
      question: {
        type: Type.STRING,
        description: 'Pregunta clara y directa (máx 25 palabras). Preguntas 1 a 4: sobre lo que dicen los versículos bíblicos. Pregunta 5: sobre la reflexión devocional.',
      },
      options: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Exactamente 4 opciones de respuesta plausibles y diferenciadas (4 a 14 palabras cada una).',
      },
      correctIndex: {
        type: Type.INTEGER,
        description: 'Índice de la respuesta correcta entre 0 y 3 (varía la posición entre preguntas).',
      },
      explanation: {
        type: Type.STRING,
        description: 'Breve explicación de 1 oración que aclare la respuesta con base en el versículo bíblico o la reflexión.',
      },
    },
    required: ['question', 'options', 'correctIndex', 'explanation'],
  },
};

const PLAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Título editorial distintivo y memorable en español (máx 90 caracteres).' },
    subtitle: { type: Type.STRING, description: 'Subtítulo que resuma la tesis espiritual o teológica de la semana (máx 150 caracteres).' },
    weeklySummary: { type: Type.STRING, description: 'Introducción panorámica de 3 oraciones que trace el arco progresivo de los 6 días (máx 600 caracteres).' },
    days: {
      type: Type.ARRAY,
      description: 'Exactamente 6 días con progresión temática y bíblica clara.',
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          dayLabel: { type: Type.STRING, description: 'Por ejemplo: Día 1' },
          title: { type: Type.STRING, description: 'Título evocador y específico para el día.' },
          passageRef: { type: Type.STRING, description: 'Capítulo bíblico completo de lectura por cada día (ej. Salmo 23, Juan 3, Romanos 8).' },
          keyVerseRef: { type: Type.STRING, description: 'Cita exacta del versículo clave dentro del pasaje.' },
          keyVerseText: { type: Type.STRING, description: 'Texto fiel del versículo clave en español según la versión solicitada.' },
          passageContext: {
            type: Type.STRING,
            description: 'Contexto histórico, literario o lingüístico (hebreo/griego) concreto del pasaje en 3 oraciones claras (55-90 palabras).',
          },
          crossReferences: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 a 3 pasajes bíblicos complementarios con una breve frase explicando su conexión, ej. "Isaías 26:3 — La firmeza de mente sostenida por la confianza en Dios".',
          },
          reflection: {
            type: Type.STRING,
            description: 'Exposición devocional y bíblica EXTENSA, rica y profunda de 4 a 5 párrafos sustanciosos (320-480 palabras en total) separados por un doble salto de línea real entre párrafos. Análisis exegético verso a verso, abordando tensiones humanas, conectando con el evangelio de Cristo y aterrizando en la vida cotidiana de forma práctica y transformadora.',
          },
          questions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactamente las 3 preguntas fijas para meditar en este orden estricto: ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"].',
          },
          comprehensionQuiz: COMPREHENSION_QUIZ_SCHEMA,
          prayer: { type: Type.STRING, description: 'Oración pastoral específica y sincera de 2 a 3 oraciones arraigada en el pasaje del día.' },
          actionStep: { type: Type.STRING, description: 'Práctica concreta, realista y observable para vivir hoy el texto (2 oraciones).' },
        },
        required: [
          'dayNumber',
          'dayLabel',
          'title',
          'passageRef',
          'keyVerseRef',
          'keyVerseText',
          'passageContext',
          'crossReferences',
          'reflection',
          'questions',
          'comprehensionQuiz',
          'prayer',
          'actionStep',
        ],
      },
    },
  },
  required: ['title', 'subtitle', 'weeklySummary', 'days'],
};

const OUTLINE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Título editorial distintivo y memorable en español (máx 90 caracteres).' },
    subtitle: { type: Type.STRING, description: 'Subtítulo que resuma la tesis espiritual o teológica de la semana (máx 150 caracteres).' },
    weeklySummary: { type: Type.STRING, description: 'Introducción panorámica de 3 oraciones que trace el arco progresivo de los 6 días (máx 600 caracteres).' },
    days: {
      type: Type.ARRAY,
      description: 'Exactamente 6 días con progresión temática y bíblica distinta (sin repetir pasajes).',
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          dayLabel: { type: Type.STRING, description: 'Por ejemplo: Día 1' },
          title: { type: Type.STRING, description: 'Título evocador y específico para el día.' },
          passageRef: { type: Type.STRING, description: 'Pasaje bíblico completo de lectura, ej. Filipenses 4:4-9.' },
          keyVerseRef: { type: Type.STRING, description: 'Cita exacta del versículo clave dentro del pasaje.' },
          keyVerseText: { type: Type.STRING, description: 'Texto fiel del versículo clave en español según la versión solicitada.' },
        },
        required: ['dayNumber', 'dayLabel', 'title', 'passageRef', 'keyVerseRef', 'keyVerseText'],
      },
    },
  },
  required: ['title', 'subtitle', 'weeklySummary', 'days'],
};

const DAYS_BATCH_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          passageContext: {
            type: Type.STRING,
            description: 'Contexto histórico, literario o lingüístico (hebreo/griego) concreto del pasaje en 3 oraciones claras (65-105 palabras).',
          },
          crossReferences: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 a 3 pasajes bíblicos complementarios con una breve frase explicando su conexión.',
          },
          reflection: {
            type: Type.STRING,
            description: 'Exposición devocional y bíblica EXTENSA, rica y profunda de 4 a 5 párrafos sustanciosos (320-480 palabras en total) separados por un doble salto de línea real entre párrafos. Análisis exegético verso a verso, abordando tensiones humanas, conectando con el evangelio de Cristo y aterrizando en la vida cotidiana de forma práctica y transformadora.',
          },
          questions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactamente las 3 preguntas fijas para meditar en este orden estricto: ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"].',
          },
          comprehensionQuiz: COMPREHENSION_QUIZ_SCHEMA,
          prayer: { type: Type.STRING, description: 'Oración pastoral específica y sincera de 2 a 3 oraciones arraigada en el pasaje del día.' },
          actionStep: { type: Type.STRING, description: 'Práctica concreta, realista y observable para vivir hoy el texto (2 oraciones).' },
        },
        required: [
          'dayNumber',
          'passageContext',
          'crossReferences',
          'reflection',
          'questions',
          'comprehensionQuiz',
          'prayer',
          'actionStep',
        ],
      },
    },
  },
  required: ['days'],
};

const REFINE_DAY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    passageRef: { type: Type.STRING },
    keyVerseRef: { type: Type.STRING },
    keyVerseText: { type: Type.STRING },
    passageContext: { type: Type.STRING },
    crossReferences: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    reflection: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    comprehensionQuiz: COMPREHENSION_QUIZ_SCHEMA,
    prayer: { type: Type.STRING },
    actionStep: { type: Type.STRING },
  },
  required: [
    'title',
    'passageRef',
    'keyVerseRef',
    'keyVerseText',
    'passageContext',
    'crossReferences',
    'reflection',
    'questions',
    'comprehensionQuiz',
    'prayer',
    'actionStep',
  ],
};

const REPAIR_QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          comprehensionQuiz: COMPREHENSION_QUIZ_SCHEMA,
        },
        required: ['dayNumber', 'comprehensionQuiz'],
      },
    },
  },
  required: ['days'],
};

const SYSTEM_INSTRUCTION = `Eres un teólogo bíblico, exegeta y escritor pastoral de alto nivel literario en español.
Tu misión es redactar planes devocionales y estudios bíblicos que destaquen por su profundidad real, fidelidad al texto y honestidad humana.

REGLAS DE CALIDAD EDITORIAL Y TEOLÓGICA:
1. Cero lugares comunes ni frases vacías: evita clichés como "solo ten fe", "Dios tiene un plan maravilloso", "todo pasa por algo" o generalidades motivacionales sin anclaje bíblico.
2. Arraigo textual real: cada reflexión debe trabajar el pasaje asignado (sus contrastes, estructura, verbos clave, audiencia original y contexto histórico), nunca limitarse a parafrasear un solo versículo.
3. Contexto histórico y lingüístico concreto: en passageContext aporta datos reales (lugar, crisis de la comunidad, género literario o término griego/hebreo relevante como hesed, shalom, hupomone, merimnao, etc.) escritos con claridad accesible.
4. Desarrollo profundo en 3-4 párrafos (reflection):
   - Párrafo 1: Nombra la tensión humana real o el malentendido común frente al tema.
   - Párrafo 2: Desentraña el movimiento del pasaje bíblico en su contexto.
   - Párrafo 3: Conecta la enseñanza con la obra y el carácter de Cristo / el evangelio de gracia (no mero moralismo de esfuerzo propio).
   - Párrafo 4: Traduce la verdad bíblica a situaciones concretas del trabajo, las relaciones, el cansancio o las decisiones cotidianas.
5. Progresión semanal coherente: los 6 días deben formar un arco narrativo claro sin repetir ideas ni pasajes idénticos entre días.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasGroq = Boolean(getGroqApiKey());
    const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      ok: true,
      aiConfigured: hasGroq || hasGemini,
      provider: hasGroq ? 'groq' : hasGemini ? 'gemini' : 'none',
    });
  });

  function buildPlanPrompt(body: Record<string, unknown>) {
    const { theme, focus, estimatedMinutes, bibleVersion, extraNotes } = body;
    if (typeof theme !== 'string' || theme.trim().length < 2) {
      return { error: 'Por favor indica un tema, libro bíblico o necesidad para tu plan.' } as const;
    }

    const safeTheme = theme.trim().slice(0, 120);
    const safeFocus = focus === 'estudio' || focus === 'grupo' ? focus : 'devocional';
    const safeMinutes = Math.min(60, Math.max(5, Number(estimatedMinutes) || 10));
    const safeVersion =
      typeof bibleVersion === 'string' && bibleVersion.trim()
        ? bibleVersion.trim().slice(0, 40)
        : 'Reina-Valera 1960';
    const safeNotes = typeof extraNotes === 'string' ? extraNotes.trim().slice(0, 300) : '';

    const focusInstruction =
      safeFocus === 'estudio'
        ? 'Enfoque de estudio bíblico inductivo y exegético: profundiza en el argumento del pasaje, palabras clave en su idioma original, estructura literaria y paralelos teológicos.'
        : safeFocus === 'grupo'
          ? 'Enfoque para grupo pequeño o familia: combina rigor bíblico con ilustraciones cercanas y preguntas diseñadas para provocar conversación honesta y apoyo mutuo.'
          : 'Enfoque devocional contemplativo de alta densidad espiritual: tono literario, honesto con las luchas del corazón, contemplativo y cristocéntrico.';

    const prompt = [
      `Diseña y redacta un plan semanal completo y profundamente desarrollado de exactamente 6 días en español.`,
      `Tema o libro bíblico: "${safeTheme}".`,
      `Estilo: ${focusInstruction}`,
      `Tiempo diario de lectura y meditación: ${safeMinutes} minutos.`,
      `Versión bíblica solicitada: ${safeVersion}.`,
      safeNotes ? `Matiz o contexto del lector: ${safeNotes}` : '',
      `Requisitos obligatorios por cada día:
- passageRef: cada día debe asignar un capítulo bíblico completo como lectura (ej. Salmo 23, Juan 3, Romanos 8, Génesis 1).
- passageContext: 55-90 palabras con contexto histórico, literario o términos hebreos/griegos reales.
- crossReferences: 2-3 pasajes bíblicos relacionados con breve explicación de su vínculo.
- reflection: reflexión EXTENSA, sustanciosa y profunda de 4 a 5 párrafos amplios (320-480 palabras en total) separados por un doble salto de línea real, con análisis verso a verso y sin clichés.
- questions: exactamente las 3 preguntas fijas para meditar en este orden estricto: ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"].
- comprehensionQuiz: exactamente 5 preguntas de opción múltiple (4 opciones cada una, correctIndex variado entre 0 y 3, con breve explanation). DISTRIBUCIÓN ESTRICTA OBLIGATORIA: exactamente 4 preguntas deben ser directamente sobre lo que hablan los versículos de la Biblia del capítulo leído (hechos, mandatos, promesas y palabras del texto bíblico) y exactamente 1 pregunta (la 5ta) debe ser sobre lo que se explicó en la reflexión devocional.
- prayer: oración específica de 2-3 oraciones.
- actionStep: práctica concreta y realizable hoy.`,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      safeTheme,
      safeFocus,
      safeMinutes,
      safeVersion,
      prompt,
    } as const;
  }

  function mapAiError(err: unknown): string {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('NO_AI_KEY_CONFIGURED')) {
      return 'No hay ninguna clave de IA configurada en el servidor (GROQ_API_KEY o GEMINI_API_KEY).';
    }
    if (message.includes('GROQ_AUTH_ERROR') || message.includes('401') || message.includes('invalid_api_key')) {
      return 'La clave de Groq API configurada en el servidor no es válida o fue revocada.';
    }
    if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
      return 'La clave de IA configurada en el servidor no tiene permisos válidos.';
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED') || message.includes('rate_limit_exceeded')) {
      return 'Se alcanzó temporalmente el límite de solicitudes de IA. Espera unos segundos e inténtalo de nuevo.';
    }
    if (message.includes('503') || message.includes('UNAVAILABLE') || message.includes('high demand')) {
      return 'El servicio de IA está recibiendo mucha demanda en este momento. Espera unos segundos e inténtalo de nuevo.';
    }
    if (message.includes('404') || message.includes('NOT_FOUND')) {
      return 'El modelo de IA configurado no está disponible temporalmente.';
    }
    return 'No pudimos generar el devocional con IA en este momento. Intenta de nuevo en unos segundos.';
  }

  function cleanJsonResponse(text: string | undefined): string {
    return (text ?? '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  function parseJsonResponse<T>(text: string | undefined): T {
    const clean = cleanJsonResponse(text);
    if (!clean) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    try {
      return JSON.parse(clean) as T;
    } catch {
      const start = clean.indexOf('{');
      const end = clean.lastIndexOf('}');
      if (start !== -1 && end > start) {
        return JSON.parse(clean.slice(start, end + 1)) as T;
      }
      throw new Error('INVALID_JSON_RESPONSE');
    }
  }

  let hydrogenDailyExhaustedUntil = 0;

  const PLAN_JSON_HINT = `
Devuelve ÚNICAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) con exactamente esta estructura:
{
  "title": "string",
  "subtitle": "string",
  "weeklySummary": "string",
  "days": [
    {
      "dayNumber": 1,
      "dayLabel": "Día 1",
      "title": "string",
      "passageRef": "string",
      "keyVerseRef": "string",
      "keyVerseText": "string",
      "passageContext": "string",
      "crossReferences": ["string", "string"],
      "reflection": "Párrafo 1\\n\\nPárrafo 2\\n\\nPárrafo 3",
      "questions": ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"],
      "comprehensionQuiz": [
        {
          "question": "string",
          "options": ["opción A", "opción B", "opción C", "opción D"],
          "correctIndex": 0,
          "explanation": "string"
        }
      ],
      "prayer": "string",
      "actionStep": "string"
    }
  ]
}`;

  const OUTLINE_JSON_HINT = `
Devuelve ÚNICAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) con exactamente 6 días y esta estructura:
{
  "title": "string",
  "subtitle": "string",
  "weeklySummary": "string",
  "days": [
    {
      "dayNumber": 1,
      "dayLabel": "Día 1",
      "title": "string",
      "passageRef": "string",
      "keyVerseRef": "string",
      "keyVerseText": "string"
    }
  ]
}`;

  const BATCH_JSON_HINT = `
Devuelve ÚNICAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) desarrollando cada día solicitado con esta estructura exacta (comprehensionQuiz debe tener exactamente 5 objetos con 4 opciones cada uno):
{
  "days": [
    {
      "dayNumber": 1,
      "passageContext": "string",
      "crossReferences": ["string", "string"],
      "reflection": "Párrafo 1\\n\\nPárrafo 2\\n\\nPárrafo 3",
      "questions": ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"],
      "comprehensionQuiz": [
        {
          "question": "string",
          "options": ["opción A", "opción B", "opción C", "opción D"],
          "correctIndex": 0,
          "explanation": "string"
        }
      ],
      "prayer": "string",
      "actionStep": "string"
    }
  ]
}`;

  const DAY_JSON_HINT = `
Devuelve ÚNICAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) con los campos de un solo día (comprehensionQuiz debe tener exactamente 5 preguntas con 4 opciones cada una):
{
  "title": "string",
  "passageRef": "string",
  "keyVerseRef": "string",
  "keyVerseText": "string",
  "passageContext": "string",
  "crossReferences": ["string", "string"],
  "reflection": "Párrafo 1\\n\\nPárrafo 2\\n\\nPárrafo 3",
  "questions": ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"],
  "comprehensionQuiz": [
    {
      "question": "string",
      "options": ["opción A", "opción B", "opción C", "opción D"],
      "correctIndex": 0,
      "explanation": "string"
    }
  ],
  "prayer": "string",
  "actionStep": "string"
}`;

  const REPAIR_QUIZ_JSON_HINT = `
Devuelve ÚNICAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) con exactamente 5 preguntas de opción múltiple (4 opciones cada una) por cada día solicitado:
{
  "days": [
    {
      "dayNumber": 1,
      "comprehensionQuiz": [
        {
          "question": "string",
          "options": ["opción A", "opción B", "opción C", "opción D"],
          "correctIndex": 0,
          "explanation": "string"
        }
      ]
    }
  ]
}`;

  async function runGeminiJsonWithRetry<T>(
    ai: GoogleGenAI,
    contents: string,
    schema: object,
    jsonHint: string = PLAN_JSON_HINT
  ): Promise<T> {
    const now = Date.now();
    const attempts: Array<{ model: string; useThinking: boolean; useSchema: boolean; delayMs: number }> =
      now < hydrogenDailyExhaustedUntil
        ? [
            { model: 'gemini-3.5-flash-lite', useThinking: false, useSchema: false, delayMs: 0 },
            { model: 'gemini-3.5-flash-lite', useThinking: false, useSchema: false, delayMs: 2500 },
            { model: 'gemini-3.5-flash-lite', useThinking: false, useSchema: true, delayMs: 5000 },
          ]
        : [
            { model: 'gemini-4-hydrogen', useThinking: true, useSchema: true, delayMs: 0 },
            { model: 'gemini-3.5-flash-lite', useThinking: false, useSchema: false, delayMs: 1000 },
            { model: 'gemini-3.5-flash-lite', useThinking: false, useSchema: false, delayMs: 3000 },
          ];

    let lastErr: unknown = null;
    for (const step of attempts) {
      if (step.delayMs > 0) {
        await new Promise((r) => setTimeout(r, step.delayMs));
      }
      try {
        const config: Record<string, unknown> = {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
        };
        if (step.useSchema) {
          config.responseSchema = schema;
        }
        if (step.useThinking) {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }
        const promptText = step.useSchema ? contents : `${contents}\n${jsonHint}`;
        const response = await ai.models.generateContent({
          model: step.model,
          contents: promptText,
          config,
        });
        const clean = cleanJsonResponse(response.text);
        if (!clean) throw new Error('EMPTY_MODEL_RESPONSE');
        return JSON.parse(clean) as T;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`Gemini attempt failed (${step.model}, schema=${step.useSchema}):`, msg.slice(0, 220));
        if (
          step.model === 'gemini-4-hydrogen' &&
          (msg.includes('GenerateRequestsPerDay') || msg.includes('generate_content_free_tier_requests'))
        ) {
          hydrogenDailyExhaustedUntil = Date.now() + 10 * 60 * 1000;
        }
        const isFatalAuth =
          msg.includes('403') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('API_KEY_INVALID');
        if (isFatalAuth) throw err;
      }
    }
    throw lastErr;
  }

  async function runGroqJsonWithRetry<T>(
    apiKey: string,
    contents: string,
    jsonHint: string
  ): Promise<T> {
    const attempts: Array<{
      model: string;
      reasoningEffort?: 'low' | 'medium';
      maxTokens: number;
      useJsonFormat: boolean;
      delayMs: number;
    }> = [
      { model: 'openai/gpt-oss-120b', reasoningEffort: 'low', maxTokens: 12000, useJsonFormat: true, delayMs: 0 },
      { model: 'openai/gpt-oss-120b', reasoningEffort: 'low', maxTokens: 12000, useJsonFormat: false, delayMs: 400 },
      { model: 'openai/gpt-oss-20b', reasoningEffort: 'low', maxTokens: 12000, useJsonFormat: true, delayMs: 600 },
      { model: 'qwen/qwen3.8-27b', maxTokens: 12000, useJsonFormat: false, delayMs: 1000 },
    ];

    let lastErr: unknown = null;
    for (const step of attempts) {
      if (step.delayMs > 0) {
        await new Promise((r) => setTimeout(r, step.delayMs));
      }
      try {
        const body: Record<string, unknown> = {
          model: step.model,
          messages: [
            { role: 'system', content: SYSTEM_INSTRUCTION },
            { role: 'user', content: `${contents}\n${jsonHint}` },
          ],
          temperature: 0.7,
          max_completion_tokens: step.maxTokens,
        };
        if (step.useJsonFormat) {
          body.response_format = { type: 'json_object' };
        }
        if (step.reasoningEffort) {
          body.reasoning_effort = step.reasoningEffort;
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(body),
        });

        const rawText = await response.text();
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            throw new Error(`GROQ_AUTH_ERROR (${response.status}): ${rawText.slice(0, 200)}`);
          }
          throw new Error(`GROQ_HTTP_${response.status}: ${rawText.slice(0, 240)}`);
        }

        const payload = JSON.parse(rawText) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = payload.choices?.[0]?.message?.content;
        return parseJsonResponse<T>(content);
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`Groq attempt failed (${step.model}, json=${step.useJsonFormat}):`, msg.slice(0, 220));
        if (msg.includes('GROQ_AUTH_ERROR')) {
          throw err;
        }
      }
    }
    throw lastErr;
  }

  async function runAiJsonWithRetry<T>(
    contents: string,
    schema: object,
    jsonHint: string = PLAN_JSON_HINT
  ): Promise<T> {
    const groqKey = getGroqApiKey();
    const geminiAi = createGeminiClient();

    if (!groqKey && !geminiAi) {
      throw new Error('NO_AI_KEY_CONFIGURED');
    }

    if (groqKey) {
      try {
        return await runGroqJsonWithRetry<T>(groqKey, contents, jsonHint);
      } catch (groqErr) {
        const msg = groqErr instanceof Error ? groqErr.message : String(groqErr);
        if (!geminiAi || msg.includes('GROQ_AUTH_ERROR')) {
          throw groqErr;
        }
        console.warn('Falling back from Groq to Gemini:', msg.slice(0, 180));
      }
    }

    if (!geminiAi) {
      throw new Error('NO_AI_KEY_CONFIGURED');
    }
    return runGeminiJsonWithRetry<T>(geminiAi, contents, schema, jsonHint);
  }

  async function sendJsonWithKeepalive(
    res: express.Response,
    work: () => Promise<Record<string, unknown>>,
    errorMapper: (err: unknown) => string
  ) {
    res.status(200);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const keepalive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(' ');
      }
    }, 2000);

    try {
      const payload = await work();
      clearInterval(keepalive);
      if (!res.writableEnded) {
        res.end(JSON.stringify(payload));
      }
    } catch (err) {
      clearInterval(keepalive);
      const message = err instanceof Error ? err.message : String(err);
      console.error('AI route error:', message);
      if (!res.writableEnded) {
        res.end(JSON.stringify({ error: errorMapper(err) }));
      }
    }
  }

  function buildOutlinePrompt(built: {
    safeTheme: string;
    safeFocus: 'devocional' | 'estudio' | 'grupo';
    safeVersion: string;
    safeNotes?: string;
  }) {
    const focusDesc =
      built.safeFocus === 'estudio'
        ? 'estudio bíblico inductivo y exegético'
        : built.safeFocus === 'grupo'
          ? 'lectura para grupo pequeño o familia'
          : 'devocional contemplativo profundo';

    return [
      `Diseña la estructura editorial completa de un plan semanal de exactamente 6 días en español.`,
      `Tema o libro bíblico: "${built.safeTheme}".`,
      `Enfoque: ${focusDesc}.`,
      `Versión bíblica: ${built.safeVersion}.`,
      built.safeNotes ? `Matiz o contexto del grupo/lector: ${built.safeNotes}` : '',
      `Elige 6 pasajes distintos con una progresión teológica y narrativa clara (del diagnóstico o contexto inicial hasta la esperanza y práctica final). Para cada día entrega dayNumber (1..6), dayLabel ("Día 1".."Día 6"), un título evocador (no genérico), passageRef, keyVerseRef y el texto fiel de keyVerseText.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function buildDaysBatchPrompt(params: {
    planTitle: string;
    theme: string;
    focus: 'devocional' | 'estudio' | 'grupo';
    estimatedMinutes: number;
    bibleVersion: string;
    weeklySummary: string;
    extraNotes?: string;
    dayOutlines: Array<Record<string, unknown>>;
  }) {
    const focusInstruction =
      params.focus === 'estudio'
        ? 'Enfoque de estudio bíblico inductivo y exegético: profundiza en el argumento del pasaje, palabras clave en su idioma original, estructura literaria y paralelos teológicos.'
        : params.focus === 'grupo'
          ? 'Enfoque para grupo pequeño o familia: combina rigor bíblico con ilustraciones cercanas y preguntas diseñadas para provocar conversación honesta y apoyo mutuo.'
          : 'Enfoque devocional contemplativo de alta densidad espiritual: tono literario, honesto con las luchas del corazón, contemplativo y cristocéntrico.';

    const outlinesText = params.dayOutlines
      .map((d) =>
        `Día ${d.dayNumber}: "${String(d.title || '')}" | Pasaje: ${String(d.passageRef || '')} | Versículo clave: ${String(d.keyVerseRef || '')} — "${String(d.keyVerseText || '')}"`
      )
      .join('\n');

    return [
      `Plan semanal: "${params.planTitle.slice(0, 120)}" (Tema: "${params.theme.slice(0, 120)}", Versión: ${params.bibleVersion.slice(0, 40)}, Tiempo diario: ${params.estimatedMinutes} min).`,
      `Resumen de la semana: ${params.weeklySummary.slice(0, 600)}`,
      `Estilo editorial: ${focusInstruction}`,
      params.extraNotes ? `Matiz del lector: ${params.extraNotes.slice(0, 260)}` : '',
      `Desarrolla en profundidad EXACTAMENTE los siguientes ${params.dayOutlines.length} días (respetando su dayNumber exacto):`,
      outlinesText,
      `Para cada día incluye obligatoriamente:
- dayNumber: el número exacto del día indicado arriba.
- passageContext: 60-95 palabras con contexto histórico, literario o términos hebreos/griegos reales.
- crossReferences: 2-3 pasajes bíblicos relacionados con breve explicación de su vínculo.
- reflection: reflexión EXTENSA, sustanciosa y profunda de 4 a 5 párrafos amplios (320-480 palabras en total) separados por doble salto de línea real, con riguroso análisis bíblico y sin clichés.
- questions: exactamente las 3 preguntas fijas para meditar en este orden estricto: ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"].
- comprehensionQuiz: exactamente 5 preguntas de opción múltiple (4 opciones cada una, correctIndex variado de 0 a 3, con explanation breve). DISTRIBUCIÓN ESTRICTA: exactamente 4 preguntas deben evaluar directamente lo que dicen los versículos bíblicos leídos (hechos, mandatos, promesas, citas o palabras textuales del pasaje), y exactamente 1 pregunta (la 5ta) debe evaluar lo que se enseñó en la reflexión devocional.
- prayer: oración pastoral de 2-3 oraciones arraigada en el texto.
- actionStep: práctica concreta y realizable hoy (2 oraciones).`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  app.post('/api/plans/generate-outline', async (req, res) => {
    if (!getGroqApiKey() && !createGeminiClient()) {
      return res.status(503).json({
        error: 'No hay ninguna clave de IA configurada en el servidor (GROQ_API_KEY o GEMINI_API_KEY).',
      });
    }

    const built = buildPlanPrompt((req.body ?? {}) as Record<string, unknown>);
    if ('error' in built) {
      return res.status(400).json({ error: built.error });
    }

    const extraNotes =
      typeof (req.body as Record<string, unknown>)?.extraNotes === 'string'
        ? String((req.body as Record<string, unknown>).extraNotes).trim()
        : '';

    const outlinePrompt = buildOutlinePrompt({
      safeTheme: built.safeTheme,
      safeFocus: built.safeFocus,
      safeVersion: built.safeVersion,
      safeNotes: extraNotes,
    });

    await sendJsonWithKeepalive(
      res,
      async () => {
        const parsed = await runAiJsonWithRetry<{
          title?: string;
          subtitle?: string;
          weeklySummary?: string;
          days?: Array<Record<string, unknown>>;
        }>(outlinePrompt, OUTLINE_RESPONSE_SCHEMA, OUTLINE_JSON_HINT);

        if (!parsed || !Array.isArray(parsed.days) || parsed.days.length === 0) {
          return { error: 'No se pudo estructurar el recorrido semanal. Inténtalo de nuevo.' };
        }

        return {
          outline: {
            title: parsed.title,
            subtitle: parsed.subtitle,
            theme: built.safeTheme,
            focus: built.safeFocus,
            estimatedMinutes: built.safeMinutes,
            bibleVersion: built.safeVersion,
            weeklySummary: parsed.weeklySummary,
            days: parsed.days.slice(0, 6),
          },
        };
      },
      mapAiError
    );
  });

  function normalizeServerQuizItems(raw: unknown): Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }> {
    const rawList: unknown[] = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? Object.keys(raw as Record<string, unknown>)
            .sort((a, b) => Number(a) - Number(b))
            .map((k) => (raw as Record<string, unknown>)[k])
        : [];
    const normalized: Array<{
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }> = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const question = typeof rec.question === 'string' ? rec.question.trim().slice(0, 220) : '';
      const rawOptions = Array.isArray(rec.options)
        ? rec.options
            .filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0)
            .map((opt) => opt.trim().slice(0, 160))
            .slice(0, 4)
        : [];
      if (!question || rawOptions.length < 2) continue;
      const rawCorrect = Number(rec.correctIndex);
      const correctIndex =
        Number.isInteger(rawCorrect) && rawCorrect >= 0 && rawCorrect < rawOptions.length
          ? rawCorrect
          : 0;
      const explanation =
        typeof rec.explanation === 'string' ? rec.explanation.trim().slice(0, 280) : '';
      normalized.push({ question, options: rawOptions, correctIndex, explanation });
      if (normalized.length >= 5) break;
    }
    return normalized;
  }

  async function ensureDaysHaveCompleteQuizzes(
    days: Array<Record<string, unknown>>,
    meta: { planTitle: string; theme: string; bibleVersion: string }
  ): Promise<Array<Record<string, unknown>>> {
    type DayWithQuiz = Record<string, unknown> & {
      dayNumber: number;
      comprehensionQuiz: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    };

    const working: DayWithQuiz[] = days.map((d, idx) => ({
      ...d,
      dayNumber: Number(d.dayNumber) || idx + 1,
      comprehensionQuiz: normalizeServerQuizItems(d.comprehensionQuiz),
    }));

    const incomplete = working.filter((d) => d.comprehensionQuiz.length < 5);
    if (incomplete.length === 0) return working;

    const runRepairForSubset = async (subset: typeof working) => {
      const prompt = [
        `Plan devocional: "${meta.planTitle.slice(0, 120)}" (Tema: "${meta.theme.slice(0, 120)}", Versión: ${meta.bibleVersion.slice(0, 40)}).`,
        `Para cada uno de los siguientes días faltantes, genera EXACTAMENTE 5 preguntas de comprensión en español:`,
        `- Preguntas 1, 2, 3 y 4: directamente sobre lo que dicen los versículos de la Biblia de su lectura asignada (hechos, mandatos, promesas o palabras del texto bíblico).`,
        `- Pregunta 5: sobre una idea central explicada en su reflexión devocional.`,
        `- Cada pregunta debe tener 4 opciones claras, correctIndex variado (0..3) y 1 oración de explanation.`,
        '',
        ...subset.map((d) =>
          [
            `Día ${d.dayNumber}: "${String(d.title || '')}"`,
            `Pasaje bíblico: ${String(d.passageRef || '')}`,
            `Versículo clave: ${String(d.keyVerseRef || '')} — "${String(d.keyVerseText || '')}"`,
            `Reflexión: ${String(d.reflection || '').slice(0, 1400)}`,
          ].join('\n')
        ),
      ].join('\n\n');

      const parsed = await runAiJsonWithRetry<{ days?: Array<Record<string, unknown>> }>(
        prompt,
        REPAIR_QUIZ_SCHEMA,
        REPAIR_QUIZ_JSON_HINT
      );

      if (Array.isArray(parsed?.days)) {
        for (const item of parsed.days) {
          const dayNum = Number(item.dayNumber);
          const repairedQuiz = normalizeServerQuizItems(item.comprehensionQuiz);
          if (repairedQuiz.length === 0) continue;
          const targetIdx =
            Number.isFinite(dayNum) && dayNum > 0
              ? working.findIndex((w) => w.dayNumber === dayNum)
              : subset.length === 1
                ? working.findIndex((w) => w.dayNumber === subset[0].dayNumber)
                : -1;
          if (targetIdx >= 0 && repairedQuiz.length >= working[targetIdx].comprehensionQuiz.length) {
            working[targetIdx] = {
              ...working[targetIdx],
              comprehensionQuiz: repairedQuiz,
            };
          }
        }
      }
    };

    // Repair in small batches of 2 days so the AI never drops questions
    const chunks: Array<typeof working> = [];
    for (let i = 0; i < incomplete.length; i += 2) {
      chunks.push(incomplete.slice(i, i + 2));
    }
    await Promise.all(
      chunks.map((chunk) =>
        runRepairForSubset(chunk).catch((err) => {
          console.warn('Quiz repair batch failed:', err instanceof Error ? err.message : String(err));
        })
      )
    );

    // Final single-day retry for any day that still has < 5 questions
    const stillIncomplete = working.filter((d) => d.comprehensionQuiz.length < 5);
    if (stillIncomplete.length > 0) {
      await Promise.all(
        stillIncomplete.map((singleDay) =>
          runRepairForSubset([singleDay]).catch((err) => {
            console.warn(
              `Single-day quiz repair failed for day ${singleDay.dayNumber}:`,
              err instanceof Error ? err.message : String(err)
            );
          })
        )
      );
    }

    return working;
  }

  app.post('/api/plans/generate-days', async (req, res) => {
    if (!getGroqApiKey() && !createGeminiClient()) {
      return res.status(503).json({
        error: 'No hay ninguna clave de IA configurada en el servidor.',
      });
    }

    const { theme, focus, estimatedMinutes, bibleVersion, extraNotes, planTitle, weeklySummary, dayOutlines } =
      (req.body ?? {}) as Record<string, unknown>;

    if (!Array.isArray(dayOutlines) || dayOutlines.length === 0) {
      return res.status(400).json({ error: 'Faltan los días base para desarrollar el contenido.' });
    }

    const safeFocus = focus === 'estudio' || focus === 'grupo' ? focus : 'devocional';
    const selectedOutlines = dayOutlines.slice(0, 4) as Array<Record<string, unknown>>;
    const batchPrompt = buildDaysBatchPrompt({
      planTitle: String(planTitle || ''),
      theme: String(theme || ''),
      focus: safeFocus,
      estimatedMinutes: Number(estimatedMinutes) || 10,
      bibleVersion: String(bibleVersion || 'Reina-Valera 1960'),
      weeklySummary: String(weeklySummary || ''),
      extraNotes: typeof extraNotes === 'string' ? extraNotes : '',
      dayOutlines: selectedOutlines,
    });

    await sendJsonWithKeepalive(
      res,
      async () => {
        const parsed = await runAiJsonWithRetry<{ days?: Array<Record<string, unknown>> }>(
          batchPrompt,
          DAYS_BATCH_SCHEMA,
          BATCH_JSON_HINT
        );
        if (!parsed || !Array.isArray(parsed.days) || parsed.days.length === 0) {
          return { error: 'No se pudieron redactar los días del devocional.' };
        }
        const mergedWithOutline = parsed.days.map((d, idx) => {
          const outlineMatch =
            selectedOutlines.find((o) => Number(o.dayNumber) === Number(d.dayNumber)) ??
            selectedOutlines[idx] ??
            {};
          return { ...outlineMatch, ...d };
        });
        const repairedDays = await ensureDaysHaveCompleteQuizzes(mergedWithOutline, {
          planTitle: String(planTitle || theme || ''),
          theme: String(theme || ''),
          bibleVersion: String(bibleVersion || 'Reina-Valera 1960'),
        });
        return { days: repairedDays };
      },
      mapAiError
    );
  });

  app.post('/api/plans/generate-stream', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'La clave de Gemini API no está configurada en el servidor. Configura GEMINI_API_KEY en Secrets para generar planes con IA.',
      });
    }

    const built = buildPlanPrompt((req.body ?? {}) as Record<string, unknown>);
    if ('error' in built) {
      return res.status(400).json({ error: built.error });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        closed = true;
      }
    });

    const sendEvent = (event: string, payload: unknown) => {
      if (closed || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    sendEvent('progress', { chars: 0 });
    const heartbeat = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 1500);

    try {
      let parsed: Record<string, unknown> | null = null;
      let lastErr: unknown = null;

      for (let attempt = 1; attempt <= 2; attempt++) {
        if (closed) break;
        try {
          const stream = await ai.models.generateContentStream({
            model: 'gemini-4-hydrogen',
            contents: built.prompt,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: PLAN_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });

          let fullText = '';
          let lastNotified = 0;
          for await (const chunk of stream) {
            if (closed) break;
            const piece = chunk.text ?? '';
            if (piece) {
              fullText += piece;
              if (fullText.length - lastNotified >= 600) {
                lastNotified = fullText.length;
                sendEvent('progress', { chars: fullText.length });
              }
            }
          }

          if (closed) break;

          const cleanJson = fullText
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();

          if (!cleanJson) {
            throw new Error('EMPTY_STREAM_RESPONSE');
          }

          const candidate = JSON.parse(cleanJson);
          if (!candidate || !Array.isArray(candidate.days) || candidate.days.length === 0) {
            throw new Error('INVALID_PLAN_STRUCTURE');
          }

          parsed = candidate;
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isFatalAuth = msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID');
          if (isFatalAuth || attempt === 2 || closed) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 1200));
        }
      }

      if (closed) return;
      if (!parsed) {
        throw lastErr || new Error('PLAN_GENERATION_FAILED');
      }

      sendEvent('complete', {
        plan: {
          title: parsed.title,
          subtitle: parsed.subtitle,
          theme: built.safeTheme,
          focus: built.safeFocus,
          estimatedMinutes: built.safeMinutes,
          bibleVersion: built.safeVersion,
          weeklySummary: parsed.weeklySummary,
          days: (parsed.days as unknown[]).slice(0, 6),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('Error streaming devotional plan:', message);
      sendEvent('error', { error: mapAiError(err) });
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/plans/generate', async (req, res) => {
    if (!getGroqApiKey() && !createGeminiClient()) {
      return res.status(503).json({
        error: 'No hay ninguna clave de IA configurada en el servidor (GROQ_API_KEY o GEMINI_API_KEY).',
      });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const built = buildPlanPrompt(body);
    if ('error' in built) {
      return res.status(400).json({ error: built.error });
    }

    const extraNotes = typeof body.extraNotes === 'string' ? body.extraNotes.trim() : '';

    await sendJsonWithKeepalive(
      res,
      async () => {
        const outlinePrompt = buildOutlinePrompt({
          safeTheme: built.safeTheme,
          safeFocus: built.safeFocus,
          safeVersion: built.safeVersion,
          safeNotes: extraNotes,
        });

        const outline = await runAiJsonWithRetry<{
          title?: string;
          subtitle?: string;
          weeklySummary?: string;
          days?: Array<Record<string, unknown>>;
        }>(outlinePrompt, OUTLINE_RESPONSE_SCHEMA, OUTLINE_JSON_HINT);

        if (!outline || !Array.isArray(outline.days) || outline.days.length === 0) {
          return { error: 'No se pudo estructurar el devocional de 6 días. Inténtalo de nuevo.' };
        }

        const outlineDays = outline.days.slice(0, 6).map((d, idx) => ({
          ...d,
          dayNumber: Number(d.dayNumber) || idx + 1,
          dayLabel: typeof d.dayLabel === 'string' && d.dayLabel.trim() ? d.dayLabel : `Día ${idx + 1}`,
        }));

        const dayChunks: Array<typeof outlineDays> = [];
        for (let i = 0; i < outlineDays.length; i += 2) {
          dayChunks.push(outlineDays.slice(i, i + 2));
        }

        const batchPromises = dayChunks.map((chunk) =>
          runAiJsonWithRetry<{ days?: Array<Record<string, unknown>> }>(
            buildDaysBatchPrompt({
              planTitle: String(outline.title || built.safeTheme),
              theme: built.safeTheme,
              focus: built.safeFocus,
              estimatedMinutes: built.safeMinutes,
              bibleVersion: built.safeVersion,
              weeklySummary: String(outline.weeklySummary || ''),
              extraNotes,
              dayOutlines: chunk,
            }),
            DAYS_BATCH_SCHEMA,
            BATCH_JSON_HINT
          )
        );

        const batchResults = await Promise.all(batchPromises);
        const detailedByDayNumber = new Map<number, Record<string, unknown>>();
        const detailedList: Array<Record<string, unknown>> = [];

        for (const batch of batchResults) {
          if (Array.isArray(batch?.days)) {
            for (const dayItem of batch.days) {
              detailedList.push(dayItem);
              const num = Number(dayItem.dayNumber);
              if (Number.isFinite(num) && num > 0) {
                detailedByDayNumber.set(num, dayItem);
              }
            }
          }
        }

        const mergedDays = outlineDays.map((baseDay, idx) => {
          const detail = detailedByDayNumber.get(baseDay.dayNumber) ?? detailedList[idx] ?? {};
          return {
            ...detail,
            ...baseDay,
            dayNumber: baseDay.dayNumber,
            dayLabel: baseDay.dayLabel,
          };
        });

        const completeDays = await ensureDaysHaveCompleteQuizzes(mergedDays, {
          planTitle: String(outline.title || built.safeTheme),
          theme: built.safeTheme,
          bibleVersion: built.safeVersion,
        });

        return {
          plan: {
            title: outline.title,
            subtitle: outline.subtitle,
            theme: built.safeTheme,
            focus: built.safeFocus,
            estimatedMinutes: built.safeMinutes,
            bibleVersion: built.safeVersion,
            weeklySummary: outline.weeklySummary,
            days: completeDays,
          },
        };
      },
      mapAiError
    );
  });

  app.post('/api/plans/refine-day', async (req, res) => {
    if (!getGroqApiKey() && !createGeminiClient()) {
      return res.status(503).json({
        error: 'No hay ninguna clave de IA configurada en el servidor.',
      });
    }

    const { planTitle, theme, bibleVersion, day, instruction } = req.body ?? {};
    if (!day || typeof instruction !== 'string' || instruction.trim().length < 2) {
      return res.status(400).json({ error: 'Describe brevemente cómo deseas adaptar este día.' });
    }

    await sendJsonWithKeepalive(
      res,
      async () => {
        const parsed = await runAiJsonWithRetry<Record<string, unknown>>(
          `Plan: "${String(planTitle || '').slice(0, 120)}" (Tema: ${String(theme || '').slice(0, 120)}, Versión: ${String(bibleVersion || 'Reina-Valera 1960').slice(0, 40)}).\nDía actual ${day.dayNumber}: ${day.title} (${day.passageRef}).\nInstrucción de personalización del administrador: "${instruction.trim().slice(0, 260)}".\nReescribe y profundiza este día por completo (incluyendo passageContext, crossReferences, reflexión EXTENSA de 4 a 5 párrafos profundos [320-480 palabras], las 3 preguntas para meditar ["¿Qué te enseñó?", "¿Qué te redarguyó?", "¿Qué te corrigió?"], comprehensionQuiz con exactamente 5 preguntas de opción múltiple [4 preguntas sobre lo que dicen los versículos bíblicos y 1 pregunta sobre la reflexión devocional], oración pastoral y práctica concreta).`,
          REFINE_DAY_SCHEMA,
          DAY_JSON_HINT
        );
        const [repairedDay] = await ensureDaysHaveCompleteQuizzes(
          [
            {
              ...day,
              ...parsed,
              dayNumber: Number(day.dayNumber) || 1,
            },
          ],
          {
            planTitle: String(planTitle || theme || ''),
            theme: String(theme || ''),
            bibleVersion: String(bibleVersion || 'Reina-Valera 1960'),
          }
        );
        return { day: repairedDay };
      },
      mapAiError
    );
  });

  app.post('/api/plans/repair-quizzes', async (req, res) => {
    if (!getGroqApiKey() && !createGeminiClient()) {
      return res.status(503).json({
        error: 'No hay ninguna clave de IA configurada en el servidor.',
      });
    }

    const { planTitle, theme, bibleVersion, days } = (req.body ?? {}) as Record<string, unknown>;
    if (!Array.isArray(days) || days.length === 0) {
      return res.status(400).json({ error: 'Faltan los días del devocional para completar las preguntas.' });
    }

    await sendJsonWithKeepalive(
      res,
      async () => {
        const repairedDays = await ensureDaysHaveCompleteQuizzes(
          days.slice(0, 6) as Array<Record<string, unknown>>,
          {
            planTitle: String(planTitle || theme || 'Plan devocional'),
            theme: String(theme || 'Fe y vida cristiana'),
            bibleVersion: String(bibleVersion || 'Reina-Valera 1960'),
          }
        );
        return { days: repairedDays };
      },
      mapAiError
    );
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Senda server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
