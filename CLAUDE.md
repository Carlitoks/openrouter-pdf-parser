# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js application that provides a web interface for interacting with Claude Opus 4.5 via OpenRouter API. The application specializes in document parsing with multimodal capabilities, particularly focused on PDF parsing for vendor statements and order extraction.

**Primary Use Case:** Parse vendor statement PDFs and extract structured order data (order name, SKU, quantities, prices, etc.) into JSON format.

## Commands

### Development
```bash
pnpm dev          # Start development server on http://localhost:3000
pnpm build        # Build for production
pnpm start        # Start production server
pnpm lint         # Run ESLint
```

## Architecture

### Tech Stack
- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **HTTP Client:** Axios
- **AI Provider:** OpenRouter (Claude Opus 4.5)

### Key Files Structure
```
app/
├── page.tsx                  # Main UI component with template system
├── layout.tsx                # Root layout
└── api/
    └── chat/route.ts         # OpenRouter API integration endpoint

.env.local                    # Contains OPENROUTER_API_KEY
```

### Application Flow

1. **Frontend (app/page.tsx):**
   - Provides template system with pre-configured prompts (PDF_PARSING, IMAGE_OCR, IMAGE_ANALYSIS, GENERAL)
   - Handles file uploads (images and PDFs with base64 encoding)
   - PDF page selection UI (allows processing specific pages)
   - Displays usage statistics (tokens and costs)

2. **Backend API (app/api/chat/route.ts):**
   - Receives: `{ prompt, systemPrompt, image?, pdf? }`
   - Constructs OpenRouter API request with multimodal content
   - Sends to `anthropic/claude-opus-4.5` model
   - Returns: `{ response, usage }` with token counts and cost

3. **OpenRouter Integration:**
   - Uses chat completions endpoint
   - Supports multimodal inputs (text + images + PDFs)
   - Tracks usage metrics (prompt tokens, completion tokens, total cost)
   - Requires `OPENROUTER_API_KEY` environment variable

### Template System

The application includes 4 pre-configured templates in `app/page.tsx`:

1. **PDF_PARSING** (default): Extract order line items from vendor statements
   - Strict JSON output format
   - Detailed extraction rules for Diamond Art Club vendor statements
   - Handles multi-page PDFs, irregular formatting, table parsing

2. **IMAGE_OCR**: Extract text from images with OCR
   - Returns structured JSON with text blocks and confidence levels

3. **IMAGE_ANALYSIS**: Analyze image content
   - Returns detailed descriptions, objects, colors, mood, technical quality

4. **GENERAL**: Custom template for flexible use cases

### PDF Processing Features

- **Page Selection:** Users can select specific pages to process (reduces token usage)
- **Base64 Encoding:** PDFs are converted to base64 and sent in `file` content type
- **Page Count Detection:** Basic PDF page counting using `/Type /Page` regex
- **Multi-page Support:** Handles vendor statements split across multiple pages

### Data Flow for PDF Parsing

```
User uploads PDF → Base64 encoding →
Select pages → Add page filter to prompt →
POST /api/chat → OpenRouter API →
Claude Opus 4.5 processes →
JSON response with extracted orders
```

## Environment Variables

Required in `.env.local`:
```
OPENROUTER_API_KEY=sk-or-v1-...    # Get from openrouter.ai
```

## Important Implementation Notes

### OpenRouter API Specifics

1. **Multimodal Content Structure:**
   - Text: `{ type: 'text', text: string }`
   - Images: `{ type: 'image_url', image_url: { url: base64DataUrl } }`
   - PDFs: `{ type: 'file', file: { filename: string, file_data: base64DataUrl } }`

2. **Model:** Always uses `anthropic/claude-opus-4.5`

3. **Usage Tracking:** Enable with `usage: { include: true }` in request body

4. **Response Format:**
   ```typescript
   {
     response: string,              // AI response content
     usage: {
       promptTokens: number,
       completionTokens: number,
       totalTokens: number,
       totalCost: number | null     // Cost in USD
     }
   }
   ```

### PDF Parsing Best Practices

When modifying PDF parsing prompts:
- Explicitly instruct to return ONLY pure JSON (no markdown code blocks)
- Include detailed field extraction rules with null handling
- Specify ISO 8601 date formats
- Handle negative numbers in parentheses: `(3.00)` → `-3.00`
- Ignore decorative headers, footers, and summary sections
- Merge multi-line table rows using context

### Template Modifications

To add a new template:
1. Add entry to `TEMPLATES` object in `app/page.tsx`
2. Include: `name`, `acceptedFiles` ('pdf' | 'image' | 'both'), `systemPrompt`, `userPrompt`
3. Template auto-populates UI and configures file input restrictions

## Common Development Tasks

### Testing PDF Parsing
1. Start dev server: `pnpm dev`
2. Upload vendor statement PDF
3. Select specific pages if needed
4. Review extracted JSON in response section
5. Check usage statistics for token costs

### Debugging API Issues
- Check OpenRouter API key in `.env.local`
- Review console logs in API route (`app/api/chat/route.ts`)
- Inspect network tab for request/response details
- Verify PDF base64 encoding is valid

### Modifying Extraction Schema
Edit the JSON schema in `TEMPLATES.PDF_PARSING.userPrompt` to change output structure. Ensure field names and types match your data requirements.
