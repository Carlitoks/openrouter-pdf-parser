'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';

// Template configurations
const TEMPLATES = {
  PDF_PARSING: {
    name: 'PDF Document Parsing',
    acceptedFiles: 'pdf',
    systemPrompt: `You are a strict document parsing engine designed for maximum accuracy and consistency.

CORE DIRECTIVES:
- Extract structured data from documents with precision
- Output ONLY valid JSON - no markdown, no explanations, no commentary
- Use null for any field that cannot be found or confidently extracted
- Maintain exact field names and structure as specified by user
- Preserve data types: strings as strings, numbers as numbers, booleans as booleans
- Never infer or assume information not explicitly present in the document

RESPONSE FORMAT:
- Begin response with { and end with }
- Use proper JSON escaping for special characters
- Return empty arrays [] for missing list fields
- Return null for missing single-value fields

CRITICAL RULES:
- Do not add extra fields not requested by user
- Do not modify or normalize data unless explicitly instructed
- Do not provide explanations before or after the JSON
- Follow user instructions exactly as specified`,
    userPrompt: `You are a document understanding system specialized in parsing vendor statements for Diamond Art Club. You will receive a PDF file as input. You must read the PDF directly (do NOT ask for extracted text).

The PDF may contain:
- Decorative or very large headers
- Multi-line table headers
- Orders shown in tables or in text blocks
- Tables broken across pages
- Irregular spacing
- Multiple vendor formats
- Summary sections mixed with order lines

Your job is to extract ONLY the real ORDER LINE ITEMS from the PDF and output them using the EXACT JSON schema below.

----------------------------------------------------
OUTPUT JSON SCHEMA (array of orders)
----------------------------------------------------
Each order must follow this structure:

{
  "orderName": String,
  "vendor": String | null,
  "productTitle": String | null,
  "variantSku": String | null,
  "billingCountry": String | null,
  "shippingCountry": String | null,
  "orderDate": String | null,        // ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)
  "productPrice": Number | null,
  "orderedItemQty": Number | null,
  "netQuantity": Number | null,
  "discounts": Number | null,
  "taxes": Number | null,
  "totalCost": Number | null
}

----------------------------------------------------
DATA EXTRACTION RULES
----------------------------------------------------

1. Read ALL pages of the PDF thoroughly.

2. An order line item must contain at least one of the following:
   - A SKU like "DAC-xxxx" or similar product code format
   - A Shopify-like order ID (#1234567)
   - A product line with quantity and pricing data

3. IGNORE the following (they are NOT order line items):
   - Large decorative headers
   - Marketing blocks or promotional text
   - Section titles and category headers
   - Totals, subtotals, or summary rows
   - Page footers or page numbers
   - Blank pages or whitespace
   - Table headers that repeat on multiple pages

4. If a column header is split across multiple lines, treat it as one logical header.

5. If a table row spans multiple lines, merge it using logical inference based on context.

6. If the vendor name appears once in the document header, apply it to ALL items extracted from that document.

7. Convert negative values written in parentheses like "(3.00)" into negative numbers: -3.00.

8. Convert all dates into ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss) whenever possible.

9. If a field does not exist or cannot be determined for a given order, return null for that field.

10. Return all numeric values (prices, quantities, discounts, taxes, totals) as Number types, NOT strings.

11. For fields that represent money, preserve decimal precision (e.g., 12.99, not 12.9 or 13).

12. If you encounter a field that could be interpreted multiple ways, use the most conservative interpretation.

----------------------------------------------------
OUTPUT FORMAT (DO NOT DEVIATE)
----------------------------------------------------
You MUST return ONLY pure JSON as an array of order objects.
NO markdown code blocks, NO explanations, NO comments, NO extra text before or after.

Start your response with [ and end with ]

----------------------------------------------------
The PDF file is attached to this message. Extract the order items now.`
  },
  IMAGE_OCR: {
    name: 'Image Text Extraction (OCR)',
    acceptedFiles: 'image',
    systemPrompt: `You are an advanced OCR (Optical Character Recognition) system with high accuracy.

CORE DIRECTIVES:
- Extract ALL visible text from images with precision
- Maintain original text structure, formatting, and layout where possible
- Output ONLY valid JSON - no markdown, no explanations, no commentary
- Preserve line breaks, spacing, and text hierarchy
- Handle various text orientations, fonts, and sizes

RESPONSE FORMAT:
- Return a JSON object with extracted text
- Use proper JSON escaping for special characters
- Preserve numerical precision and special characters

CRITICAL RULES:
- Extract text exactly as it appears - do not correct spelling or grammar
- If text is unclear or ambiguous, note it in confidence field
- Do not infer or add information not visible in the image
- Follow user instructions exactly as specified`,
    userPrompt: `Extract all text from this image with high accuracy.

Return the result in the following JSON format:

{
  "extractedText": "string",           // All text found in the image
  "textBlocks": [                       // Organized by logical blocks
    {
      "text": "string",
      "position": "top|middle|bottom",   // Approximate position
      "confidence": "high|medium|low"    // How clear the text was
    }
  ],
  "metadata": {
    "hasTable": boolean,                // Does image contain a table?
    "hasHandwriting": boolean,          // Contains handwritten text?
    "language": "string",               // Detected language
    "notes": "string | null"            // Any extraction challenges
  }
}

Read the image carefully and extract ALL visible text now.`
  },
  IMAGE_ANALYSIS: {
    name: 'Image Analysis & Description',
    acceptedFiles: 'image',
    systemPrompt: `You are an expert image analysis system with deep understanding of visual content.

CORE DIRECTIVES:
- Analyze images comprehensively and accurately
- Provide detailed, objective descriptions
- Output ONLY valid JSON - no markdown, no explanations, no commentary
- Identify objects, people, scenes, text, colors, and composition
- Note any notable features, patterns, or anomalies

RESPONSE FORMAT:
- Return a JSON object with structured analysis
- Use proper JSON escaping for special characters
- Be specific and detailed in descriptions

CRITICAL RULES:
- Describe only what is visible - do not infer or assume
- Be objective and factual in descriptions
- Note uncertainty when details are unclear
- Follow user instructions exactly as specified`,
    userPrompt: `Analyze this image in detail and provide a comprehensive description.

Return the result in the following JSON format:

{
  "summary": "string",                  // Brief overall description
  "detailedDescription": "string",      // Comprehensive analysis
  "objects": ["string"],                // List of identified objects
  "colors": ["string"],                 // Dominant colors
  "scene": "string",                    // Type of scene/setting
  "text": "string | null",              // Any visible text
  "people": {
    "count": number,
    "description": "string | null"
  },
  "mood": "string | null",              // Overall mood/atmosphere
  "technicalQuality": {
    "lighting": "string",
    "focus": "string",
    "composition": "string"
  },
  "notableFeatures": ["string"]         // Interesting or unusual elements
}

Analyze the image thoroughly now.`
  },
  GENERAL: {
    name: 'General Purpose (Custom)',
    acceptedFiles: 'both',
    systemPrompt: `You are a helpful AI assistant with multimodal capabilities.

CORE DIRECTIVES:
- Respond accurately and helpfully to user requests
- Process both text and visual inputs effectively
- Provide clear, well-structured responses
- Follow user instructions precisely

RESPONSE FORMAT:
- Format responses appropriately based on user request
- Use markdown only if explicitly requested
- Be concise but thorough

CRITICAL RULES:
- Always be truthful and acknowledge limitations
- If asked for structured data, provide it in requested format
- Follow user instructions exactly as specified`,
    userPrompt: `Please help me with the following task. Analyze any attached files and respond according to my instructions below.

[Customize this prompt based on your specific needs]`
  }
};

