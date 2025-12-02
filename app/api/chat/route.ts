import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

export async function POST(request: NextRequest) {
  try {
    // Extract client IP address
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0] ||
      request.headers.get('x-real-ip') ||
      request.ip ||
      'unknown';

    const { prompt, image, pdf, systemPrompt } = await request.json();

    // Log request details
    console.log('[OpenRouter Request]', {
      timestamp: new Date().toISOString(),
      ip,
      hasSystemPrompt: !!systemPrompt,
      hasImage: !!image,
      hasPdf: !!pdf,
      pdfFilename: pdf?.filename || null,
      promptLength: prompt?.length || 0,
    });

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    const contentParts = [
      {
        type: 'text',
        text: prompt,
      },
    ];

    if (image) {
      contentParts.push({
        type: 'image_url',
        image_url: {
          url: image, // base64 data URL
        },
      } as any);
    }

    if (pdf) {
      contentParts.push({
        type: 'file',
        file: {
          filename: pdf.filename || 'document.pdf',
          file_data: pdf.data, // base64 data URL
        },
      } as any);
    }

    const messages = [];

    // Add system message if provided
    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt,
      });
    }

    // Add user message
    messages.push({
      role: 'user',
      content: contentParts,
    });

    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'anthropic/claude-opus-4.5',
        messages,
        usage: {
          include: true, // Enable usage tracking
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const assistantMessage = response.data.choices[0].message.content;
    const usage = response.data.usage || null;

    // Log response details
    console.log('[OpenRouter Response]', {
      timestamp: new Date().toISOString(),
      ip,
      promptTokens: usage?.prompt_tokens || 0,
      completionTokens: usage?.completion_tokens || 0,
      totalTokens: usage?.total_tokens || 0,
      totalCost: usage?.total_cost || null,
      responseLength: assistantMessage?.length || 0,
    });

    return NextResponse.json({
      response: assistantMessage,
      usage: usage ? {
        promptTokens: usage.prompt_tokens || 0,
        completionTokens: usage.completion_tokens || 0,
        totalTokens: usage.total_tokens || 0,
        totalCost: usage.total_cost || null, // Cost in USD
      } : null
    });
  } catch (error: any) {
    // Extract IP for error logging too
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0] ||
      request.headers.get('x-real-ip') ||
      request.ip ||
      'unknown';

    console.error('[OpenRouter Error]', {
      timestamp: new Date().toISOString(),
      ip,
      error: error.response?.data || error.message,
    });

    return NextResponse.json(
      { error: error.response?.data?.error?.message || 'Failed to get response from OpenRouter' },
      { status: 500 }
    );
  }
}
