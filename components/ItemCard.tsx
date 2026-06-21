import Link from "next/link";
import type { ItemWithTags } from "@/lib/types";

/** A single masonry card. Variable height, subtle lift on hover. */
export default function ItemCard({ item }: { item: ItemWithTags }) {
  return (
    <Link
      href={`/item/${item.id}`}
      className="group mb-4 block break-inside-avoid rounded-card border border-line bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      {item.type === "link" && item.url ? (
        <LinkBody item={item} />
      ) : item.type === "image" && item.media_url ? (
        <ImageBody item={item} />
      ) : (
        <TextBody item={item} />
      )}

      {item.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.tags.map((t) => (
            <span
              key={t.id}
              className="rounded-full bg-page px-2 py-0.5 text-xs text-muted"
            >
              {t.name}
            </span>
          ))}
        </div>
      )}
    </Link>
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
