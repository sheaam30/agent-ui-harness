interface Props { toolName: string; }
export function ToolCallIndicator({ toolName }: Props) {
  return (
    <div className="my-1 flex items-center gap-2 text-xs text-gray-400">
      <span className="animate-spin inline-block">&#9881;</span>
      <span>Calling {toolName}&hellip;</span>
    </div>
  );
}
