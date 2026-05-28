'use client';
interface Props {
  id: string;
  question: string;
  options: string[];
  onAnswer: (questionId: string, answer: string) => void;
}
export function QuestionPopup({ id, question, options, onAnswer }: Props) {
  return (
    <div className="my-2 rounded-xl border border-blue-200 bg-blue-50 p-4">
      <p className="mb-3 font-medium text-blue-900">{question}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(opt => (
          <button
            key={opt}
            onClick={() => onAnswer(id, opt)}
            className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 transition-colors"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
