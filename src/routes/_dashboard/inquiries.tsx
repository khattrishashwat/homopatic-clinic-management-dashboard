import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Eye, MessageSquare, Search, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { PaginationControls } from "@/components/clinic/PaginationControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inquiriesApi, type ContactInquiryDto } from "@/services/adminApi";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_dashboard/inquiries")({
  component: InquiriesPage,
});

function InquiriesPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ContactInquiryDto | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<"new" | "contacted" | "resolved">("new");

  const inquiriesQuery = useQuery({
    queryKey: ["contact-inquiries", statusFilter, search, page],
    queryFn: () =>
      inquiriesApi.list({
        status: statusFilter === "all" ? undefined : statusFilter,
        search: search.trim() || undefined,
        page,
        limit: 15,
      }),
    refetchInterval: 20000,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status, adminNotes }: { id: string; status: "new" | "contacted" | "resolved"; adminNotes: string }) =>
      inquiriesApi.update(id, { status, adminNotes }),
    onSuccess: () => {
      toast.success("Inquiry updated");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["contact-inquiries"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update inquiry");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => inquiriesApi.delete(id),
    onSuccess: () => {
      toast.success("Inquiry deleted");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["contact-inquiries"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete inquiry");
    },
  });

  const inquiries = inquiriesQuery.data?.data || [];
  const pagination = inquiriesQuery.data?.pagination;
  const summary = inquiriesQuery.data?.summary || { total: 0, new: 0, contacted: 0, resolved: 0 };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Contact Inquiries</h1>
        <p className="text-sm text-muted-foreground">Track and follow up on inquiries submitted from the website contact form</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Inquiries</p><p className="text-2xl font-bold">{summary.total}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">New</p><p className="text-2xl font-bold text-amber-600">{summary.new}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Contacted</p><p className="text-2xl font-bold text-sky-600">{summary.contacted}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Resolved</p><p className="text-2xl font-bold text-emerald-600">{summary.resolved}</p></CardContent></Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, phone, email, or message..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex gap-2">
          {["all", "new", "contacted", "resolved"].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              className="capitalize text-xs"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  {["Name", "Contact", "Message", "Status", "Date", "Actions"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {inquiriesQuery.isLoading && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Loading inquiries...</td></tr>
                )}
                {inquiries.map((item) => (
                  <tr key={item._id} className="border-b hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{item.name}</td>
                    <td className="px-4 py-3 text-xs">
                      <div>{item.phone}</div>
                      {item.email && <div className="text-muted-foreground">{item.email}</div>}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-muted-foreground">{item.message}</td>
                    <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDate(item.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => {
                            setSelected(item);
                            setStatusDraft(item.status);
                            setNotesDraft(item.adminNotes || "");
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() => deleteMutation.mutate(item._id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!inquiriesQuery.isLoading && inquiries.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-40" />
                      No inquiries found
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
        pageSize={15}
        totalItems={pagination?.total ?? inquiries.length}
        totalPages={pagination?.pages}
        onPageChange={setPage}
        onPageSizeChange={() => setPage(1)}
        itemLabel="inquiries"
      />

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Inquiry from {selected?.name}</DialogTitle>
            <DialogDescription>{selected?.phone} {selected?.email ? `• ${selected.email}` : ""}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg bg-muted/40 p-3 border whitespace-pre-wrap">{selected.message}</div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Status</label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as any)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Follow-up Notes</label>
                <Textarea rows={3} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} placeholder="Add reception follow-up note..." />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
                <Button
                  disabled={updateMutation.isPending}
                  onClick={() => updateMutation.mutate({ id: selected._id, status: statusDraft, adminNotes: notesDraft })}
                >
                  {updateMutation.isPending ? "Saving..." : "Save Update"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
