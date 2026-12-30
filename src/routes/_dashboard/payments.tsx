import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Clock, Eye, IndianRupee, RotateCcw, Search, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { PaginationControls } from "@/components/clinic/PaginationControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { paymentsApi, type PaymentDto } from "@/services/adminApi";
import { formatCurrency, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_dashboard/payments")({
  component: PaymentsPage,
});

function PaymentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<PaymentDto | null>(null);
  const [refundTarget, setRefundTarget] = useState<PaymentDto | null>(null);
  const [refundReason, setRefundReason] = useState("");

  const paymentsQuery = useQuery({
    queryKey: ["payments", statusFilter, methodFilter, search, page, pageSize],
    queryFn: () =>
      paymentsApi.list({
        status: statusFilter === "all" ? undefined : statusFilter,
        payment_method: methodFilter === "all" ? undefined : methodFilter,
        search: search.trim() || undefined,
        page,
        limit: pageSize,
      }),
    refetchInterval: 15000,
  });

  const refundMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => paymentsApi.refund(id, reason),
    onSuccess: () => {
      toast.success("Payment refunded successfully");
      setRefundTarget(null);
      setRefundReason("");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to process refund");
    },
  });

  const payments = paymentsQuery.data?.data || [];
  const paymentsPagination = paymentsQuery.data?.pagination;
  const summary = paymentsQuery.data?.summary;
  const filtered = payments;
  const totalRevenue =
    summary?.totalRevenue !== undefined
      ? summary.totalRevenue
      : payments.filter((payment) => payment.status === "captured").reduce((sum, payment) => sum + payment.amount, 0);
  const pendingDues =
    summary?.pendingDues !== undefined
      ? summary.pendingDues
      : payments.filter((payment) => payment.status === "pending" || payment.status === "created").reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <h1 className="text-2xl font-bold">Payments</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Summary icon={IndianRupee} label="Total Revenue" value={formatCurrency(totalRevenue)} />
        <Summary icon={Clock} label="Pending Dues" value={formatCurrency(pendingDues)} />
        <Summary icon={TrendingUp} label="Transactions" value={String(paymentsPagination?.total ?? payments.length)} />
      </div>
      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search payments by patient, description, or ID..." className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {["all", "captured", "pending", "failed", "refunded"].map((status) => (
              <Button key={status} size="sm" variant={statusFilter === status ? "default" : "outline"} onClick={() => { setStatusFilter(status); setPage(1); }} className="capitalize text-xs">{status}</Button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground mr-1">Payment Mode:</span>
          {["all", "cash", "upi", "card", "online", "offline"].map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={methodFilter === mode ? "default" : "outline"}
              onClick={() => { setMethodFilter(mode); setPage(1); }}
              className="capitalize text-xs h-7"
            >
              {mode}
            </Button>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{["ID", "Patient", "Amount", "Date", "Mode", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>)}</tr></thead>
              <tbody>
                {paymentsQuery.isLoading && <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">Loading payments...</td></tr>}
                {filtered.map((payment) => (
                  <tr key={payment._id} className="border-b transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs">{payment._id.slice(-8)}</td>
                    <td className="px-4 py-3 font-medium">{payment.customer_name || payment.patient?.name || (payment as any).order?.customer_name || "-"}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(payment.amount)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(payment.created_at)}</td>
                    <td className="px-4 py-3"><StatusBadge status={payment.payment_method || "online"} /></td>
                    <td className="px-4 py-3"><StatusBadge status={payment.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" title="View Details" onClick={() => setSelected(payment)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {payment.status === "captured" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-amber-600 hover:bg-amber-50"
                            title="Issue Refund"
                            onClick={() => {
                              setRefundReason("");
                              setRefundTarget(payment);
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!paymentsQuery.isLoading && filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No payments found</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      <PaginationControls
        page={page}
        pageSize={pageSize}
        totalItems={paymentsPagination?.total ?? filtered.length}
        totalPages={paymentsPagination?.pages}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
        itemLabel="payments"
      />
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Transaction Details</DialogTitle><DialogDescription>{selected?._id}</DialogDescription></DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-muted-foreground">Patient</p><p className="font-medium">{selected.customer_name || selected.patient?.name || (selected as any).order?.customer_name || "-"}</p></div>
                <div><p className="text-muted-foreground">Amount</p><p className="text-lg font-bold">{formatCurrency(selected.amount)}</p></div>
                <div><p className="text-muted-foreground">Date</p><p className="font-medium">{formatDate(selected.created_at)}</p></div>
                <div><p className="text-muted-foreground">Mode</p><StatusBadge status={selected.payment_method || "online"} /></div>
                <div><p className="text-muted-foreground">Status</p><StatusBadge status={selected.status} /></div>
                <div><p className="text-muted-foreground">Description</p><p className="font-medium">{selected.description || "-"}</p></div>
              </div>
              {selected.status === "captured" && (
                <DialogFooter>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-amber-700 border-amber-300 hover:bg-amber-50"
                    onClick={() => {
                      setRefundReason("");
                      setRefundTarget(selected);
                    }}
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Issue Refund
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!refundTarget} onOpenChange={(open) => !open && !refundMutation.isPending && setRefundTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-700 flex items-center gap-2">
              <RotateCcw className="h-5 w-5" />
              Confirm Payment Refund
            </DialogTitle>
            <DialogDescription>
              This will mark {formatCurrency(refundTarget?.amount || 0)} as refunded (and trigger Razorpay refund for online gateway payments).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Refund Reason (Optional)</label>
              <Textarea
                rows={2}
                placeholder="e.g., Appointment cancelled by patient"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={refundMutation.isPending} onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={refundMutation.isPending}
              onClick={() => refundTarget && refundMutation.mutate({ id: refundTarget._id, reason: refundReason.trim() || undefined })}
            >
              {refundMutation.isPending ? "Refunding..." : "Confirm Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

function Summary({ icon: Icon, label, value }: { icon: typeof IndianRupee; label: string; value: string }) {
  return <Card><CardContent className="flex items-center gap-4 p-5"><div className="rounded-xl bg-primary/10 p-3"><Icon className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold">{value}</p></div></CardContent></Card>;
}
