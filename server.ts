import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const quoteExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    vendorName: { type: Type.STRING, description: 'Nombre o razón social del proveedor que emite la cotización.' },
    vendorContact: { type: Type.STRING, description: 'Persona de contacto o ejecutivo de ventas si aparece.' },
    vendorEmail: { type: Type.STRING, description: 'Correo electrónico del proveedor si aparece.' },
    vendorPhone: { type: Type.STRING, description: 'Teléfono del proveedor si aparece.' },
    vendorTaxId: { type: Type.STRING, description: 'RFC, NIF, NIT, CIF o ID fiscal del proveedor si aparece.' },
    vendorAddress: { type: Type.STRING, description: 'Dirección del proveedor si aparece.' },
    reference: { type: Type.STRING, description: 'Número o folio de cotización, ej. COT-1042.' },
    currency: {
      type: Type.STRING,
      description: 'Código ISO de la moneda: CRC (colones costarricenses / ₡), USD (dólares / $), MXN, EUR, COP, ARS, CLP o PEN. Si no se indica, CRC.',
    },
    paymentTerms: { type: Type.STRING, description: 'Términos o condiciones de pago si aparecen.' },
    deliveryDate: { type: Type.STRING, description: 'Fecha estimada de entrega en formato YYYY-MM-DD si aparece.' },
    shippingCost: { type: Type.NUMBER, description: 'Costo de envío o flete si aparece como concepto separado. 0 si no hay.' },
    globalDiscountPercent: { type: Type.NUMBER, description: 'Descuento global porcentual si aplica. 0 si no hay.' },
    notes: { type: Type.STRING, description: 'Vigencia, garantía o notas importantes de la cotización.' },
    items: {
      type: Type.ARRAY,
      description: 'Lista de partidas, productos o servicios cotizados.',
      items: {
        type: Type.OBJECT,
        properties: {
          sku: { type: Type.STRING, description: 'Código, clave o SKU del artículo si aparece.' },
          description: { type: Type.STRING, description: 'Descripción clara del artículo o servicio.' },
          quantity: { type: Type.NUMBER, description: 'Cantidad solicitada. Usar 1 si no se especifica.' },
          unit: {
            type: Type.STRING,
            description: 'Unidad corta: pza, caja, paq, hrs, serv, kg, lt, mts, lote o lic.',
          },
          unitPrice: { type: Type.NUMBER, description: 'Precio unitario antes de impuestos.' },
          discountPercent: { type: Type.NUMBER, description: 'Porcentaje de descuento de la partida. 0 si no hay.' },
          taxPercent: { type: Type.NUMBER, description: 'Porcentaje de impuesto (IVA) aplicable a la partida. Si no se indica, usar 16 cuando el documento mencione IVA o 0 si indica exento/sin impuesto.' },
        },
        required: ['description', 'quantity', 'unit', 'unitPrice', 'discountPercent', 'taxPercent'],
      },
    },
  },
  required: ['items'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.use('/api/extract-quote', (req: Request, res: Response, next) => {
    const origin = req.headers.origin || '';
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.post('/api/extract-quote', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'No hay clave de API configurada en el servidor (GEMINI_API_KEY).',
        });
        return;
      }

      const { fileBase64, mimeType } = req.body as {
        fileBase64?: string;
        mimeType?: string;
      };

      if (!fileBase64 || typeof fileBase64 !== 'string') {
        res.status(400).json({ error: 'No se recibió el contenido del archivo.' });
        return;
      }

      const normalizedMime = (mimeType || '').toLowerCase().trim();
      const effectiveMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;

      if (!ALLOWED_MIME_TYPES.has(effectiveMime)) {
        res.status(400).json({
          error: 'Formato no soportado. Sube un archivo PDF o una imagen (PNG, JPG, WEBP).',
        });
        return;
      }

      // Strip data URL prefix if included
      const base64Data = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      if (!base64Data || base64Data.length > 18_000_000) {
        res.status(400).json({ error: 'El archivo es demasiado grande (máximo ~12 MB).' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: effectiveMime,
                data: base64Data,
              },
            },
            {
              text: [
                'Analiza esta cotización, presupuesto o factura proforma adjunta y extrae todos los datos para generar una Orden de Compra.',
                'Reglas:',
                '- Extrae TODAS las partidas/líneas de productos o servicios con la mayor precisión posible.',
                '- Los precios unitarios deben ser numéricos y antes de impuestos (si solo aparece importe total de línea, divídelo entre la cantidad).',
                '- No incluyas subtotales, IVA ni totales finales como si fueran partidas.',
                '- Si un campo opcional no aparece en el documento, devuélvelo como cadena vacía "" o 0.',
                '- Para unit usa abreviaturas cortas como: pza, caja, paq, hrs, serv, kg, lt, mts, lote, lic.',
                '- Si el documento muestra IVA (ej. 16%, 21%, 19%, 10%, etc.), aplícalo en taxPercent de cada partida.',
              ].join('\n'),
            },
          ],
        },
        config: {
          systemInstruction:
            'Eres un especialista en extracción precisa de datos de cotizaciones comerciales en español e inglés para generar órdenes de compra. Devuelve exclusivamente JSON válido que cumpla el esquema solicitado.',
          responseMimeType: 'application/json',
          responseSchema: quoteExtractionSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'El modelo no devolvió datos legibles del documento.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ data: parsed });
    } catch (error) {
      console.error('Error extracting quote:', error);
      const message =
        error instanceof Error ? error.message : 'Error inesperado al analizar la cotización.';
      res.status(500).json({ error: message });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Integra server running on http://localhost:${PORT}`);
  });
}

void startServer();
