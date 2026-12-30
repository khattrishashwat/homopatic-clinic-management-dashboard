import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState, useRef } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Edit,
  Package,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
  Image as ImageIcon,
  Download,
  Video,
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
import { productsApi, categoriesApi, type CategoryDto, type ProductDto } from "@/services/adminApi";
import { formatCurrency } from "@/lib/format";
import { getAssetUrl } from "@/utils/httpsclient";

export const Route = createFileRoute("/_dashboard/products")({
  component: ProductsPage,
});

const getCategoryName = (category?: string | CategoryDto) =>
  typeof category === "object" && category ? category.name : "Uncategorized";

const getCategoryId = (category?: string | CategoryDto) =>
  typeof category === "object" && category ? category._id : category || "";

function ProductsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ProductDto | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [mainImageFile, setMainImageFile] = useState<File | null>(null);
  const [mainImagePreview, setMainImagePreview] = useState<string | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [activeTab, setActiveTab] = useState("basic");
  const mainImageInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: () => productsApi.list({ limit: 100 }),
  });
  const allProducts = productsQuery.data?.data || [];
  const lowStockCount = allProducts.filter((p) => (p.stock || 0) <= 5).length;
  const outOfStockCount = allProducts.filter((p) => (p.stock || 0) <= 0 || p.in_stock === false).length;
  const products = allProducts.filter((p) => {
    if (stockFilter === "low") return (p.stock || 0) <= 5;
    if (stockFilter === "out") return (p.stock || 0) <= 0 || p.in_stock === false;
    return true;
  });

  // Fetch categories for dropdown
  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => categoriesApi.list(),
  });
  const categories = (categoriesData?.data || []).filter((c: CategoryDto) => c.type === "product" || c.type === "both" || !c.type);

  const saveMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const productFormData = new FormData();

      // Basic fields
      productFormData.append("name", String(formData.get("name") || ""));
      productFormData.append("description", String(formData.get("description") || ""));
      productFormData.append("whyWeChooseThis", String(formData.get("whyWeChooseThis") || ""));
      productFormData.append("why_we_choose_this", String(formData.get("whyWeChooseThis") || ""));
      productFormData.append("price", String(Number(formData.get("price") || 0)));

      const comparePrice = formData.get("compare_price");
      if (comparePrice !== null && comparePrice !== "" && Number(comparePrice) > 0) {
        productFormData.append("compare_price", String(Number(comparePrice)));
      } else {
        productFormData.append("compare_price", "");
      }

      productFormData.append("stock", String(Number(formData.get("stock") || 0)));

      const sku = formData.get("sku");
      if (sku !== null && String(sku).trim() !== "") {
        productFormData.append("sku", String(sku).trim());
      } else {
        productFormData.append("sku", "");
      }

      const category = formData.get("category");
      if (category !== null && String(category).trim() !== "" && String(category) !== "undefined") {
        productFormData.append("category", String(category).trim());
      } else {
        productFormData.append("category", "");
      }

      // Attributes
      const whyWeChooseThis = String(formData.get("whyWeChooseThis") || "");
      const existingAttributes = editing?.attributes || {};
      const attributes = {
        ...existingAttributes,
        whyWeChooseThis,
      };
      productFormData.append("attributes", JSON.stringify(attributes));

      // Status & Visibility
      const activeRaw = formData.get("active");
      const isActive =
        activeRaw === "true" ||
        activeRaw === "on" ||
        (activeRaw === null ? (editing ? editing.active !== false : true) : false);
      productFormData.append("active", isActive ? "true" : "false");

      const featuredRaw = formData.get("featured");
      const isFeatured = featuredRaw === "on" || featuredRaw === "true";
      productFormData.append("featured", isFeatured ? "true" : "false");

      const recommendedRaw = formData.get("recommended");
      const isRecommended = recommendedRaw === "on" || recommendedRaw === "true";
      productFormData.append("recommended", isRecommended ? "true" : "false");

      // Images
      if (mainImageFile) {
        productFormData.append("image", mainImageFile);
      }
      if (galleryFiles.length > 0) {
        galleryFiles.forEach((file) => {
          productFormData.append("gallery", file);
        });
      }

      // Video
      if (videoFile) {
        productFormData.append("video", videoFile);
      }

      if (editing) {
        return productsApi.update(editing._id, productFormData);
      } else {
        return productsApi.create(productFormData);
      }
    },
    onSuccess: () => {
      toast.success(editing ? "Product updated" : "Product created");
      setShowForm(false);
      setEditing(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to save product");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return productsApi.delete(id);
    },
    onSuccess: () => {
      toast.success("Product deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to delete product");
    },
  });

  const resetForm = () => {
    setMainImageFile(null);
    setMainImagePreview(null);
    setGalleryFiles([]);
    setGalleryPreviews([]);
    setVideoFile(null);
    setVideoPreview(null);
    setActiveTab("basic");
  };

  const openForm = (product?: ProductDto) => {
    if (product) {
      setEditing(product);
      setMainImagePreview(getAssetUrl(product.image));
      setVideoPreview(product.video_url ? getAssetUrl(product.video_url) : null);
    } else {
      setEditing(null);
      setMainImagePreview(null);
      setVideoPreview(null);
    }
    setShowForm(true);
    setGalleryFiles([]);
    setGalleryPreviews([]);
    setVideoFile(null);
  };

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        toast.error("Video size should be less than 50MB");
        return;
      }
      setVideoFile(file);
      const url = URL.createObjectURL(file);
      setVideoPreview(url);
    }
  };

  const removeVideo = () => {
    setVideoFile(null);
    setVideoPreview(null);
    if (videoInputRef.current) {
      videoInputRef.current.value = "";
    }
  };

  const handleExportProducts = async () => {
    try {
      setIsExporting(true);
      const res = await productsApi.exportExcel();
      const downloadUrl = res?.data?.downloadUrl;
      if (downloadUrl) {
        window.open(downloadUrl, "_blank");
        toast.success(`Exported ${res?.data?.count ?? 0} products to Excel`);
      } else {
        toast.error("Export did not return a download URL");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to export products to Excel");
    } finally {
      setIsExporting(false);
    }
  };

  const handleMainImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setMainImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setMainImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGallerySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const newFiles = [...galleryFiles, ...files].slice(0, 10);
      setGalleryFiles(newFiles);

      const readers = files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          })
      );
      Promise.all(readers).then((newPreviews) => {
        setGalleryPreviews((prev) => [...prev, ...newPreviews].slice(0, 10));
      });
    }
  };

  const removeMainImage = () => {
    setMainImageFile(null);
    setMainImagePreview(null);
    if (mainImageInputRef.current) mainImageInputRef.current.value = "";
  };

  const removeGalleryImage = (index: number) => {
    setGalleryFiles((prev) => prev.filter((_, i) => i !== index));
    setGalleryPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveMutation.mutate(new FormData(event.currentTarget));
  };

  const handleDelete = (productId: string, productName: string) => {
    if (confirm(`Are you sure you want to delete "${productName}"? This action cannot be undone.`)) {
      deleteMutation.mutate(productId);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-sm text-muted-foreground">Manage clinic products and packages</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportProducts}
            disabled={isExporting}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isExporting ? "Exporting..." : "Export to Excel"}
          </Button>
          <Button size="sm" onClick={() => openForm()}>
            <Plus className="mr-1 h-4 w-4" /> Add Product
          </Button>
        </div>
      </div>

      {productsQuery.isLoading && (
        <div className="flex justify-center py-8">
          <p className="text-sm text-muted-foreground">Loading products...</p>
        </div>
      )}

      {!productsQuery.isLoading && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={stockFilter === "all" ? "default" : "outline"} className="text-xs" onClick={() => setStockFilter("all")}>
            All Products ({allProducts.length})
          </Button>
          <Button size="sm" variant={stockFilter === "low" ? "default" : "outline"} className="text-xs" onClick={() => setStockFilter("low")}>
            Low Stock ≤ 5 ({lowStockCount})
          </Button>
          <Button size="sm" variant={stockFilter === "out" ? "default" : "outline"} className="text-xs" onClick={() => setStockFilter("out")}>
            Out of Stock ({outOfStockCount})
          </Button>
        </div>
      )}

      {!productsQuery.isLoading && products.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Package className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No products yet</h3>
          <p className="text-sm text-muted-foreground">Get started by adding your first product</p>
          <Button className="mt-4" onClick={() => openForm()}>
            <Plus className="mr-1 h-4 w-4" /> Add Product
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <Card key={product._id} className="transition-shadow hover:shadow-md">
            <CardContent className="p-5">
              {product.image ? (
                <div className="relative mb-3 h-40 w-full overflow-hidden rounded-lg bg-gray-100">
                  <img
                    src={getAssetUrl(product.image)}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute top-2 right-2 flex flex-wrap gap-1 justify-end">
                    {product.featured && (
                      <span className="rounded-full bg-amber-500 text-white text-[10px] font-semibold px-2 py-0.5 shadow">
                        Featured
                      </span>
                    )}
                    {product.recommended && (
                      <span className="rounded-full bg-emerald-600 text-white text-[10px] font-semibold px-2 py-0.5 shadow">
                        Recommended
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mb-3 flex items-start justify-between">
                  <div className="rounded-xl bg-primary/10 p-2.5">
                    <Package className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex items-center gap-1">
                    {product.featured && <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />}
                    {product.recommended && (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold px-2 py-0.5">
                        Recommended
                      </span>
                    )}
                  </div>
                </div>
              )}

              <h3 className="font-semibold text-foreground line-clamp-2">{product.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                <span>{getCategoryName(product.category)} · Stock: {product.stock || 0}</span>
                {(product.stock || 0) <= 0 || product.in_stock === false ? (
                  <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-semibold">Out of Stock</span>
                ) : (product.stock || 0) <= 5 ? (
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold">Low Stock</span>
                ) : null}
              </p>

              {product.description && (
                <p className="mt-2 text-xs text-muted-foreground line-clamp-2 whitespace-pre-line">
                  {product.description}
                </p>
              )}

              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-lg font-bold text-primary">{formatCurrency(product.price)}</span>
                {product.compare_price && product.compare_price > product.price && (
                  <span className="text-sm text-muted-foreground line-through">
                    {formatCurrency(product.compare_price)}
                  </span>
                )}
              </div>

              {product.video_url && (
                <div className="mt-2.5 overflow-hidden rounded-lg border bg-black/5">
                  <video
                    src={getAssetUrl(product.video_url)}
                    controls
                    preload="metadata"
                    className="max-h-36 w-full rounded object-contain bg-black"
                  />
                </div>
              )}

              <div className="mt-3 flex justify-end gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => openForm(product)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => handleDelete(product._id, product.name)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) {
          setEditing(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Product" : "Add Product"}</DialogTitle>
            <DialogDescription>
              Fill in the product details
            </DialogDescription>
          </DialogHeader>

          <form key={editing?._id || "new"} className="space-y-6" onSubmit={handleSubmit}>
            {/* Tab Navigation */}
            <div className="flex border-b">
              {["basic", "advanced"].map((tab) => (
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

            {/* Basic Info Tab */}
            <div className={activeTab === "basic" ? "space-y-4" : "hidden"}>
                {/* Main Image */}
                <div className="space-y-2">
                  <Label>Product Image *</Label>
                  {mainImagePreview ? (
                    <div className="relative">
                      <img
                        src={mainImagePreview}
                        alt="Preview"
                        className="h-48 w-full rounded-lg object-cover border"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="destructive"
                        className="absolute right-2 top-2 h-6 w-6"
                        onClick={removeMainImage}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div
                      className="flex h-32 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 hover:border-primary transition-colors"
                      onClick={() => mainImageInputRef.current?.click()}
                    >
                      <Upload className="mb-2 h-8 w-8 text-gray-400" />
                      <p className="text-sm text-gray-500">Click to upload main image</p>
                      <p className="text-xs text-gray-400">PNG, JPG up to 5MB</p>
                    </div>
                  )}
                  <input
                    ref={mainImageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleMainImageSelect}
                    className="hidden"
                  />
                </div>

                {/* Gallery Images */}
                <div className="space-y-2">
                  <Label>Gallery Images (max 10)</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {galleryPreviews.map((preview, i) => (
                      <div key={i} className="relative">
                        <img
                          src={preview}
                          alt={`Gallery ${i + 1}`}
                          className="h-20 w-full rounded object-cover"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="absolute right-1 top-1 h-5 w-5"
                          onClick={() => removeGalleryImage(i)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                    {galleryPreviews.length < 10 && (
                      <div
                        className="flex h-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 hover:border-primary"
                        onClick={() => galleryInputRef.current?.click()}
                      >
                        <ImageIcon className="h-6 w-6 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleGallerySelect}
                    className="hidden"
                  />
                </div>

                {/* Product Video (S3) */}
                <div className="space-y-2">
                  <Label>Product Video (MP4 / WebM up to 50MB)</Label>
                  {videoPreview ? (
                    <div className="relative rounded-lg overflow-hidden border bg-black/5 p-2">
                      <video
                        src={videoPreview}
                        controls
                        className="max-h-48 w-full rounded object-contain bg-black"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="destructive"
                        className="absolute right-3 top-3 h-6 w-6"
                        onClick={removeVideo}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div
                      className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 hover:border-primary transition-colors"
                      onClick={() => videoInputRef.current?.click()}
                    >
                      <Video className="mb-1 h-6 w-6 text-gray-400" />
                      <p className="text-sm text-gray-500">Click to upload product video</p>
                      <p className="text-xs text-gray-400">MP4, WebM, MOV</p>
                    </div>
                  )}
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleVideoSelect}
                    className="hidden"
                  />
                </div>

                {/* Product Name */}
                <div className="space-y-2">
                  <Label htmlFor="name">Product Name *</Label>
                  <Input
                    id="name"
                    name="name"
                    required
                    placeholder="e.g., Vitamin C Serum"
                    defaultValue={editing?.name}
                  />
                </div>

                {/* Category & SKU */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select name="category" defaultValue={getCategoryId(editing?.category)}>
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
                  <div className="space-y-2">
                    <Label htmlFor="sku">SKU (Stock Keeping Unit)</Label>
                    <Input
                      id="sku"
                      name="sku"
                      placeholder="e.g., SKU-001"
                      defaultValue={editing?.sku}
                    />
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="description">Full Description</Label>
                    <span className="text-xs text-muted-foreground">Markdown / Plain text supported</span>
                  </div>
                  <Textarea
                    id="description"
                    name="description"
                    placeholder={`# Product Name\n\nProduct introduction...\n\n## Benefits of Product\n- Benefit one\n- Benefit two\n\n## Directions for Use\nSpray directly onto the scalp...\n\n## Caution While Using Product\n- For external use only\n- Avoid contact with eyes\n\n## Note\nThis product is not edible...`}
                    defaultValue={editing?.description || ""}
                    rows={8}
                    className="font-mono text-xs md:text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Use Markdown headings (<code>#</code>, <code>##</code>), bold (<code>**text**</code>), and lists (<code>- item</code>).
                  </p>
                </div>

                {/* Why We Choose This */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="whyWeChooseThis">Why We Choose This</Label>
                    <span className="text-xs text-muted-foreground">Checklist card content</span>
                  </div>
                  <Textarea
                    id="whyWeChooseThis"
                    name="whyWeChooseThis"
                    placeholder={`- Carefully selected homoeopathic ingredients\n- Supports a healthy scalp environment\n- Helps maintain healthier-looking hair\n- Suitable for regular scalp-care routine\n- Easy to use as part of daily scalp care`}
                    defaultValue={editing?.whyWeChooseThis || ""}
                    rows={5}
                    className="font-mono text-xs md:text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter one reason per line (with or without <code>-</code> bullet points). Displayed as a dedicated checklist card.
                  </p>
                </div>

                {/* Pricing */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="price">Price (INR) *</Label>
                    <Input
                      id="price"
                      name="price"
                      required
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      defaultValue={editing?.price}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="compare_price">MRP / Compare Price</Label>
                    <Input
                      id="compare_price"
                      name="compare_price"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      defaultValue={editing?.compare_price}
                    />
                  </div>
                </div>

                {/* Stock */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="stock">Stock Quantity</Label>
                    <Input
                      id="stock"
                      name="stock"
                      type="number"
                      placeholder="0"
                      defaultValue={editing?.stock || 0}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="active">Status</Label>
                    <Select name="active" defaultValue={editing?.active !== false ? "true" : "false"}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">Active</SelectItem>
                        <SelectItem value="false">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

            {/* Advanced Tab */}
            <div className={activeTab === "advanced" ? "space-y-4" : "hidden"}>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label htmlFor="featured" className="text-base">Featured Product</Label>
                  <p className="text-sm text-muted-foreground">
                    Showcase on homepage or featured sections
                  </p>
                </div>
                <Switch
                  name="featured"
                  defaultChecked={editing?.featured}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label htmlFor="recommended" className="text-base">Recommended Product</Label>
                  <p className="text-sm text-muted-foreground">
                    Display under &quot;Recommended Products&quot; on website Home page
                  </p>
                </div>
                <Switch
                  name="recommended"
                  defaultChecked={editing?.recommended}
                />
              </div>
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
                {saveMutation.isPending ? "Saving..." : editing ? "Update Product" : "Create Product"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
