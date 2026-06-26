import Link from "next/link";
import type { ItemWithTags } from "@/lib/types";
import { getAttachments, summarizeAttachments } from "@/lib/attachments";

/** A single masonry card. Variable height, subtle lift on hover. */
export default function ItemCard({
  item,
  index = 0,
}: {
  item: ItemWithTags;
  index?: number;
}) {
  return (
    <div
      className="card-enter group mb-4 break-inside-avoid overflow-hidden rounded-card border border-line bg-surface shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
      style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
    >
      {/* Body links to the detail view. */}
      <Link href={`/item/${item.id}`} className="block p-4">
        <CardBody item={item} />
      </Link>

      {/* Tag chips filter the grid; kept outside the detail link. */}
      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-4">
          {item.tags.map((t) => (
            <Link
              key={t.id}
              href={`/?tag=${encodeURIComponent(t.name)}`}
              className="rounded-full bg-page px-2 py-0.5 text-xs text-muted transition-colors hover:text-ink"
            >
              {t.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CardBody({ item }: { item: ItemWithTags }) {
  if (item.type === "link" && item.url) return <LinkBody item={item} />;

  const atts = getAttachments(item);
  // Multiple files, or a file + text → a combined card with a summary line.
  if (atts.length > 1 || (atts.length === 1 && item.content)) {
    return <CombinedBody item={item} />;
  }
  // A lone image or file keeps its simple full card.
  if (atts.length === 1) {
    return atts[0].kind === "image" ? <ImageBody item={item} /> : <FileBody item={item} />;
  }
  return <TextBody item={item} />;
}

function CombinedBody({ item }: { item: ItemWithTags }) {
  const atts = getAttachments(item);
  const cover = atts.find((a) => a.kind === "image");
  return (
    <>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover.url}
          alt={item.title ?? "Attachment"}
          className="-mx-4 -mt-4 mb-3 block w-[calc(100%+2rem)] max-w-none rounded-t-card object-cover"
          loading="lazy"
        />
      )}
      {item.title && <h3 className="mb-1 font-medium leading-snug">{item.title}</h3>}
      {item.content && (
        <p className="mb-2 whitespace-pre-wrap text-sm leading-relaxed text-ink/90 line-clamp-6">
          {item.content}
        </p>
      )}
      <div className="flex items-center gap-1.5 text-xs text-muted">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
        </svg>
        {summarizeAttachments(atts)} attached
      </div>
    </>
  );
}

function ImageBody({ item }: { item: ItemWithTags }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={item.media_url!}
      alt={item.title ?? "Saved image"}
      className="-m-4 mb-0 block w-[calc(100%+2rem)] max-w-none rounded-t-card object-cover"
      loading="lazy"
    />
  );
}

function FileBody({ item }: { item: ItemWithTags }) {
  const size = typeof item.metadata?.size === "number" ? item.metadata.size : null;
  return (
    <div className="flex items-center gap-3">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
      <div className="min-w-0">
        <h3 className="truncate font-medium leading-snug">{item.title ?? "File"}</h3>
        {size != null && <span className="text-xs text-muted">{formatSize(size)}</span>}
      </div>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function TextBody({ item }: { item: ItemWithTags }) {
  return (
    <>
      {item.title && (
        <h3 className="mb-1 font-medium leading-snug">{item.title}</h3>
      )}
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/90 line-clamp-[12]">
        {item.content}
      </p>
    </>
  );
}

function LinkBody({ item }: { item: ItemWithTags }) {
  let host = "";
  try {
    host = new URL(item.url!).hostname.replace(/^www\./, "");
  } catch {
    host = item.url!;
  }
  const image = typeof item.metadata?.image === "string" ? item.metadata.image : null;
  const description =
    typeof item.metadata?.description === "string" ? item.metadata.description : null;

  return (
    <>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={item.title ?? host}
          className="mb-3 -mx-1 max-h-56 w-[calc(100%+0.5rem)] rounded-lg object-cover"
          loading="lazy"
        />
      )}
      <h3 className="mb-1 font-medium leading-snug group-hover:underline">
        {item.title ?? host}
      </h3>
      {description && (
        <p className="mb-1 text-sm leading-relaxed text-muted line-clamp-3">
          {description}
        </p>
      )}
      <span className="text-xs text-muted">{host}</span>
    </>
  );
}
