interface Props { content: string; }
export function MessageBubble({ content }: Props) {
  return (
    <div className="my-1 max-w-[85%] rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-800 whitespace-pre-wrap self-start">
      {content}
    </div>
  );
}
