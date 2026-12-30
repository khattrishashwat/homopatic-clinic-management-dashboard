import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  GripVertical,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Plus,
  Quote,
  Trash2,
  Type,
  Underline,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createBlockId, createDefaultBlock, type BlogBlock } from "@/lib/blog-blocks";
import { mediaApi } from "@/services/adminApi";
import { getAssetUrl } from "@/utils/httpsclient";

interface BlogBlockBuilderProps {
  blocks: BlogBlock[];
  onChange: (nextBlocks: BlogBlock[]) => void;
}

const BLOCK_LABELS: Record<BlogBlock["type"], string> = {
  heading: "Heading",
  paragraph: "Paragraph",
  image: "Image",
  list: "List",
  quote: "Bold Highlight / Quote",
  divider: "Divider Line",
};

export function BlogBlockBuilder({ blocks, onChange }: BlogBlockBuilderProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [uploadingBlockId, setUploadingBlockId] = useState<string | null>(null);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const addBlock = (type: BlogBlock["type"], insertAt?: number) => {
    const newBlock = createDefaultBlock(type);
    const next = [...blocks];
    if (insertAt !== undefined && insertAt >= 0 && insertAt <= next.length) {
      next.splice(insertAt, 0, newBlock);
    } else {
      next.push(newBlock);
    }
    onChange(next);
  };

  const updateBlock = (id: string, updater: (block: BlogBlock) => BlogBlock) => {
    onChange(blocks.map((b) => (b.id === id ? updater(b) : b)));
  };

  const moveBlock = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= blocks.length || fromIndex === toIndex) return;
    const next = [...blocks];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange(next);
  };

  const duplicateBlock = (index: number) => {
    const target = blocks[index];
    const clone = { ...target, id: createBlockId() } as BlogBlock;
    if (clone.type === "list") {
      clone.items = [...clone.items];
    }
    const next = [...blocks];
    next.splice(index + 1, 0, clone);
    onChange(next);
  };

  const removeBlock = (index: number) => {
    if (blocks.length === 1) {
      onChange([createDefaultBlock("paragraph")]);
      return;
    }
    const next = [...blocks];
    next.splice(index, 1);
    onChange(next);
  };

  const wrapSelection = (
    blockId: string,
    field: "html",
    openTag: string,
    closeTag: string,
    placeholderText = "highlighted text",
  ) => {
    const el = textareaRefs.current[blockId];
    const block = blocks.find((b) => b.id === blockId);
    if (!block || (block.type !== "paragraph" && block.type !== "quote")) return;

    const currentVal = block[field] || "";
    const start = el?.selectionStart ?? currentVal.length;
    const end = el?.selectionEnd ?? currentVal.length;
    const selected = currentVal.slice(start, end) || placeholderText;
    const nextVal = `${currentVal.slice(0, start)}${openTag}${selected}${closeTag}${currentVal.slice(end)}`;

    updateBlock(blockId, (b) => ({ ...b, [field]: nextVal } as BlogBlock));

    setTimeout(() => {
      if (el) {
        el.focus();
        const cursor = start + openTag.length + selected.length + closeTag.length;
        el.setSelectionRange(cursor, cursor);
      }
    }, 0);
  };

  const handleInsertLink = (blockId: string) => {
    const url = window.prompt("Enter link URL (e.g. https://mdshomoeopathy.com/appointment):");
    if (!url || !url.trim()) return;
    const safeUrl = url.trim().replace(/"/g, "&quot;");
    wrapSelection(blockId, "html", `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">`, "</a>", "click here");
  };

  const handleInlineImageUpload = async (blockId: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    try {
      setUploadingBlockId(blockId);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("module", "blogs");
      fd.append("category", "inline");
      const uploaded = await mediaApi.upload(fd);
      const finalUrl = uploaded.canonicalUrl || uploaded.url || uploaded.key;
      if (!finalUrl) {
        toast.error("Upload did not return image URL");
        return;
      }
      updateBlock(blockId, (b) =>
        b.type === "image"
          ? { ...b, url: finalUrl, alt: b.alt || file.name.replace(/\.[^.]+$/, "") }
          : b,
      );
      toast.success("Image uploaded");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload image");
    } finally {
      setUploadingBlockId(null);
    }
  };

  const renderAddButtons = (insertAt?: number, compact = false) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("paragraph", insertAt)}>
        <Type className="mr-1 h-3.5 w-3.5" /> Paragraph
      </Button>
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("heading", insertAt)}>
        <Heading2 className="mr-1 h-3.5 w-3.5" /> Heading
      </Button>
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("image", insertAt)}>
        <ImageIcon className="mr-1 h-3.5 w-3.5" /> Image
      </Button>
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("list", insertAt)}>
        <List className="mr-1 h-3.5 w-3.5" /> List
      </Button>
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("quote", insertAt)}>
        <Quote className="mr-1 h-3.5 w-3.5" /> Highlight
      </Button>
      <Button type="button" size="sm" variant="outline" className={compact ? "h-7 text-[11px] px-2" : "h-8 text-xs"} onClick={() => addBlock("divider", insertAt)}>
        <Minus className="mr-1 h-3.5 w-3.5" /> Divider
      </Button>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-muted/40 p-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          Add Content Elements (Drag or use ↑ ↓ arrows to reorder)
        </p>
        {renderAddButtons()}
      </div>

      <div className="space-y-3">
        {blocks.map((block, index) => (
          <div
            key={block.id}
            draggable
            onDragStart={() => setDragIndex(index)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverIndex !== index) setDragOverIndex(index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null && dragIndex !== index) {
                moveBlock(dragIndex, index);
              }
              setDragIndex(null);
              setDragOverIndex(null);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setDragOverIndex(null);
            }}
            className={`rounded-xl border bg-card p-3 transition-all ${
              dragOverIndex === index && dragIndex !== index
                ? "border-primary ring-2 ring-primary/20"
                : "border-border"
            }`}
          >
            {/* Block Header Controls */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-border/60">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground cursor-grab active:cursor-grabbing">
                <GripVertical className="h-4 w-4 text-muted-foreground/70" />
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-muted text-[11px] font-bold text-foreground">
                  {index + 1}
                </span>
                <span>{BLOCK_LABELS[block.type]}</span>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Move Up"
                  disabled={index === 0}
                  onClick={() => moveBlock(index, index - 1)}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Move Down"
                  disabled={index === blocks.length - 1}
                  onClick={() => moveBlock(index, index + 1)}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Duplicate Block"
                  onClick={() => duplicateBlock(index)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:bg-destructive/10"
                  title="Delete Block"
                  onClick={() => removeBlock(index)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* Block Body */}
            {block.type === "heading" && (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={block.level}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === "heading" ? { ...b, level: e.target.value as "h2" | "h3" | "h4" } : b,
                    )
                  }
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-semibold sm:w-28"
                >
                  <option value="h2">H2 (Main)</option>
                  <option value="h3">H3 (Sub)</option>
                  <option value="h4">H4 (Small)</option>
                </select>
                <Input
                  placeholder="Section heading..."
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(block.id, (b) => (b.type === "heading" ? { ...b, text: e.target.value } : b))
                  }
                  className="font-semibold"
                />
              </div>
            )}

            {(block.type === "paragraph" || block.type === "quote") && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 rounded-md px-2 py-1">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs font-bold"
                      title="Wrap selected text in Bold"
                      onClick={() => wrapSelection(block.id, "html", "<strong>", "</strong>", "bold text")}
                    >
                      <Bold className="h-3.5 w-3.5 mr-1" /> Bold
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      title="Wrap selected text in Italic"
                      onClick={() => wrapSelection(block.id, "html", "<em>", "</em>", "italic text")}
                    >
                      <Italic className="h-3.5 w-3.5 mr-1" /> Italic
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      title="Underline selected text"
                      onClick={() => wrapSelection(block.id, "html", "<u>", "</u>", "underlined text")}
                    >
                      <Underline className="h-3.5 w-3.5 mr-1" /> Underline
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      title="Insert Link"
                      onClick={() => handleInsertLink(block.id)}
                    >
                      <LinkIcon className="h-3.5 w-3.5 mr-1" /> Link
                    </Button>
                  </div>

                  {block.type === "paragraph" && (
                    <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(block.allBold)}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === "paragraph" ? { ...b, allBold: e.target.checked } : b,
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-input"
                      />
                      <span>Entire Paragraph Bold</span>
                    </label>
                  )}
                </div>

                <Textarea
                  ref={(el) => {
                    textareaRefs.current[block.id] = el;
                  }}
                  rows={block.type === "quote" ? 2 : 3}
                  placeholder={
                    block.type === "quote"
                      ? "Highlighted medical note or key takeaway..."
                      : "Write paragraph here... (select words and click Bold/Italic/Link)"
                  }
                  className={block.type === "paragraph" && block.allBold ? "font-semibold" : ""}
                  value={block.html}
                  onChange={(e) =>
                    updateBlock(block.id, (b) =>
                      b.type === "paragraph" || b.type === "quote" ? { ...b, html: e.target.value } : b,
                    )
                  }
                />
              </div>
            )}

            {block.type === "image" && (
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Image URL (or upload using button ->)"
                    value={block.url}
                    onChange={(e) =>
                      updateBlock(block.id, (b) => (b.type === "image" ? { ...b, url: e.target.value } : b))
                    }
                  />
                  <label className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 h-9 text-xs font-medium cursor-pointer hover:bg-muted shrink-0">
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    {uploadingBlockId === block.id ? "Uploading..." : "Upload Image"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingBlockId === block.id}
                      onChange={(e) => handleInlineImageUpload(block.id, e.target.files?.[0])}
                    />
                  </label>
                </div>

                {block.url && (
                  <div className="rounded-lg border overflow-hidden bg-muted/20 max-h-52">
                    <img
                      src={getAssetUrl(block.url)}
                      alt={block.alt || "Preview"}
                      className="max-h-52 w-full object-contain mx-auto"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Alt text (SEO & accessibility)"
                    value={block.alt}
                    onChange={(e) =>
                      updateBlock(block.id, (b) => (b.type === "image" ? { ...b, alt: e.target.value } : b))
                    }
                    className="h-8 text-xs"
                  />
                  <Input
                    placeholder="Image caption (optional)"
                    value={block.caption}
                    onChange={(e) =>
                      updateBlock(block.id, (b) => (b.type === "image" ? { ...b, caption: e.target.value } : b))
                    }
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            )}

            {block.type === "list" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={block.style === "ul" ? "default" : "outline"}
                    className="h-7 text-xs"
                    onClick={() =>
                      updateBlock(block.id, (b) => (b.type === "list" ? { ...b, style: "ul" } : b))
                    }
                  >
                    <List className="mr-1 h-3.5 w-3.5" /> Bullets
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={block.style === "ol" ? "default" : "outline"}
                    className="h-7 text-xs"
                    onClick={() =>
                      updateBlock(block.id, (b) => (b.type === "list" ? { ...b, style: "ol" } : b))
                    }
                  >
                    <ListOrdered className="mr-1 h-3.5 w-3.5" /> Numbered
                  </Button>
                </div>

                <div className="space-y-1.5">
                  {block.items.map((item, itemIdx) => (
                    <div key={itemIdx} className="flex items-center gap-1.5">
                      <span className="text-xs font-mono text-muted-foreground w-5 text-right shrink-0">
                        {block.style === "ol" ? `${itemIdx + 1}.` : "•"}
                      </span>
                      <Input
                        placeholder="List item (supports <strong>bold</strong>)"
                        value={item}
                        className="h-8 text-xs"
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== "list") return b;
                            const nextItems = [...b.items];
                            nextItems[itemIdx] = e.target.value;
                            return { ...b, items: nextItems };
                          })
                        }
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-destructive"
                        disabled={block.items.length === 1}
                        onClick={() =>
                          updateBlock(block.id, (b) => {
                            if (b.type !== "list") return b;
                            return { ...b, items: b.items.filter((_, idx) => idx !== itemIdx) };
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() =>
                    updateBlock(block.id, (b) =>
                      b.type === "list" ? { ...b, items: [...b.items, ""] } : b,
                    )
                  }
                >
                  <Plus className="mr-1 h-3 w-3" /> Add Item
                </Button>
              </div>
            )}

            {block.type === "divider" && (
              <div className="py-2">
                <hr className="border-border" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-dashed bg-muted/20 p-2.5">
        <p className="text-[11px] font-medium text-muted-foreground mb-1.5">Append Another Element at End</p>
        {renderAddButtons(undefined, true)}
      </div>
    </div>
  );
}
