export type LexComponent =
  | {
      type: 'ClarificationRequest';
      id: string;
      question: string;
      context: string;
      options: string[];
    }
  | {
      type: 'ClauseCard';
      clauseType: string;
      clauseText: string;
      risk: 'high' | 'medium' | 'low';
      explanation: string;
      recommendation: string;
    }
  | {
      type: 'StageUpdate';
      stage: 'classify' | 'extract' | 'analyze' | 'synthesize';
      status: 'running' | 'complete' | 'error';
      message?: string;
    }
  | {
      type: 'ReviewMemo';
      contractType: string;
      parties: { provider: string; client: string };
      agreementType: 'inbound' | 'outbound' | 'unknown';
      overallRisk: 'high' | 'medium' | 'low';
      executiveSummary: string;
      keyIssues: Array<{ clause: string; risk: 'high' | 'medium' | 'low'; summary: string }>;
      recommendations: string[];
    };