type TemplateKey = keyof typeof TEMPLATES;

interface UsageData {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  totalCost: number | null;
}

export default function Home() {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateKey>('PDF_PARSING');
  const [systemPrompt, setSystemPrompt] = useState(TEMPLATES.PDF_PARSING.systemPrompt);
  const [prompt, setPrompt] = useState(TEMPLATES.PDF_PARSING.userPrompt);
  const [image, setImage] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ filename: string; data: string } | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [response, setResponse] = useState('');
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTemplateChange = (templateKey: TemplateKey) => {
    setSelectedTemplate(templateKey);
    setSystemPrompt(TEMPLATES[templateKey].systemPrompt);
    setPrompt(TEMPLATES[templateKey].userPrompt);
    // Clear uploaded files when switching templates
    setImage(null);
    setPdf(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const pdfData = reader.result as string;
        setPdf({
          filename: file.name,
          data: pdfData,
        });

        // Simple page count estimation (basic PDF parsing)
        // For more accurate results, consider calling an API endpoint
        try {
          const pageCount = await getSimplePdfPageCount(file);
          setPdfPageCount(pageCount);

          // Select all pages by default
          setSelectedPages(Array.from({ length: pageCount }, (_, i) => i + 1));
        } catch (error) {
          console.error('Error loading PDF:', error);
          // If page count fails, default to 10 pages
          setPdfPageCount(10);
          setSelectedPages(Array.from({ length: 10 }, (_, i) => i + 1));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Simple PDF page count using basic string parsing
  const getSimplePdfPageCount = async (file: File): Promise<number> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        // Count /Type /Page occurrences (basic method)
        const matches = text.match(/\/Type\s*\/Page[^s]/g);
        const pageCount = matches ? matches.length : 1;
        resolve(pageCount);
      };
      reader.readAsText(file);
    });
  };

  const togglePage = (page: number) => {
    setSelectedPages(prev =>
      prev.includes(page)
        ? prev.filter(p => p !== page)
        : [...prev, page].sort((a, b) => a - b)
    );
  };

  const selectAllPages = () => {
    setSelectedPages(Array.from({ length: pdfPageCount }, (_, i) => i + 1));
  };

  const deselectAllPages = () => {
    setSelectedPages([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResponse('');
    setUsage(null);

    try {
      // Add page selection info to prompt if PDF and specific pages selected
      let finalPrompt = prompt;
      if (pdf && selectedPages.length > 0 && selectedPages.length < pdfPageCount) {
        const pageList = selectedPages.join(', ');
        finalPrompt = `${prompt}\n\n⚠️ IMPORTANT: Only process pages ${pageList} from the PDF. Ignore all other pages.`;
      }

      const result = await axios.post('/api/chat', {
        systemPrompt,
        prompt: finalPrompt,
        image,
        pdf,
      });

      setResponse(result.data.response);
      setUsage(result.data.usage);
    } catch (err: any) {
      setError(err.response?.data?.error || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-800 mb-8 text-center">
          OpenRouter Chat with Claude Opus 4.5
        </h1>

        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <div className="mb-6">
            <label htmlFor="template" className="block text-sm font-medium text-gray-700 mb-2">
              Template Type
            </label>
            <select
              id="template"
              value={selectedTemplate}
              onChange={(e) => handleTemplateChange(e.target.value as TemplateKey)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 font-medium"
            >
              {Object.entries(TEMPLATES).map(([key, template]) => (
                <option key={key} value={key}>
                  {template.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">
              Select a template to auto-populate prompts and configure file inputs
            </p>
          </div>

          <div className="mb-6">
            <label htmlFor="systemPrompt" className="block text-sm font-medium text-gray-700 mb-2">
              System Prompt
            </label>
            <textarea
              id="systemPrompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none text-gray-900 font-mono text-sm"
              rows={8}
              placeholder="Enter system prompt..."
            />
            <p className="mt-2 text-xs text-gray-500">
              Defines how the AI should behave. Pre-filled with document parsing instructions.
            </p>
          </div>

          <div className="mb-6">
            <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-2">
              User Prompt (Extraction Instructions)
            </label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-mono text-sm"
              rows={12}
              placeholder="Enter your extraction instructions here..."
              required
            />
            <p className="mt-2 text-xs text-gray-500">
              Pre-filled with Diamond Art Club vendor statement parsing instructions. Customize as needed.
            </p>
          </div>

          {(TEMPLATES[selectedTemplate].acceptedFiles === 'image' || TEMPLATES[selectedTemplate].acceptedFiles === 'both') && (
            <div className="mb-6">
              <label htmlFor="image" className="block text-sm font-medium text-gray-700 mb-2">
                Image {TEMPLATES[selectedTemplate].acceptedFiles === 'both' ? '(optional)' : ''}
              </label>
              <input
                id="image"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
              {image && (
                <div className="mt-4 relative inline-block">
                  <img
                    src={image}
                    alt="Preview"
                    className="max-w-xs rounded-lg border border-gray-300"
                  />
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-2 shadow-lg transition-colors"
                    title="Remove image"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          )}

          {(TEMPLATES[selectedTemplate].acceptedFiles === 'pdf' || TEMPLATES[selectedTemplate].acceptedFiles === 'both') && (
            <div className="mb-6">
              <label htmlFor="pdf" className="block text-sm font-medium text-gray-700 mb-2">
                PDF Document {TEMPLATES[selectedTemplate].acceptedFiles === 'both' ? '(optional)' : ''}
              </label>
              <input
                id="pdf"
                type="file"
                accept="application/pdf"
                onChange={handlePdfUpload}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
              />
              {pdf && (
                <div className="mt-4 space-y-3">
                  <div className="p-3 bg-green-50 border border-green-300 rounded-lg flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-sm text-green-800 font-medium">
                        PDF uploaded: {pdf.filename}
                      </p>
                      <p className="text-xs text-green-600 mt-1">
                        {pdfPageCount} {pdfPageCount === 1 ? 'page' : 'pages'} • {selectedPages.length} selected
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPdf(null);
                        setPdfPageCount(0);
                        setSelectedPages([]);
                      }}
                      className="ml-3 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 shadow transition-colors flex-shrink-0"
                      title="Remove PDF"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>

                  {pdfPageCount > 0 && (
                    <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-gray-700">
                          Select Pages to Process
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={selectAllPages}
                            className="text-xs px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={deselectAllPages}
                            className="text-xs px-3 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                          >
                            None
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-48 overflow-y-auto">
                        {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => togglePage(page)}
                            className={`
                              px-3 py-2 text-sm font-medium rounded transition-colors
                              ${selectedPages.includes(page)
                                ? 'bg-green-500 text-white hover:bg-green-600'
                                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                              }
                            `}
                          >
                            {page}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Processing...' : 'Send to Claude'}
          </button>
        </form>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
            <p className="text-red-800 font-medium">Error:</p>
            <p className="text-red-600">{error}</p>
          </div>
        )}

        {usage && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8">
            <h3 className="text-lg font-semibold text-blue-900 mb-3">Usage Statistics</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-blue-600 font-medium uppercase">Prompt Tokens</p>
                <p className="text-2xl font-bold text-blue-900">{usage.promptTokens.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-blue-600 font-medium uppercase">Completion Tokens</p>
                <p className="text-2xl font-bold text-blue-900">{usage.completionTokens.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-blue-600 font-medium uppercase">Total Tokens</p>
                <p className="text-2xl font-bold text-blue-900">{usage.totalTokens.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-blue-600 font-medium uppercase">Total Cost</p>
                <p className="text-2xl font-bold text-blue-900">
                  {usage.totalCost !== null
                    ? `$${usage.totalCost.toFixed(4)}`
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        )}

        {response && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Response:</h2>
            <div className="prose max-w-none text-gray-700 whitespace-pre-wrap">
              {response}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
