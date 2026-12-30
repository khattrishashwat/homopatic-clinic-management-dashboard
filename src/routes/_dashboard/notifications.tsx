import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "framer-motion";
import { Send, Bell, CheckCircle, RefreshCw, Eye, Trash2, MessageSquareText, Search, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { PaginationControls } from "@/components/clinic/PaginationControls";
import { notificationsApi, type NotificationDto, type WhatsAppLogDto } from "@/services/adminApi";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_dashboard/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"inapp" | "whatsapp">("inapp");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<NotificationDto | null>(null);
  const [selectedWaLog, setSelectedWaLog] = useState<WhatsAppLogDto | null>(null);
  const [waStatusFilter, setWaStatusFilter] = useState("all");
  const [waSearch, setWaSearch] = useState("");
  const [waPage, setWaPage] = useState(1);
  const [isSending, setIsSending] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    message: "",
    type: "general",
  });

  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list({ limit: 100 }),
  });
  const notifications = notificationsQuery.data?.data || [];

  const waLogsQuery = useQuery({
    queryKey: ["whatsapp-logs", waStatusFilter, waSearch, waPage],
    enabled: activeTab === "whatsapp",
    queryFn: () =>
      notificationsApi.listWhatsAppLogs({
        status: waStatusFilter === "all" ? undefined : waStatusFilter,
        search: waSearch.trim() || undefined,
        page: waPage,
        limit: 20,
      }),
    refetchInterval: activeTab === "whatsapp" ? 15000 : false,
  });
  const waLogs = waLogsQuery.data?.data || [];
  const waPagination = waLogsQuery.data?.pagination;
  const waSummary = waLogsQuery.data?.summary || { total: 0, sent: 0, delivered: 0, read: 0, failed: 0, skipped: 0 };

  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      toast.success("Notification marked as read");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to mark as read");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => notificationsApi.delete(id),
    onSuccess: () => {
      toast.success("Notification deleted");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to delete notification");
    },
  });

  const retryWaMutation = useMutation({
    mutationFn: async (id: string) => notificationsApi.retryWhatsAppLog(id),
    onSuccess: () => {
      toast.success("WhatsApp message resent successfully");
      setSelectedWaLog(null);
      queryClient.invalidateQueries({ queryKey: ["whatsapp-logs"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to retry WhatsApp message");
      queryClient.invalidateQueries({ queryKey: ["whatsapp-logs"] });
    },
  });

  const manualSendMutation = useMutation({
    mutationFn: async (data: typeof formData) => notificationsApi.create(data),
    onSuccess: () => {
      toast.success("Notification created successfully");
      setShowCreateDialog(false);
      setFormData({ title: "", message: "", type: "general" });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to create notification");
    },
  });

  const handleManualSend = (e: React.FormEvent) => {
    e.preventDefault();
    manualSendMutation.mutate(formData);
  };

  const handleMarkAsRead = (id: string) => {
    markAsReadMutation.mutate(id);
  };

  const handleRefresh = () => {
    setIsSending(true);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["whatsapp-logs"] });
    setTimeout(() => {
      setIsSending(false);
      toast.success("Refreshed");
    }, 500);
  };

  const handleViewDetails = (notification: NotificationDto) => {
    setSelectedNotification(notification);
    if (!notification.read) {
      handleMarkAsRead(notification._id);
    }
  };

  const getNotificationTypeColor = (type: string) => {
    switch (type) {
      case "appointment":
        return "text-emerald-700 bg-emerald-50";
      case "order":
        return "text-sky-700 bg-sky-50";
      case "payment":
        return "text-amber-700 bg-amber-50";
      default:
        return "text-blue-600 bg-blue-50";
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notifications &amp; WhatsApp Logs</h1>
          <p className="text-sm text-muted-foreground">Manage admin notifications and monitor Meta WhatsApp delivery logs</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={isSending}
          >
            <RefreshCw className={`mr-1 h-4 w-4 ${isSending ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setFormData({ title: "", message: "", type: "general" });
              setShowCreateDialog(true);
            }}
          >
            <Send className="mr-1 h-4 w-4" />
            New Notification
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("inapp")}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
            activeTab === "inapp"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bell className="h-4 w-4" /> In-App Notifications
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("whatsapp")}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
            activeTab === "whatsapp"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <MessageSquareText className="h-4 w-4" /> WhatsApp Delivery Logs
        </button>
      </div>

      {activeTab === "whatsapp" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Card><CardContent className="p-3.5"><p className="text-xs text-muted-foreground">Total Logged</p><p className="text-xl font-bold">{waSummary.total}</p></CardContent></Card>
            <Card><CardContent className="p-3.5"><p className="text-xs text-muted-foreground">Sent (Accepted)</p><p className="text-xl font-bold text-sky-600">{waSummary.sent}</p></CardContent></Card>
            <Card><CardContent className="p-3.5"><p className="text-xs text-muted-foreground">Delivered</p><p className="text-xl font-bold text-emerald-600">{waSummary.delivered}</p></CardContent></Card>
            <Card><CardContent className="p-3.5"><p className="text-xs text-muted-foreground">Read</p><p className="text-xl font-bold text-emerald-700">{waSummary.read}</p></CardContent></Card>
            <Card><CardContent className="p-3.5"><p className="text-xs text-muted-foreground">Failed</p><p className="text-xl font-bold text-destructive">{waSummary.failed}</p></CardContent></Card>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by phone, template, event, or error code..."
                className="pl-9"
                value={waSearch}
                onChange={(e) => {
                  setWaSearch(e.target.value);
                  setWaPage(1);
                }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["all", "sent", "delivered", "read", "failed", "skipped"].map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={waStatusFilter === st ? "default" : "outline"}
                  className="capitalize text-xs"
                  onClick={() => {
                    setWaStatusFilter(st);
                    setWaPage(1);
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
                      {["Phone", "Event", "Template", "Status", "Error / Meta Info", "Date", "View"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {waLogsQuery.isLoading && (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Loading WhatsApp logs...</td></tr>
                    )}
                    {waLogs.map((log) => (
                      <tr key={log._id} className="border-b hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono text-xs">{log.recipientPhone}</td>
                        <td className="px-4 py-3 text-xs">{log.eventType}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{log.templateName}</td>
                        <td className="px-4 py-3"><StatusBadge status={log.status} /></td>
                        <td className="px-4 py-3 text-xs max-w-xs truncate">
                          {log.errorMessage ? (
                            <span className="text-destructive flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {log.errorCode ? `[${log.errorCode}] ` : ""}{log.errorMessage}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">{log.metaStatus || "—"}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDate(log.createdAt)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="ghost" className="h-7 w-7" title="View Log" onClick={() => setSelectedWaLog(log)}>
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {log.status === "failed" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-primary hover:bg-primary/10"
                                title="Retry / Resend Message"
                                disabled={retryWaMutation.isPending}
                                onClick={() => retryWaMutation.mutate(log._id)}
                              >
                                <RefreshCw className={`h-3.5 w-3.5 ${retryWaMutation.isPending ? "animate-spin" : ""}`} />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!waLogsQuery.isLoading && waLogs.length === 0 && (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No WhatsApp logs found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <PaginationControls
            page={waPage}
            pageSize={20}
            totalItems={waPagination?.total ?? waLogs.length}
            totalPages={waPagination?.pages}
            onPageChange={setWaPage}
            onPageSizeChange={() => setWaPage(1)}
            itemLabel="logs"
          />
        </div>
      ) : (
        <>
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Notifications</p>
                    <p className="text-2xl font-bold">{notifications.length}</p>
                  </div>
                  <Bell className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Unread</p>
                    <p className="text-2xl font-bold">
                      {notifications.filter((n) => !n.read).length}
                    </p>
                  </div>
                  <Eye className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Read</p>
                    <p className="text-2xl font-bold">
                      {notifications.filter((n) => n.read).length}
                    </p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Notifications Table */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Title</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Message</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notificationsQuery.isLoading && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                          <div className="flex items-center justify-center gap-2">
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            Loading notifications...
                          </div>
                        </td>
                      </tr>
                    )}
                    {notifications.map((notification) => (
                      <tr
                        key={notification._id}
                        className={`border-b hover:bg-muted/30 transition-colors cursor-pointer ${!notification.read ? "bg-blue-50/30" : ""}`}
                        onClick={() => handleViewDetails(notification)}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-xs">{notification.title}</div>
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                          {notification.message}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs ${getNotificationTypeColor(notification.type)}`}>
                            {notification.type}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={notification.read ? "read" : "pending"} />
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatDate(notification.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            {!notification.read && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8"
                                title="Mark as read"
                                onClick={() => handleMarkAsRead(notification._id)}
                                disabled={markAsReadMutation.isPending}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Delete notification"
                              onClick={() => deleteMutation.mutate(notification._id)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!notificationsQuery.isLoading && notifications.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                          <Bell className="mx-auto mb-2 h-8 w-8 opacity-50" />
                          No notifications found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Create Notification Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Notification</DialogTitle>
            <DialogDescription>
              Save an internal admin notification log entry
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleManualSend}>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Notification title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  placeholder="Notification message"
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  rows={4}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value: string) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="appointment">Appointment</SelectItem>
                    <SelectItem value="order">Order</SelectItem>
                    <SelectItem value="payment">Payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={manualSendMutation.isPending}
              >
                {manualSendMutation.isPending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Save
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Notification Details Dialog */}
      <Dialog open={!!selectedNotification} onOpenChange={() => setSelectedNotification(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notification Details</DialogTitle>
          </DialogHeader>
          {selectedNotification && (
            <div className="space-y-4">
              <div>
                <Label className="text-muted-foreground">Title</Label>
                <p className="font-medium">{selectedNotification.title}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Message</Label>
                <p className="text-sm">{selectedNotification.message}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Type</Label>
                <p>
                  <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs ${getNotificationTypeColor(selectedNotification.type)}`}>
                    {selectedNotification.type}
                  </span>
                </p>
              </div>
              <div>
                <Label className="text-muted-foreground">Status</Label>
                <p>
                  <StatusBadge status={selectedNotification.read ? "read" : "pending"} />
                </p>
              </div>
              {selectedNotification.readAt && (
                <div>
                  <Label className="text-muted-foreground">Read At</Label>
                  <p className="text-sm">{formatDate(selectedNotification.readAt)}</p>
                </div>
              )}
              <div>
                <Label className="text-muted-foreground">Created At</Label>
                <p className="text-sm">{formatDate(selectedNotification.createdAt)}</p>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setSelectedNotification(null)}>Close</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* WhatsApp Log Details Dialog */}
      <Dialog open={!!selectedWaLog} onOpenChange={() => setSelectedWaLog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>WhatsApp Log Details</DialogTitle>
            <DialogDescription>{selectedWaLog?.templateName} ({selectedWaLog?.eventType})</DialogDescription>
          </DialogHeader>
          {selectedWaLog && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 border">
                <div><p className="text-xs text-muted-foreground">Phone</p><p className="font-mono font-medium">{selectedWaLog.recipientPhone}</p></div>
                <div><p className="text-xs text-muted-foreground">Status</p><StatusBadge status={selectedWaLog.status} /></div>
                <div><p className="text-xs text-muted-foreground">Language</p><p className="font-mono text-xs">{selectedWaLog.payload?.languageCode || "en_US"}</p></div>
                <div><p className="text-xs text-muted-foreground">Retries</p><p>{selectedWaLog.retryCount || 0} ({selectedWaLog.retryStatus || "none"})</p></div>
              </div>
              {selectedWaLog.payload?.parameters && selectedWaLog.payload.parameters.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Parameters Sent</p>
                  <ul className="list-disc pl-5 text-xs space-y-0.5">
                    {selectedWaLog.payload.parameters.map((param, idx) => (
                      <li key={idx}>{`{{${idx + 1}}}`}: {param}</li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedWaLog.errorMessage && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-3 text-xs text-destructive">
                  <p className="font-semibold">Error {selectedWaLog.errorCode ? `(${selectedWaLog.errorCode})` : ""}</p>
                  <p>{selectedWaLog.errorMessage}</p>
                </div>
              )}
              {selectedWaLog.status === "failed" && (
                <div className="flex justify-end pt-2">
                  <Button
                    size="sm"
                    disabled={retryWaMutation.isPending}
                    onClick={() => retryWaMutation.mutate(selectedWaLog._id)}
                  >
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${retryWaMutation.isPending ? "animate-spin" : ""}`} />
                    {retryWaMutation.isPending ? "Retrying..." : "Retry Send"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
