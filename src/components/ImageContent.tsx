interface Props { url: string; caption?: string; }
export function ImageContent({ url, caption }: Props) {
  return (
    <div className="my-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={caption ?? ''} className="w-full rounded-xl object-cover" />
      {caption && <p className="mt-1 text-xs text-gray-500 text-center">{caption}</p>}
    </div>
  );
}
