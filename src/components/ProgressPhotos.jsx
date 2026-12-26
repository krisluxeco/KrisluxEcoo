import { entryPhotos } from "@/lib/progressPhotos";

/** The photos of one history entry. Product names appear when the entry covers more than one product. */
export default function ProgressPhotos({ entry, className = "w-28 h-20" }) {
  const photos = entryPhotos(entry);
  if (!photos.length) return entry?.photosArchived ? <p className="mt-2 text-xs text-[#6B6560]">Photos archived</p> : null;
  const named = new Set(photos.map((p) => p.item)).size > 1;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {photos.map((p) => (
        <li key={p.url}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Progress photo${p.name ? `: ${p.name}` : ""}`} loading="lazy" className={`${className} object-cover rounded-lg border border-[#E8DDD0] bg-[#FAF7F2]`} />
          </a>
          {named && <p className="mt-1 max-w-28 truncate text-xs text-[#6B6560]" title={p.name}>{p.name}</p>}
        </li>
      ))}
    </ul>
  );
}
