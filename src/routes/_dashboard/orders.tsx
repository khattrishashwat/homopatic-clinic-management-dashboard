import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  Gift,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Truck,
  Download,
  Printer,
  UserCheck,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { PaginationControls } from "@/components/clinic/PaginationControls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  appointmentsApi,
  ordersApi,
  productsApi,
  type OrderDto,
  type PatientLookupDto,
} from "@/services/adminApi";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getAddressText,
  buildWhatsAppDispatchUrl,
  formatWhatsAppPhone,
} from "@/lib/format";

export const Route = createFileRoute("/_dashboard/orders")({
  component: OrdersPage,
});

const statusFilters = ["all", "pending", "processing", "shipped", "delivered", "cancelled"] as const;
const paymentFilters = ["all", "completed", "pending", "failed"] as const;

function OrdersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportOrders = async () => {
    try {
      setIsExporting(true);
      const res = await ordersApi.exportExcel({
        order_status: statusFilter === "all" ? undefined : statusFilter,
        payment_status: paymentFilter === "all" ? undefined : paymentFilter,
      });
      const downloadUrl = res?.data?.downloadUrl;
      if (downloadUrl) {
        window.open(downloadUrl, "_blank");
        toast.success(`Exported ${res?.data?.count ?? 0} orders to Excel`);
      } else {
        toast.error("Export did not return a download URL");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to export orders to Excel");
    } finally {
      setIsExporting(false);
    }
  };

  // Modals state
  const [viewingOrder, setViewingOrder] = useState<OrderDto | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<OrderDto | null>(null);
  const [isDispatching, setIsDispatching] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierName, setCourierName] = useState("");
  const [dispatchNotes, setDispatchNotes] = useState("");
  const [showFreeOrderDialog, setShowFreeOrderDialog] = useState(false);
  const [freePatientSearch, setFreePatientSearch] = useState("");
  const [debouncedFreePatientSearch, setDebouncedFreePatientSearch] = useState("");
  const [selectedFreePatient, setSelectedFreePatient] = useState<PatientLookupDto | null>(null);
  const [freeForm, setFreeForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    complimentaryReason: "Free Medicine Waiver",
    notes: "",
    order_status: "delivered" as "delivered" | "processing" | "shipped",
    street: "Clinic Counter Pickup",
    city: "",
    postal_code: "",
    whatsappOptIn: false,
  });
  const [freePickedProductId, setFreePickedProductId] = useState("");
  const [freePickedQty, setFreePickedQty] = useState("1");
  const [freeItems, setFreeItems] = useState<Array<{ productId: string; name: string; price: number; quantity: number }>>([]);

  useEffect(() => {
    const raw = freePatientSearch.trim();
    if (!showFreeOrderDialog || raw.length < 3) {
      setDebouncedFreePatientSearch("");
      return;
    }
    const t = setTimeout(() => setDebouncedFreePatientSearch(raw), 300);
    return () => clearTimeout(t);
  }, [freePatientSearch, showFreeOrderDialog]);

  const freePatientLookupQuery = useQuery({
    queryKey: ["free-order-patient-lookup", debouncedFreePatientSearch],
    enabled: showFreeOrderDialog && debouncedFreePatientSearch.length >= 3,
    queryFn: () => appointmentsApi.lookupPatient(debouncedFreePatientSearch),
  });

  const productsCatalogQuery = useQuery({
    queryKey: ["free-order-products-catalog"],
    enabled: showFreeOrderDialog,
    queryFn: () => productsApi.list({ limit: 200 }),
  });

  const createComplimentaryMutation = useMutation({
    mutationFn: () =>
      ordersApi.createComplimentary({
        patientId: selectedFreePatient?._id || undefined,
        customer_name: freeForm.customer_name.trim(),
        customer_phone: freeForm.customer_phone.trim(),
        customer_email: freeForm.customer_email.trim() || undefined,
        items: freeItems.map((it) => ({ productId: it.productId, quantity: it.quantity })),
        complimentaryReason: freeForm.complimentaryReason.trim() || undefined,
        notes: freeForm.notes.trim() || undefined,
        order_status: freeForm.order_status,
        shipping_address: {
          street: freeForm.street.trim() || "Clinic Counter Pickup",
          city: freeForm.city.trim() || undefined,
          postal_code: freeForm.postal_code.trim() || undefined,
          country: "India",
        },
        whatsappOptIn: freeForm.whatsappOptIn,
      }),
    onSuccess: (res: any) => {
      toast.success(res?.message || "Free medicine order created (₹0)");
      setShowFreeOrderDialog(false);
      setSelectedFreePatient(null);
      setFreePatientSearch("");
      setFreeItems([]);
      setFreeForm({
        customer_name: "",
        customer_phone: "",
        customer_email: "",
        complimentaryReason: "Free Medicine Waiver",
        notes: "",
        order_status: "delivered",
        street: "Clinic Counter Pickup",
        city: "",
        postal_code: "",
        whatsappOptIn: false,
      });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to issue free medicine order");
    },
  });

  const params = {
    search: search.trim() || undefined,
    order_status: statusFilter === "all" ? undefined : statusFilter,
    payment_status: paymentFilter === "all" ? undefined : paymentFilter,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    page,
    limit: pageSize,
  };

  const ordersQuery = useQuery({
    queryKey: ["orders", params],
    queryFn: () => ordersApi.list(params),
    refetchInterval: 15000,
  });

  const orders = ordersQuery.data?.data || [];
  const ordersPagination = ordersQuery.data?.pagination;

  // Delete Order Mutation
  const deleteMutation = useMutation({
    mutationFn: ({ id, force }: { id: string; force?: boolean }) => ordersApi.delete(id, force),
    onSuccess: (res) => {
      toast.success(res?.message || "Order permanently deleted from database");
      setOrderToDelete(null);
      if (viewingOrder && orderToDelete && viewingOrder._id === orderToDelete._id) {
        setViewingOrder(null);
      }
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete order");
    },
  });

  // Dispatch Order Mutation
  const dispatchMutation = useMutation({
    mutationFn: ({
      id,
      tracking_number,
      courier_name,
      notes,
    }: {
      id: string;
      tracking_number?: string;
      courier_name?: string;
      notes?: string;
    }) => ordersApi.dispatch(id, { tracking_number, courier_name, notes }),
    onSuccess: (res) => {
      toast.success(res?.message || "Order marked as dispatched successfully");
      setIsDispatching(false);
      setTrackingNumber("");
      setCourierName("");
      setDispatchNotes("");
      if (res?.data) {
        setViewingOrder(res.data);
      }
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to dispatch order");
    },
  });

  const handleOpenView = (order: OrderDto) => {
    setViewingOrder(order);
    setIsDispatching(false);
    setTrackingNumber(order.tracking_number || "");
    setCourierName(order.courier_name || "");
    setDispatchNotes("");
  };

  const handleConfirmDispatch = () => {
    if (!viewingOrder) return;
    dispatchMutation.mutate({
      id: viewingOrder._id,
      tracking_number: trackingNumber,
      courier_name: courierName,
      notes: dispatchNotes,
    });
  };

  const handleOpenWhatsApp = (order: OrderDto) => {
    const formattedAddress = getAddressText(order.shipping_address);
    const url = buildWhatsAppDispatchUrl({
      customerName: order.customer_name,
      orderNumber: order.order_number,
      orderDate: order.created_at,
      dispatchDate: order.dispatch_date || new Date(),
      shippingAddress: formattedAddress,
      trackingNumber: order.tracking_number,
      customerPhone: order.customer_phone,
    });

    if (!url) {
      toast.error("Customer WhatsApp phone number is unavailable or invalid.");
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
    toast.info("WhatsApp opened. Please click Send in WhatsApp to deliver the notification to the customer.");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Orders</h1>
          <p className="text-sm text-muted-foreground">Manage customer purchases, fulfillment, dispatch, and delivery notifications</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => setShowFreeOrderDialog(true)}
          >
            <Gift className="mr-1.5 h-4 w-4" />
            Issue Free Medicine (₹0)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportOrders}
            disabled={isExporting}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isExporting ? "Exporting..." : "Export to Excel"}
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by order #, customer name, phone, or email..."
                className="pl-9"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {statusFilters.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? "default" : "outline"}
                  onClick={() => { setStatusFilter(st); setPage(1); }}
                  className="capitalize text-xs h-9"
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium text-muted-foreground">Payment:</span>
              <div className="flex gap-1.5">
                {paymentFilters.map((pf) => (
                  <Button
                    key={pf}
                    size="sm"
                    variant={paymentFilter === pf ? "default" : "outline"}
                    onClick={() => { setPaymentFilter(pf); setPage(1); }}
                    className="capitalize text-xs h-8"
                  >
                    {pf === "completed" ? "Paid" : pf}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Date:</span>
              <Input
                type="date"
                className="h-8 w-32 text-xs"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                placeholder="From"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="date"
                className="h-8 w-32 text-xs"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                placeholder="To"
              />
              {(startDate || endDate || search || statusFilter !== "all" || paymentFilter !== "all") && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  title="Reset all filters"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setPaymentFilter("all");
                    setStartDate("");
                    setEndDate("");
                    setPage(1);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  {["Order #", "Customer", "Products", "Discount", "Total", "Status", "Payment", "Date", "Actions"].map(
                    (heading) => (
                      <th
                        key={heading}
                        className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap"
                      >
                        {heading}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {ordersQuery.isLoading && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
                      Loading orders...
                    </td>
                  </tr>
                )}
                {ordersQuery.isError && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium text-destructive">
                        {(ordersQuery.error as any)?.message || "Failed to load orders from server"}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3"
                        onClick={() => ordersQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </td>
                  </tr>
                )}
                {orders.map((order) => {
                  const orderItems = (order.items || []).filter(Boolean);
                  const orderDate = order.created_at || (order as any).createdAt;
                  const orderTotal = order.total ?? (order as any).totalAmount ?? 0;
                  return (
                    <tr key={order._id} className="border-b hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                        {order.order_number || order._id?.slice(-8)?.toUpperCase() || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{order.customer_name || "Customer"}</div>
                        {order.customer_phone && (
                          <div className="text-xs text-muted-foreground">{order.customer_phone}</div>
                        )}
                        {order.customer_email && (
                          <div className="text-[11px] text-muted-foreground">{order.customer_email}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">
                        {orderItems
                          .map((item: any) => item?.product?.name || item?.name || item?.productName || "Product")
                          .join(", ") || "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {order.coupon_code ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded w-fit">
                              {order.coupon_code}
                            </span>
                            {order.discount ? (
                              <span className="text-[11px] text-emerald-600 font-medium">
                                - {formatCurrency(order.discount)}
                              </span>
                            ) : null}
                          </div>
                        ) : order.discount ? (
                          <span className="text-xs text-emerald-600 font-medium">- {formatCurrency(order.discount)}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap text-foreground">
                        <div>{formatCurrency(orderTotal)}</div>
                        {(order.isComplimentary || orderTotal === 0) && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold">
                            FREE (₹0)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={order.order_status || "pending"} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={order.payment_status || "pending"} />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDate(orderDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs flex items-center gap-1 font-medium"
                            title="View Full Order Details"
                            onClick={() => handleOpenView(order)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            title="Permanently Delete Order"
                            disabled={deleteMutation.isPending}
                            onClick={() => setOrderToDelete(order)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
                      No orders found matching your filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <PaginationControls
        page={page}
        pageSize={pageSize}
        totalItems={ordersPagination?.total ?? orders.length}
        totalPages={ordersPagination?.pages}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
        itemLabel="orders"
      />

      {/* ====================================================== */}
      {/* 4 & 5. Order Details / View Modal with Dispatch & WhatsApp */}
      {/* ====================================================== */}
      <Dialog open={!!viewingOrder} onOpenChange={() => !dispatchMutation.isPending && setViewingOrder(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pr-4">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2">
                  <Package className="h-5 w-5 text-primary" />
                  Order #{viewingOrder?.order_number}
                </DialogTitle>
                <DialogDescription>
                  Placed on {viewingOrder?.created_at ? formatDateTime(viewingOrder.created_at) : "Recent"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {viewingOrder && (
            <div className="space-y-5 py-2">
              {/* Customer & Status Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/40 p-4 rounded-xl border border-border text-sm">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Customer Name</p>
                  <p className="font-semibold text-foreground mt-0.5">{viewingOrder.customer_name}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">WhatsApp / Phone</p>
                  <p className="font-semibold text-foreground mt-0.5">
                    {viewingOrder.customer_phone || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Customer Email</p>
                  <p className="font-medium text-foreground mt-0.5">{viewingOrder.customer_email || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Order Status</p>
                  <div className="mt-0.5">
                    <StatusBadge status={viewingOrder.order_status} />
                  </div>
                </div>
              </div>

              {/* Delivery Address */}
              <div className="rounded-xl border border-border p-4 bg-card text-sm space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-primary" /> Shipping Delivery Address
                </p>
                <div className="text-foreground pl-5.5 leading-relaxed">
                  <p className="font-medium">{viewingOrder.shipping_address?.street || "No street address provided"}</p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      viewingOrder.shipping_address?.city,
                      viewingOrder.shipping_address?.state,
                      viewingOrder.shipping_address?.postal_code,
                      viewingOrder.shipping_address?.country || "India",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </div>

              {/* Ordered Products Table */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="bg-muted/60 px-4 py-2.5 border-b border-border flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ordered Products ({viewingOrder.items?.length || 0})
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">Price × Qty</span>
                </div>
                <div className="divide-y divide-border text-sm">
                  {(viewingOrder.items || []).filter(Boolean).map((item: any, idx) => (
                    <div key={idx} className="p-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {item?.product?.image && (
                          <img
                            src={item.product.image}
                            alt={item.product?.name || "Product"}
                            className="h-10 w-10 rounded-md object-cover border border-border"
                          />
                        )}
                        <div>
                          <p className="font-medium text-foreground">
                            {item?.product?.name || item?.name || item?.productName || "Homoeopathic Medicine"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(item?.price || 0)} × {item?.quantity || 1}
                          </p>
                        </div>
                      </div>
                      <div className="font-semibold text-foreground">
                        {formatCurrency((item?.price || 0) * (item?.quantity || 1))}
                      </div>
                    </div>
                  ))}
                  {(!viewingOrder.items || viewingOrder.items.length === 0) && (
                    <div className="p-4 text-center text-xs text-muted-foreground">No products recorded</div>
                  )}
                </div>

                {/* Financial Totals */}
                <div className="bg-muted/30 p-4 border-t border-border space-y-1.5 text-sm">
                  <div className="flex justify-between text-muted-foreground text-xs">
                    <span>Subtotal</span>
                    <span>{formatCurrency(viewingOrder.subtotal || 0)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground text-xs">
                    <span>Shipping Charges</span>
                    <span>{formatCurrency(viewingOrder.shipping_cost || 0)}</span>
                  </div>
                  {viewingOrder.discount ? (
                    <div className="flex justify-between text-emerald-600 text-xs font-medium">
                      <span>Discount {viewingOrder.coupon_code ? `(${viewingOrder.coupon_code})` : ""}</span>
                      <span>- {formatCurrency(viewingOrder.discount)}</span>
                    </div>
                  ) : null}
                  {viewingOrder.tax ? (
                    <div className="flex justify-between text-muted-foreground text-xs">
                      <span>Tax</span>
                      <span>{formatCurrency(viewingOrder.tax)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-foreground font-bold pt-2 border-t border-border/80 text-base">
                    <span>Total Amount</span>
                    <span className="text-primary flex items-center gap-2">
                      {viewingOrder.isComplimentary && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          COMPLIMENTARY FREE
                        </span>
                      )}
                      {formatCurrency(viewingOrder.total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div className="rounded-xl border border-border p-4 bg-card text-sm space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-primary" /> Payment Information
                  </p>
                  <StatusBadge status={viewingOrder.payment_status} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                  <div>
                    <span className="text-muted-foreground">Method: </span>
                    <span className="font-medium text-foreground">
                      {typeof viewingOrder.payment === "object" && viewingOrder.payment?.payment_method
                        ? viewingOrder.payment.payment_method.toUpperCase()
                        : "Online Gateway (Razorpay)"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Payment ID: </span>
                    <span className="font-mono text-foreground">
                      {viewingOrder.razorpay_payment_id ||
                        (typeof viewingOrder.payment === "object" && viewingOrder.payment?.razorpay_payment_id) ||
                        "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Gateway Order ID: </span>
                    <span className="font-mono text-foreground">{viewingOrder.razorpay_order_id || "—"}</span>
                  </div>
                </div>
              </div>

              {/* ====================================================== */}
              {/* 5. Dispatch & Fulfillment Section */}
              {/* ====================================================== */}
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                    <Truck className="h-4 w-4 text-primary" /> Fulfillment & Dispatch
                  </p>
                  {viewingOrder.dispatch_date && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Dispatched
                    </span>
                  )}
                </div>

                {/* If already dispatched */}
                {viewingOrder.dispatch_date ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-background p-3 rounded-lg border border-border text-xs">
                      <div>
                        <span className="text-muted-foreground block">Dispatch Date:</span>
                        <span className="font-semibold text-foreground">
                          {formatDateTime(viewingOrder.dispatch_date)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Courier:</span>
                        <span className="font-semibold text-foreground">
                          {viewingOrder.courier_name || "Standard Courier"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Tracking Number:</span>
                        <span className="font-mono font-semibold text-primary">
                          {viewingOrder.tracking_number || "Available on request"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-xs text-muted-foreground">
                        Customer WhatsApp: <span className="font-medium text-foreground">{viewingOrder.customer_phone}</span>
                      </p>
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1.5"
                        onClick={() => handleOpenWhatsApp(viewingOrder)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send WhatsApp Dispatch Notification
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Not yet dispatched */
                  <div className="space-y-3">
                    {/* Eligibility check warning */}
                    {viewingOrder.payment_status !== "completed" && viewingOrder.payment_status !== "paid" ? (
                      <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                        <div>
                          <p className="font-semibold">Unconfirmed Payment Notice</p>
                          <p>
                            Payment status is currently <strong>'{viewingOrder.payment_status}'</strong>. Product fulfillment
                            rules require payment confirmation before dispatching.
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {isDispatching ? (
                      <div className="space-y-3 bg-background p-3.5 rounded-lg border border-border text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-medium text-foreground block mb-1">Tracking Number</label>
                            <Input
                              placeholder="e.g. DTDC123456789"
                              value={trackingNumber}
                              onChange={(e) => setTrackingNumber(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div>
                            <label className="font-medium text-foreground block mb-1">Courier Service</label>
                            <Input
                              placeholder="e.g. DTDC, Delhivery, Blue Dart, India Post"
                              value={courierName}
                              onChange={(e) => setCourierName(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="font-medium text-foreground block mb-1">Dispatch Notes (Optional)</label>
                          <Input
                            placeholder="Optional internal dispatch notes..."
                            value={dispatchNotes}
                            onChange={(e) => setDispatchNotes(e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            disabled={dispatchMutation.isPending}
                            onClick={() => setIsDispatching(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            className="h-8 text-xs bg-primary"
                            disabled={dispatchMutation.isPending}
                            onClick={handleConfirmDispatch}
                          >
                            {dispatchMutation.isPending ? "Dispatching..." : "Confirm & Save Dispatch"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-muted-foreground">
                          Order is ready for packing and dispatch. Update status to generate customer notifications.
                        </p>
                        <Button
                          size="sm"
                          className="bg-primary text-xs flex items-center gap-1.5"
                          disabled={
                            viewingOrder.order_status === "cancelled" ||
                            viewingOrder.order_status === "refunded" ||
                            (viewingOrder.payment_status !== "completed" && viewingOrder.payment_status !== "paid")
                          }
                          onClick={() => setIsDispatching(true)}
                        >
                          <Truck className="h-3.5 w-3.5" />
                          Dispatch Order
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex items-center justify-between pt-2 border-t border-border">
            <div className="flex items-center gap-2">
              {viewingOrder && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setOrderToDelete(viewingOrder)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete Order
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const itemsHtml = (viewingOrder.items || [])
                        .filter(Boolean)
                        .map(
                          (item: any) =>
                            `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${item?.product?.name || item?.name || "Homoeopathic Medicine"}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">${item?.quantity || 1}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">Rs. ${Number(item?.price || 0).toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">Rs. ${(Number(item?.price || 0) * Number(item?.quantity || 1)).toFixed(2)}</td></tr>`
                        )
                        .join("");
                      const win = window.open("", "_blank", "width=800,height=700");
                      if (!win) return;
                      win.document.write(`<!doctype html><html><head><title>Invoice ${viewingOrder.order_number}</title></head><body style="font-family:Arial,sans-serif;padding:32px;color:#111827;">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f766e;padding-bottom:16px;margin-bottom:20px;">
                          <div><h1 style="margin:0;color:#0f766e;font-size:22px;">MD's Homoeopathy Clinic</h1><p style="margin:4px 0 0;color:#4b5563;font-size:13px;">Order Invoice &amp; Packing Slip</p></div>
                          <div style="text-align:right;font-size:13px;"><strong>Order #:</strong> ${viewingOrder.order_number}<br/><strong>Date:</strong> ${formatDate(viewingOrder.created_at)}<br/><strong>Status:</strong> ${viewingOrder.order_status}</div>
                        </div>
                        <div style="margin-bottom:20px;font-size:13px;">
                          <strong>Bill / Ship To:</strong><br/>${viewingOrder.customer_name || "-"}<br/>${viewingOrder.customer_phone || ""} ${viewingOrder.customer_email ? `• ${viewingOrder.customer_email}` : ""}<br/>
                          ${[viewingOrder.shipping_address?.street, viewingOrder.shipping_address?.city, viewingOrder.shipping_address?.state, viewingOrder.shipping_address?.postal_code, viewingOrder.shipping_address?.country].filter(Boolean).join(", ")}
                        </div>
                        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
                          <thead><tr style="background:#f3f4f6;"><th style="padding:8px;text-align:left;">Item</th><th style="padding:8px;text-align:center;">Qty</th><th style="padding:8px;text-align:right;">Price</th><th style="padding:8px;text-align:right;">Amount</th></tr></thead>
                          <tbody>${itemsHtml}</tbody>
                        </table>
                        <div style="text-align:right;font-size:13px;line-height:1.7;">
                          <div>Subtotal: Rs. ${Number(viewingOrder.subtotal || 0).toFixed(2)}</div>
                          <div>Shipping: Rs. ${Number(viewingOrder.shipping_cost || 0).toFixed(2)}</div>
                          ${viewingOrder.discount ? `<div>${viewingOrder.isComplimentary ? "Complimentary Waiver" : `Discount (${viewingOrder.coupon_code || "Coupon"})`}: -Rs. ${Number(viewingOrder.discount).toFixed(2)}</div>` : ""}
                          <div style="font-size:16px;font-weight:bold;margin-top:6px;">${viewingOrder.isComplimentary ? "Complimentary Total Payable: Rs. 0.00 (FREE)" : `Total Paid: Rs. ${Number(viewingOrder.total || 0).toFixed(2)}`}</div>
                        </div>
                        <script>window.onload=function(){window.print();}</script>
                      </body></html>`);
                      win.document.close();
                    }}
                  >
                    <Printer className="mr-1 h-3.5 w-3.5" /> Print Invoice
                  </Button>
                </>
              )}
            </div>
            <Button size="sm" variant="outline" onClick={() => setViewingOrder(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====================================================== */}
      {/* 3. Order Permanent Delete Confirmation Modal */}
      {/* ====================================================== */}
      <Dialog
        open={!!orderToDelete}
        onOpenChange={() => !deleteMutation.isPending && setOrderToDelete(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Permanently Delete Order
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this order from the database? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {orderToDelete && (
            <div className="space-y-3 py-2 text-sm">
              <div className="rounded-lg bg-muted/60 p-3 space-y-1.5 border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Order #:</span>
                  <span className="font-mono font-semibold">{orderToDelete.order_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Customer:</span>
                  <span className="font-semibold">{orderToDelete.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total:</span>
                  <span className="font-semibold">{formatCurrency(orderToDelete.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Order Status:</span>
                  <StatusBadge status={orderToDelete.order_status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Status:</span>
                  <StatusBadge status={orderToDelete.payment_status} />
                </div>
              </div>

              {/* Safeguard note for paid or shipped orders */}
              {(orderToDelete.payment_status === "completed" ||
                orderToDelete.payment_status === "paid" ||
                ["shipped", "dispatched", "delivered"].includes(orderToDelete.order_status)) && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                  <p className="font-semibold flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" /> Financial Record Safeguard
                  </p>
                  <p>
                    This order has already been paid or fulfilled. Deletion will remove the order fulfillment entry,
                    while payment transactions and financial audit history in the database will be preserved.
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setOrderToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() =>
                orderToDelete &&
                deleteMutation.mutate({
                  id: orderToDelete._id,
                  force: true,
                })
              }
            >
              {deleteMutation.isPending ? "Deleting..." : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====================================================== */}
      {/* 4. Issue Free / Complimentary Medicine Modal (₹0) */}
      {/* ====================================================== */}
      <Dialog
        open={showFreeOrderDialog}
        onOpenChange={(open) => !open && !createComplimentaryMutation.isPending && setShowFreeOrderDialog(false)}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <Gift className="h-5 w-5" />
              Issue Free / Complimentary Medicine (₹0)
            </DialogTitle>
            <DialogDescription>
              Create a ₹0 medicine order for a clinic or camp patient without online payment. Medicine MRP is waived automatically as complimentary discount.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-3.5 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!freeForm.customer_name.trim() || !freeForm.customer_phone.trim()) {
                toast.error("Patient name and phone number are required");
                return;
              }
              if (freeItems.length === 0) {
                toast.error("Please add at least one medicine");
                return;
              }
              createComplimentaryMutation.mutate();
            }}
          >
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">
                Quick Find Existing Patient (optional)
              </label>
              <Input
                placeholder="Search by MD'sH ID, mobile, or patient name..."
                value={freePatientSearch}
                onChange={(e) => setFreePatientSearch(e.target.value)}
              />
              {debouncedFreePatientSearch.length >= 3 && (
                <div className="mt-1.5 rounded-lg border p-2 bg-muted/30 max-h-28 overflow-y-auto space-y-1 text-xs">
                  {freePatientLookupQuery.isFetching ? (
                    <p className="text-muted-foreground">Searching patients...</p>
                  ) : (freePatientLookupQuery.data || []).length > 0 ? (
                    (freePatientLookupQuery.data || []).map((match) => (
                      <button
                        key={match._id}
                        type="button"
                        onClick={() => {
                          setSelectedFreePatient(match);
                          setFreeForm((prev) => ({
                            ...prev,
                            customer_name: match.name || prev.customer_name,
                            customer_phone: match.phone || prev.customer_phone,
                            customer_email: match.email || prev.customer_email,
                            city: match.city || prev.city,
                          }));
                        }}
                        className="w-full text-left px-2 py-1 rounded hover:bg-muted flex items-center justify-between"
                      >
                        <span>
                          <strong>{match.name}</strong> ({match.patientId}) • {match.phone}
                        </span>
                        <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                          <UserCheck className="h-3 w-3" /> Select
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="text-muted-foreground">No matching clinic patient — enter details below</p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Patient Name *</label>
                <Input
                  required
                  placeholder="Full name"
                  value={freeForm.customer_name}
                  onChange={(e) => setFreeForm({ ...freeForm, customer_name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Mobile Number *</label>
                <Input
                  required
                  placeholder="10-digit mobile"
                  value={freeForm.customer_phone}
                  onChange={(e) => setFreeForm({ ...freeForm, customer_phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Email (optional)</label>
                <Input
                  type="email"
                  placeholder="Optional email"
                  value={freeForm.customer_email}
                  onChange={(e) => setFreeForm({ ...freeForm, customer_email: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Fulfillment Status</label>
                <select
                  value={freeForm.order_status}
                  onChange={(e) =>
                    setFreeForm({
                      ...freeForm,
                      order_status: e.target.value as "delivered" | "processing" | "shipped",
                    })
                  }
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="delivered">Delivered / Handed at Counter</option>
                  <option value="processing">Processing (Pack for Dispatch)</option>
                  <option value="shipped">Shipped / Dispatched</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg border p-3 bg-muted/20 space-y-2.5">
              <label className="text-xs font-semibold text-muted-foreground block">Select Free Medicines *</label>
              <div className="flex flex-wrap gap-2">
                <select
                  value={freePickedProductId}
                  onChange={(e) => setFreePickedProductId(e.target.value)}
                  className="flex-1 min-w-[180px] h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">-- Choose medicine / product --</option>
                  {(productsCatalogQuery.data?.data || []).map((prod) => (
                    <option key={prod._id} value={prod._id}>
                      {prod.name} (MRP {formatCurrency(prod.price)})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  className="w-16 h-9 text-xs"
                  value={freePickedQty}
                  onChange={(e) => setFreePickedQty(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() => {
                    if (!freePickedProductId) return;
                    const found = (productsCatalogQuery.data?.data || []).find((p) => p._id === freePickedProductId);
                    if (!found) return;
                    const qty = Math.max(1, Number(freePickedQty) || 1);
                    setFreeItems((prev) => {
                      const existingIdx = prev.findIndex((i) => i.productId === found._id);
                      if (existingIdx >= 0) {
                        const copy = [...prev];
                        copy[existingIdx] = { ...copy[existingIdx], quantity: copy[existingIdx].quantity + qty };
                        return copy;
                      }
                      return [
                        ...prev,
                        { productId: found._id, name: found.name, price: Number(found.price || 0), quantity: qty },
                      ];
                    });
                    setFreePickedProductId("");
                    setFreePickedQty("1");
                  }}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add
                </Button>
              </div>

              {freeItems.length > 0 && (
                <div className="divide-y rounded-md border bg-background text-xs">
                  {freeItems.map((it) => (
                    <div key={it.productId} className="px-2.5 py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-medium text-foreground">{it.name}</span>
                        <span className="text-muted-foreground ml-2">
                          × {it.quantity} (Value: {formatCurrency(it.price * it.quantity)})
                        </span>
                      </div>
                      <button
                        type="button"
                        className="text-destructive hover:underline"
                        onClick={() => setFreeItems((prev) => prev.filter((p) => p.productId !== it.productId))}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="px-2.5 py-2 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-300">
                    <span>Complimentary Waiver (100% Free)</span>
                    <span>Payable: ₹0</span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Reason for Free Medicine</label>
                <Input
                  placeholder="e.g., Charitable Camp, Follow-up Waiver"
                  value={freeForm.complimentaryReason}
                  onChange={(e) => setFreeForm({ ...freeForm, complimentaryReason: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Address / Pickup Location</label>
                <Input
                  placeholder="Clinic Counter Pickup or full address"
                  value={freeForm.street}
                  onChange={(e) => setFreeForm({ ...freeForm, street: e.target.value })}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={freeForm.whatsappOptIn}
                onChange={(e) => setFreeForm({ ...freeForm, whatsappOptIn: e.target.checked })}
                className="h-4 w-4 rounded border-input"
              />
              <span>Send WhatsApp order confirmation to patient</span>
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={createComplimentaryMutation.isPending}
                onClick={() => setShowFreeOrderDialog(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={createComplimentaryMutation.isPending || freeItems.length === 0}
              >
                {createComplimentaryMutation.isPending ? "Issuing..." : "Issue Free Medicine (₹0)"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

