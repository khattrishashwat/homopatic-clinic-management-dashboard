import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Code,
  Columns2,
  Edit,
  Eye,
  FileText,
  LayoutGrid,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BlogBlockBuilder } from "@/components/clinic/BlogBlockBuilder";
import { BlogWebsitePreview } from "@/components/clinic/BlogWebsitePreview";
import { blocksToHtml, createDefaultBlock, htmlToBlocks, type BlogBlock } from "@/lib/blog-blocks";
import { blogsApi, categoriesApi, type BlogDto, type CategoryDto } from "@/services/adminApi";
import { formatDate } from "@/lib/format";
import { getAssetUrl } from "@/utils/httpsclient";

export const Route = createFileRoute("/_dashboard/blogs")({
  component: BlogsPage,
});

const getCategoryName = (category?: string | CategoryDto) =>
  typeof category === "object" && category ? category.name : "Uncategorized";

const getCategoryId = (category?: string | CategoryDto) =>
  typeof category === "object" && category ? category._id : category || "";

function BlogsPage() {
  const queryClient = useQueryClient();
  const blogsQuery = useQuery({
    queryKey: ["blogs"],
    queryFn: () => blogsApi.list({ limit: 50 }),
  });
  const blogs = blogsQuery.data?.data || [];

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => categoriesApi.list(),
  });
  const categories = (categoriesData?.data || []).filter(
    (c: CategoryDto) => c.type === "blog" || c.type === "both",
  );

  const [editing, setEditing] = useState<BlogDto | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState<"content" | "publish">("content");
  const [viewMode, setViewMode] = useState<"split" | "editor" | "preview">("split");
  const [editorMode, setEditorMode] = useState<"visual" | "html">("visual");

  // Controlled blog form fields (kept mounted across tab/preview switches)
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [blocks, setBlocks] = useState<BlogBlock[]>([createDefaultBlock("paragraph")]);
  const [rawHtml, setRawHtml] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [author, setAuthor] = useState("Homeopathy Team");
  const [authorBio, setAuthorBio] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [featuredImageAlt, setFeaturedImageAlt] = useState("");
  const [published, setPublished] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);

  const effectiveContentHtml = useMemo(() => {
    return editorMode === "visual" ? blocksToHtml(blocks) : rawHtml;
  }, [editorMode, blocks, rawHtml]);

  const parsedTags = useMemo(
    () => tagsText.split(",").map((t) => t.trim()).filter(Boolean),
    [tagsText],
  );

  const activeCategoryName = useMemo(() => {
    const found = categories.find((c) => c._id === categoryId);
    return found?.name || (editing ? getCategoryName(editing.category) : "Health");
  }, [categories, categoryId, editing]);

  const resetForm = () => {
    setTitle("");
    setExcerpt("");
    setBlocks([createDefaultBlock("paragraph")]);
    setRawHtml("");
    setCategoryId("");
    setAuthor("Homeopathy Team");
    setAuthorBio("");
    setTagsText("");
    setFeaturedImageAlt("");
    setPublished(false);
    setFeatured(false);
    setImageFile(null);
    setImagePreview(null);
    setActiveTab("content");
    setEditorMode("visual");
    setViewMode("split");
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const openForm = (blog?: BlogDto, initialViewMode: "split" | "editor" | "preview" = "split") => {
    if (blog) {
      setEditing(blog);
      setTitle(blog.title || "");
      setExcerpt(blog.excerpt || "");
      const contentStr = blog.content || "";
      setRawHtml(contentStr);
      setBlocks(htmlToBlocks(contentStr));
      setCategoryId(getCategoryId(blog.category));
      setAuthor(typeof blog.author === "object" ? blog.author?.name || "Homeopathy Team" : blog.author || "Homeopathy Team");
      setAuthorBio(blog.author_bio || "");
      setTagsText((blog.tags || []).join(", "));
      setFeaturedImageAlt(blog.featured_image_alt || "");
      setPublished(Boolean(blog.published));
      setFeatured(Boolean(blog.featured));
      setImageFile(null);
      setImagePreview(blog.featured_image ? getAssetUrl(blog.featured_image) : null);
      setEditorMode("visual");
    } else {
      setEditing(null);
      resetForm();
    }
    setViewMode(initialViewMode);
    setActiveTab("content");
    setShowForm(true);
  };

  const switchEditorMode = (nextMode: "visual" | "html") => {
    if (nextMode === editorMode) return;
    if (nextMode === "html") {
      setRawHtml(blocksToHtml(blocks));
    } else {
      setBlocks(htmlToBlocks(rawHtml));
    }
    setEditorMode(nextMode);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error("Blog title is required");
      if (!effectiveContentHtml.trim()) throw new Error("Please add at least one content block");

      const blogFormData = new FormData();
      blogFormData.append("title", title.trim());
      blogFormData.append("excerpt", excerpt.trim());
      blogFormData.append("content", effectiveContentHtml);
      blogFormData.append("category", categoryId || "");
      blogFormData.append("author", author.trim() || "Homeopathy Team");
      blogFormData.append("author_bio", authorBio.trim());
      blogFormData.append("tags", parsedTags.join(","));
      blogFormData.append("featured_image_alt", featuredImageAlt.trim());
      blogFormData.append("published", published ? "true" : "false");
      blogFormData.append("featured", featured ? "true" : "false");

      if (imageFile) {
        blogFormData.append("featured_image", imageFile);
      }

      if (editing) {
        return blogsApi.update(editing._id, blogFormData);
      }
      return blogsApi.create(blogFormData);
    },
    onSuccess: () => {
      toast.success(editing ? "Blog updated" : "Blog created");
      setShowForm(false);
      setEditing(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to save blog");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => blogsApi.delete(id),
    onSuccess: () => {
      toast.success("Blog deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["blogs"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to delete blog");
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image size should be less than 5MB");
        return;
      }
      if (!file.type.startsWith("image/")) {
        toast.error("Please upload an image file");
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleDelete = (blogId: string, blogTitle: string) => {
    if (confirm(`Are you sure you want to delete "${blogTitle}"? This action cannot be undone.`)) {
      deleteMutation.mutate(blogId);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Blog Management</h1>
          <p className="text-sm text-muted-foreground">Create, reorder elements, preview live, and publish blog posts</p>
        </div>
        <Button size="sm" onClick={() => openForm(undefined, "split")}>
          <Plus className="mr-1 h-4 w-4" /> New Post
        </Button>
      </div>

      {blogsQuery.isLoading && (
        <div className="flex justify-center py-8">
          <p className="text-sm text-muted-foreground">Loading blogs...</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {blogs.map((blog) => (
          <Card key={blog._id} className="transition-shadow hover:shadow-md">
            <CardContent className="p-5">
              {blog.featured_image ? (
                <div className="mb-3 h-40 w-full overflow-hidden rounded-lg bg-gray-100">
                  <img
                    src={getAssetUrl(blog.featured_image)}
                    alt={blog.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="mb-3 flex items-center justify-center h-40 rounded-lg bg-muted">
                  <FileText className="h-12 w-12 text-muted-foreground" />
                </div>
              )}

              <div className="mb-2 flex items-center justify-between">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    blog.published ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {blog.published ? "Published" : "Draft"}
                </span>
                <span className="text-xs text-muted-foreground">{formatDate(blog.published_at || blog.createdAt)}</span>
              </div>

              <h3 className="font-semibold text-foreground line-clamp-2">{blog.title}</h3>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{blog.excerpt}</p>
              <p className="mt-2 font-mono text-xs text-primary">/{blog.slug}</p>
              <p className="mt-1 text-xs text-muted-foreground">Category: {getCategoryName(blog.category)}</p>

              <div className="mt-3 flex justify-end gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  title="Preview on Website Layout"
                  onClick={() => openForm(blog, "preview")}
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  title="Edit Blog"
                  onClick={() => openForm(blog, "split")}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  title="Delete Blog"
                  onClick={() => handleDelete(blog._id, blog.title)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {!blogsQuery.isLoading && blogs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <FileText className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No blogs yet</h3>
          <p className="text-sm text-muted-foreground">Get started by creating your first blog post</p>
          <Button className="mt-4" onClick={() => openForm()}>
            <Plus className="mr-1 h-4 w-4" /> Create Blog
          </Button>
        </div>
      )}

      {/* Blog Form + Live Website Preview Dialog */}
      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          setShowForm(open);
          if (!open) {
            setEditing(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="w-[96vw] max-w-7xl sm:max-w-7xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6">
              <div>
                <DialogTitle>{editing ? "Edit Blog" : "Create Blog"}</DialogTitle>
                <DialogDescription>
                  Arrange headings, paragraphs, bold highlights, lists, and images — and preview live as on your website
                </DialogDescription>
              </div>

              {/* View Layout Switcher */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/40 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "split" ? "default" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setViewMode("split")}
                >
                  <Columns2 className="mr-1 h-3.5 w-3.5" /> Split Preview
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "editor" ? "default" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setViewMode("editor")}
                >
                  <Edit className="mr-1 h-3.5 w-3.5" /> Editor Only
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "preview" ? "default" : "ghost"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setViewMode("preview")}
                >
                  <Eye className="mr-1 h-3.5 w-3.5" /> Website Preview
                </Button>
              </div>
            </div>
          </DialogHeader>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div
              className={
                viewMode === "split"
                  ? "grid grid-cols-1 xl:grid-cols-2 gap-6 items-start"
                  : "block"
              }
            >
              {/* LEFT: Editor Column */}
              {viewMode !== "preview" && (
                <div className="space-y-5 min-w-0">
                  <div className="flex items-center justify-between border-b">
                    <div className="flex">
                      {(["content", "publish"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          className={`px-4 py-2 text-sm font-medium capitalize ${
                            activeTab === tab
                              ? "border-b-2 border-primary text-primary"
                              : "text-muted-foreground"
                          }`}
                          onClick={() => setActiveTab(tab)}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    {activeTab === "content" && (
                      <div className="flex items-center gap-1 pb-1">
                        <Button
                          type="button"
                          size="sm"
                          variant={editorMode === "visual" ? "secondary" : "ghost"}
                          className="h-7 text-xs"
                          onClick={() => switchEditorMode("visual")}
                        >
                          <LayoutGrid className="mr-1 h-3.5 w-3.5" /> Block Builder
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={editorMode === "html" ? "secondary" : "ghost"}
                          className="h-7 text-xs"
                          onClick={() => switchEditorMode("html")}
                        >
                          <Code className="mr-1 h-3.5 w-3.5" /> HTML Source
                        </Button>
                      </div>
                    )}
                  </div>

                  {activeTab === "content" && (
                    <div className="space-y-4">
                      {/* Featured Image */}
                      <div className="space-y-2">
                        <Label>Featured Image</Label>
                        {imagePreview ? (
                          <div className="relative">
                            <img src={imagePreview} alt="Preview" className="h-44 w-full rounded-lg object-cover border" />
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="absolute right-2 top-2 h-6 w-6"
                              onClick={removeImage}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <div
                            className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 hover:border-primary transition-colors"
                            onClick={() => imageInputRef.current?.click()}
                          >
                            <Upload className="mb-1.5 h-6 w-6 text-gray-400" />
                            <p className="text-xs text-gray-500">Click to upload featured image (PNG, JPG up to 5MB)</p>
                          </div>
                        )}
                        <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                        <Input
                          placeholder="Featured image alt text"
                          value={featuredImageAlt}
                          onChange={(e) => setFeaturedImageAlt(e.target.value)}
                        />
                      </div>

                      {/* Title */}
                      <div className="space-y-2">
                        <Label htmlFor="blog-title">Title *</Label>
                        <Input
                          id="blog-title"
                          required
                          placeholder="Enter blog title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </div>

                      {/* Excerpt */}
                      <div className="space-y-2">
                        <Label htmlFor="blog-excerpt">Article Summary / Excerpt</Label>
                        <Textarea
                          id="blog-excerpt"
                          placeholder="Brief summary shown at top of blog article and listings"
                          value={excerpt}
                          onChange={(e) => setExcerpt(e.target.value)}
                          rows={2}
                          maxLength={300}
                        />
                      </div>

                      {/* Content: Block Builder or Raw HTML */}
                      <div className="space-y-2">
                        <Label>Article Content *</Label>
                        {editorMode === "visual" ? (
                          <BlogBlockBuilder blocks={blocks} onChange={setBlocks} />
                        ) : (
                          <div className="space-y-1.5">
                            <Textarea
                              value={rawHtml}
                              onChange={(e) => setRawHtml(e.target.value)}
                              placeholder="Write or paste HTML here..."
                              rows={14}
                              className="font-mono text-xs"
                            />
                            <p className="text-xs text-muted-foreground">
                              Switching back to Block Builder will convert your HTML elements into reorderable blocks.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Category */}
                      <div className="space-y-2">
                        <Label>Category</Label>
                        <Select value={categoryId} onValueChange={setCategoryId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            {categories.map((cat: CategoryDto) => (
                              <SelectItem key={cat._id} value={cat._id}>
                                {cat.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Author */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="blog-author">Author Name</Label>
                          <Input
                            id="blog-author"
                            placeholder="e.g., Dr. Parth Bhargava"
                            value={author}
                            onChange={(e) => setAuthor(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="blog-author-bio">Author Bio</Label>
                          <Input
                            id="blog-author-bio"
                            placeholder="Brief author bio"
                            value={authorBio}
                            onChange={(e) => setAuthorBio(e.target.value)}
                          />
                        </div>
                      </div>

                      {/* Tags */}
                      <div className="space-y-2">
                        <Label htmlFor="blog-tags">Tags (comma-separated)</Label>
                        <Input
                          id="blog-tags"
                          placeholder="homeopathy, health, wellness"
                          value={tagsText}
                          onChange={(e) => setTagsText(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === "publish" && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between rounded-lg border p-4">
                        <div>
                          <Label className="text-base">Publish Now</Label>
                          <p className="text-sm text-muted-foreground">Make this blog visible to the public</p>
                        </div>
                        <Switch checked={published} onCheckedChange={setPublished} />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border p-4">
                        <div>
                          <Label className="text-base">Featured Post</Label>
                          <p className="text-sm text-muted-foreground">Showcase on homepage or featured sections</p>
                        </div>
                        <Switch checked={featured} onCheckedChange={setFeatured} />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* RIGHT (or Full): Live 1:1 Website Preview */}
              {viewMode !== "editor" && (
                <div className="min-w-0 xl:sticky xl:top-2">
                  <BlogWebsitePreview
                    title={title}
                    excerpt={excerpt}
                    contentHtml={effectiveContentHtml}
                    categoryName={activeCategoryName}
                    author={author}
                    authorBio={authorBio}
                    tags={parsedTags}
                    featuredImage={imagePreview}
                    featuredImageAlt={featuredImageAlt}
                    publishDate={editing?.published_at || editing?.createdAt}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : editing ? "Update Blog" : "Create Blog"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
