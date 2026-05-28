import { NextRequest, NextResponse } from 'next/server';
import { getAllTickets, createTicket } from '../../../lib/ticket-store';

export async function GET() {
  return NextResponse.json({ tickets: getAllTickets() });
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  }

  const filename = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  let text = '';

  try {
    if (filename.endsWith('.pdf')) {
      const pdfModule = await import('pdf-parse');
      const pdfParse = (pdfModule as unknown as { default: (b: Buffer) => Promise<{ text: string }> }).default ?? pdfModule;
      const data = await pdfParse(buffer);
      text = data.text;
    } else if (filename.endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else {
      return NextResponse.json(
        { error: 'Unsupported file type. Please upload a PDF or DOCX.' },
        { status: 400 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to extract text: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }

  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  if (!cleaned) {
    return NextResponse.json(
      { error: 'No readable text found. The file may be scanned or image-only.' },
      { status: 422 }
    );
  }

  // Create ticket in 'queued' state with contract text stored — pipeline starts
  // only when the user explicitly clicks Start.
  const id = crypto.randomUUID();
  const ticket = createTicket(id, file.name, cleaned);

  return NextResponse.json({ ticket });
}
