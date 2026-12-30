import { BookOpen, Calendar, Clock, Monitor, Smartphone, Tag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { sanitizeBlogHtml } from "@/lib/blog-blocks";

interface BlogWebsitePreviewProps {
  title: string;
  excerpt: string;
  contentHtml: string;
  categoryName: string;
  author: string;
  authorBio: string;
  tags: string[];
  featuredImage: string | null;
  featuredImageAlt: string;
  publishDate?: string;
}

export function BlogWebsitePreview({
  title,
  excerpt,
  contentHtml,
  categoryName,
  author,
  authorBio,
  tags,
  featuredImage,
  featuredImageAlt,
  publishDate,
}: BlogWebsitePreviewProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  const plainWords = contentHtml.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.ceil(plainWords / 200));
  const formattedDate = publishDate
    ? new Date(publishDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })
    : new Date().toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });

  const displayTitle = title.trim() || "Untitled Blog Article";
  const displayAuthor = author.trim() || "Homeopathy Team";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
        <div>
          <p className="text-xs font-semibold text-foreground">Live Website Preview (1:1 Match)</p>
          <p className="text-[11px] text-muted-foreground">Shows exact colors, typography, and block order on mdshomoeopathy.com</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={viewport === "desktop" ? "default" : "outline"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setViewport("desktop")}
          >
            <Monitor className="mr-1 h-3.5 w-3.5" /> Desktop
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewport === "mobile" ? "default" : "outline"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setViewport("mobile")}
          >
            <Smartphone className="mr-1 h-3.5 w-3.5" /> Mobile
          </Button>
        </div>
      </div>

      <div className="rounded-xl border overflow-hidden bg-[#E9EFF7] p-2 sm:p-4 max-h-[68vh] overflow-y-auto">
        <div
          className={`blog-preview-surface mx-auto rounded-2xl border border-[#E7EDF5] shadow-sm overflow-hidden transition-all ${
            viewport === "mobile" ? "max-w-[390px]" : "w-full"
          }`}
        >
          {/* Hero Header matching blog_.$slug.tsx */}
          <header className="border-b border-[#E7EDF5] bg-gradient-to-b from-[#EDF5FF]/80 via-[#F7F9FC] to-[#F7F9FC] px-5 sm:px-8 pt-6 pb-7">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#EDF5FF] text-[#123D8F] px-3 py-1 font-semibold border border-[#123D8F]/15">
                {categoryName || "Health"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E7EDF5] bg-white px-3 py-1 text-[#102542]">
                <Clock className="h-3.5 w-3.5 text-[#123D8F]" />
                {readingTime} min read
              </span>
              <span className="inline-flex items-center gap-1 text-[#667085] px-1">
                <Calendar className="h-3.5 w-3.5 text-[#123D8F]" />
                {formattedDate}
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl sm:text-3xl font-bold leading-tight text-[#102542]">
              {displayTitle}
            </h1>

            <div className="mt-5 flex items-center gap-3 border-t border-[#E7EDF5] pt-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#123D8F] text-white font-bold text-sm shrink-0">
                {displayAuthor.charAt(0).toUpperCase()}
              </div>
              <div>
                <span className="block text-sm font-semibold text-[#102542]">{displayAuthor}</span>
                <span className="text-xs text-[#667085]">MD&apos;s Homoeopathy Medical Team</span>
              </div>
            </div>
          </header>

          {/* Featured Image */}
          {featuredImage && (
            <div className="px-5 sm:px-8 pt-6">
              <div className="overflow-hidden rounded-2xl border border-[#E7EDF5] bg-[#EDF5FF]">
                <img
                  src={featuredImage}
                  alt={featuredImageAlt || displayTitle}
                  className="w-full max-h-[340px] aspect-[16/9] object-cover"
                />
              </div>
            </div>
          )}

          {/* Article Container matching blog_.$slug.tsx */}
          <div className="p-5 sm:p-8 space-y-6">
            <div className="rounded-2xl border border-[#E7EDF5] bg-white p-5 sm:p-7 shadow-[0_8px_24px_-10px_rgba(16,37,66,0.08)]">
              {excerpt.trim() && (
                <div className="mb-6 rounded-xl border-l-4 border-[#123D8F] bg-[#EDF5FF]/70 p-4">
                  <div className="flex items-start gap-2.5">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#123D8F]" />
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#123D8F]">
                        Article Summary
                      </span>
                      <p className="mt-1 text-sm sm:text-base leading-relaxed text-[#102542]/90 font-medium">
                        {excerpt}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {contentHtml.trim() ? (
                <div
                  className="blog-prose"
                  dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(contentHtml) }}
                />
              ) : (
                <p className="text-sm text-[#667085] italic">
                  Add paragraphs, headings, bold highlights, or images on the left to see live website preview...
                </p>
              )}

              {tags.length > 0 && (
                <div className="mt-8 pt-5 border-t border-[#E7EDF5] flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[#667085] mr-1">
                    <Tag className="h-3.5 w-3.5" /> Tags:
                  </span>
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#E7EDF5] px-2.5 py-0.5 text-xs text-[#102542]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E7EDF5] bg-white p-5 flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF5FF] text-lg font-bold text-[#123D8F]">
                {displayAuthor.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#123D8F]">Written By</div>
                <div className="font-display text-base font-bold text-[#102542]">{displayAuthor}</div>
                <p className="text-xs text-[#667085] leading-relaxed">
                  {authorBio.trim() || "Experienced homeopathic physician dedicated to holistic, root-cause healing."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
