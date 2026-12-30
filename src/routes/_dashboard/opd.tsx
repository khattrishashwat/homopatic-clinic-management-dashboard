import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock,
  PenTool,
  Phone,
  Play,
  RefreshCw,
  Send,
  Stethoscope,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { appointmentsApi, slotsApi, type AppointmentDto, type FollowUpDueDto } from "@/services/adminApi";
import { formatCurrency, formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_dashboard/opd")({
  component: OpdQueuePage,
});

function OpdQueuePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"queue" | "followups">("queue");
  const [stageFilter, setStageFilter] = useState<"all" | "waiting" | "in_consultation" | "completed">("all");
  const [followUpStatusFilter, setFollowUpStatusFilter] = useState<"all" | "overdue" | "today" | "upcoming">("all");
  const [daysAhead, setDaysAhead] = useState<number>(7);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDto | null>(null);
  const [rescheduleMode, setRescheduleMode] = useState<"slot" | "custom">("custom");
  const [rescheduleSlotId, setRescheduleSlotId] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("11:00 AM");
  const [rescheduleReason, setRescheduleReason] = useState("");

  const queueQuery = useQuery({
    queryKey: ["opd-queue"],
    queryFn: appointmentsApi.getOpdQueue,
    refetchInterval: 10000,
  });

  const availableSlotsQuery = useQuery({
    queryKey: ["available-slots-reschedule"],
    enabled: !!rescheduleTarget,
    queryFn: () => slotsApi.list(),
  });

  const followUpsQuery = useQuery({
    queryKey: ["followups-due", daysAhead],
    enabled: activeTab === "followups",
    queryFn: () => appointmentsApi.getFollowUpsDue(daysAhead),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, opdStatus }: { id: string; opdStatus: "waiting" | "in_consultation" | "completed" }) =>
      appointmentsApi.updateOpdStage(id, opdStatus),
    onSuccess: () => {
      toast.success("OPD stage updated");
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update OPD stage");
    },
  });

  const quickPayMutation = useMutation({
    mutationFn: ({
      id,
      method,
      amount,
      isFree,
      freeBenefitType,
      paymentNotes,
    }: {
      id: string;
      method: "cash" | "upi" | "offline";
      amount?: number;
      isFree?: boolean;
      freeBenefitType?: "none" | "free_checkup" | "free_medicine" | "free_both";
      paymentNotes?: string;
    }) =>
      appointmentsApi.updatePaymentStatus(id, {
        payment_status: "paid",
        paymentMethod: method,
        amount: isFree ? 0 : amount,
        confirmAppointment: true,
        isFree,
        freeBenefitType,
        paymentNotes: paymentNotes || (isFree ? "Complimentary Free Checkup (OPD)" : `Collected at OPD desk via ${method.toUpperCase()}`),
      }),
    onSuccess: (_res, vars) => {
      toast.success(vars.isFree ? "Marked as Complimentary Free (₹0)" : "Payment collected & synced");
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update payment");
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { newSlotId?: string; appointmentDate?: string; appointmentTime?: string; reason?: string };
    }) => appointmentsApi.reschedule(id, payload),
    onSuccess: () => {
      toast.success("Appointment rescheduled & patient notified");
      setRescheduleTarget(null);
      setRescheduleSlotId("");
      setRescheduleReason("");
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to reschedule appointment");
    },
  });

  const openRescheduleDialog = (apt: AppointmentDto) => {
    const rawDate = apt.appointmentDate || apt.slot?.startTime || new Date().toISOString();
    const d = new Date(rawDate);
    setRescheduleDate(!Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
    setRescheduleTime(apt.appointmentTime || (apt.slot?.startTime ? formatTime(apt.slot.startTime) : "11:00 AM"));
    setRescheduleSlotId("");
    setRescheduleReason("");
    setRescheduleMode("slot");
    setRescheduleTarget(apt);
  };

  const queueData = queueQuery.data;
  const counts = queueData?.counts || { total: 0, waiting: 0, inConsultation: 0, completed: 0 };
  const queueItems = (queueData?.queue || []).filter((item) =>
    stageFilter === "all" ? true : item.opdStatus === stageFilter,
  );

  const followUpsData = followUpsQuery.data;
  const followUpSummary = followUpsData?.summary || { total: 0, overdue: 0, today: 0, upcoming: 0 };
  const followUpItems = (followUpsData?.items || []).filter((item) =>
    followUpStatusFilter === "all" ? true : item.status === followUpStatusFilter,
  );

  const openRxPad = (apt: AppointmentDto) => {
    const pid =
      typeof apt.patient === "object" && apt.patient
        ? apt.patient._id || apt.patient.patientId
        : typeof apt.patient === "string"
        ? apt.patient
        : undefined;
    navigate({ to: "/prescriptions", search: pid ? ({ patientId: pid } as any) : undefined });
  };

  const buildFollowUpWhatsApp = (item: FollowUpDueDto) => {
    const digits = (item.phone || "").replace(/\D/g, "");
    const e164 = digits.length === 10 ? `91${digits}` : digits;
    const msg = encodeURIComponent(
      `Namaste ${item.patientName}, this is a gentle follow-up reminder from MD's Homoeopathy Clinic (${item.clinicPatientId || "Patient"}). Your follow-up review (${item.reason}) is due. Please reply or visit https://mdshomoeopathy.com/appointment to schedule your consultation.`,
    );
    return `https://wa.me/${e164}?text=${msg}`;
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Stethoscope className="h-6 w-6 text-primary" />
            Today&apos;s OPD Queue &amp; Follow-Ups
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage today&apos;s live clinic waiting queue, consultation stages, and patient follow-ups due
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              queueQuery.refetch();
              if (activeTab === "followups") followUpsQuery.refetch();
              toast.success("Refreshed");
            }}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
          <Button size="sm" onClick={() => navigate({ to: "/appointments" })}>
            Go to Appointments
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("queue")}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
            activeTab === "queue"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Clock className="h-4 w-4" /> Today&apos;s OPD Queue ({counts.total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("followups")}
          className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
            activeTab === "followups"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <CalendarClock className="h-4 w-4" /> Follow-Ups Due
        </button>
      </div>

      {activeTab === "queue" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Today Total</p><p className="text-2xl font-bold">{counts.total}</p></CardContent></Card>
            <Card className="border-amber-200 dark:border-amber-900"><CardContent className="p-4"><p className="text-xs text-amber-700 dark:text-amber-300 font-medium">Waiting</p><p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{counts.waiting}</p></CardContent></Card>
            <Card className="border-sky-200 dark:border-sky-900"><CardContent className="p-4"><p className="text-xs text-sky-700 dark:text-sky-300 font-medium">With Doctor</p><p className="text-2xl font-bold text-sky-700 dark:text-sky-300">{counts.inConsultation}</p></CardContent></Card>
            <Card className="border-emerald-200 dark:border-emerald-900"><CardContent className="p-4"><p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Completed</p><p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{counts.completed}</p></CardContent></Card>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All (${counts.total})` },
                { id: "waiting", label: `Waiting (${counts.waiting})` },
                { id: "in_consultation", label: `With Doctor (${counts.inConsultation})` },
                { id: "completed", label: `Completed (${counts.completed})` },
              ] as const
            ).map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant={stageFilter === f.id ? "default" : "outline"}
                className="text-xs"
                onClick={() => setStageFilter(f.id)}
              >
                {f.label}
              </Button>
            ))}
          </div>

          {queueQuery.isLoading && (
            <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading today&apos;s OPD queue...</CardContent></Card>
          )}

          {!queueQuery.isLoading && queueItems.length === 0 && (
            <Card>
              <CardContent className="p-10 text-center text-muted-foreground">
                <Stethoscope className="mx-auto mb-2 h-9 w-9 opacity-40" />
                <p className="text-sm font-medium">No patients in this queue stage today</p>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {queueItems.map((apt) => {
              const isOldVisit = apt.visitType === "old" || apt.isNewPatient === false;
              const isOnline = (apt.bookingType || apt.consultation_type || "").toUpperCase() === "ONLINE";
              const patientIdLabel =
                apt.customerId || (typeof apt.patient === "object" ? apt.patient?.patientId : "");
              const feeAmt = apt.totalAmount ?? apt.amount ?? (isOnline ? 500 : 200);
              const stage = apt.opdStatus || "waiting";

              return (
                <Card
                  key={apt._id}
                  className={cn(
                    "transition-all",
                    stage === "in_consultation" && "border-sky-400 bg-sky-50/30 dark:bg-sky-950/20",
                    stage === "completed" && "opacity-80",
                  )}
                >
                  <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary font-bold">
                        <span className="text-[10px] uppercase tracking-wider opacity-75">Token</span>
                        <span className="text-base leading-none">#{apt.tokenNumber || "-"}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-base text-foreground">{apt.patientName}</span>
                          {patientIdLabel && (
                            <span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">
                              {patientIdLabel}
                            </span>
                          )}
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold",
                              isOldVisit
                                ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
                            )}
                          >
                            {isOldVisit ? (
                              <>
                                <UserCheck className="h-3 w-3" /> Old (Visit #{apt.visitNumber || 2})
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3 w-3" /> New Patient
                              </>
                            )}
                          </span>
                          <StatusBadge status={stage === "in_consultation" ? "confirmed" : stage} />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {apt.patientPhone && <span>{apt.patientPhone}</span>}
                          <span>• {isOnline ? "Online" : "Clinic Visit"}</span>
                          <span>• {apt.appointmentTime || (apt.slot?.startTime ? formatTime(apt.slot.startTime) : "Walk-in")}</span>
                          <span>• {apt.concern || apt.reason || "General Consultation"}</span>
                          <span className="font-semibold text-foreground">
                            • {apt.isFree ? "₹0 (FREE)" : formatCurrency(feeAmt)}
                          </span>
                          {apt.isFree && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {apt.freeBenefitType === "free_medicine"
                                ? "Free Medicine"
                                : apt.freeBenefitType === "free_both"
                                ? "Free Checkup + Med"
                                : "Free Checkup"}
                            </span>
                          )}
                          <StatusBadge status={apt.payment_status || "pending"} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {apt.payment_status !== "paid" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                            disabled={quickPayMutation.isPending}
                            onClick={() => quickPayMutation.mutate({ id: apt._id, method: "cash", amount: feeAmt })}
                          >
                            <Banknote className="mr-1 h-3.5 w-3.5" /> Cash Paid
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-sky-700 border-sky-300 hover:bg-sky-50"
                            disabled={quickPayMutation.isPending}
                            onClick={() => quickPayMutation.mutate({ id: apt._id, method: "upi", amount: feeAmt })}
                          >
                            <Banknote className="mr-1 h-3.5 w-3.5" /> UPI Paid
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-teal-700 border-teal-300 hover:bg-teal-50"
                            disabled={quickPayMutation.isPending}
                            onClick={() =>
                              quickPayMutation.mutate({
                                id: apt._id,
                                method: "offline",
                                amount: 0,
                                isFree: true,
                                freeBenefitType: "free_checkup",
                              })
                            }
                          >
                            Free (₹0)
                          </Button>
                        </>
                      )}

                      {stage !== "completed" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                          onClick={() => openRescheduleDialog(apt)}
                        >
                          <CalendarClock className="mr-1 h-3.5 w-3.5" /> Reschedule
                        </Button>
                      )}

                      <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => openRxPad(apt)}>
                        <PenTool className="mr-1 h-3.5 w-3.5" /> Write Rx
                      </Button>

                      {stage === "waiting" && (
                        <Button
                          size="sm"
                          className="h-8 text-xs bg-sky-600 hover:bg-sky-700"
                          disabled={stageMutation.isPending}
                          onClick={() => stageMutation.mutate({ id: apt._id, opdStatus: "in_consultation" })}
                        >
                          <Play className="mr-1 h-3.5 w-3.5" /> Start Visit
                        </Button>
                      )}

                      {stage !== "completed" && (
                        <Button
                          size="sm"
                          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                          disabled={stageMutation.isPending}
                          onClick={() => stageMutation.mutate({ id: apt._id, opdStatus: "completed" })}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Complete
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Due</p><p className="text-2xl font-bold">{followUpSummary.total}</p></CardContent></Card>
            <Card className="border-rose-200 dark:border-rose-900"><CardContent className="p-4"><p className="text-xs text-rose-700 dark:text-rose-300 font-medium">Overdue</p><p className="text-2xl font-bold text-rose-700 dark:text-rose-300">{followUpSummary.overdue}</p></CardContent></Card>
            <Card className="border-amber-200 dark:border-amber-900"><CardContent className="p-4"><p className="text-xs text-amber-700 dark:text-amber-300 font-medium">Due Today</p><p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{followUpSummary.today}</p></CardContent></Card>
            <Card className="border-sky-200 dark:border-sky-900"><CardContent className="p-4"><p className="text-xs text-sky-700 dark:text-sky-300 font-medium">Upcoming</p><p className="text-2xl font-bold text-sky-700 dark:text-sky-300">{followUpSummary.upcoming}</p></CardContent></Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "overdue", "today", "upcoming"] as const).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={followUpStatusFilter === st ? "default" : "outline"}
                  className="capitalize text-xs"
                  onClick={() => setFollowUpStatusFilter(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Look Ahead:</span>
              {[7, 14, 30].map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={daysAhead === d ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => setDaysAhead(d)}
                >
                  {d} Days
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
                      {["Patient", "Phone", "Follow-up Reason", "Last Visit", "Due Date", "Status", "Actions"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {followUpsQuery.isLoading && (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Loading follow-ups...</td></tr>
                    )}
                    {followUpItems.map((item) => (
                      <tr key={item.patientId} className="border-b hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{item.patientName}</div>
                          {item.clinicPatientId && (
                            <div className="font-mono text-[11px] text-primary">{item.clinicPatientId}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono">{item.phone || "-"}</td>
                        <td className="px-4 py-3 text-xs">{item.reason}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDate(item.lastVisitDate)}</td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap font-medium">
                          {formatDate(item.dueDate)}
                          <span className="block text-[11px] text-muted-foreground">
                            {item.daysRemaining < 0
                              ? `${Math.abs(item.daysRemaining)}d overdue`
                              : item.daysRemaining === 0
                              ? "Due Today"
                              : `In ${item.daysRemaining}d`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize",
                              item.status === "overdue"
                                ? "bg-rose-100 text-rose-800"
                                : item.status === "today"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-sky-100 text-sky-800",
                            )}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {item.phone && (
                              <>
                                <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                                  <a href={`tel:${item.phone}`}>
                                    <Phone className="mr-1 h-3 w-3" /> Call
                                  </a>
                                </Button>
                                <Button size="sm" variant="outline" className="h-7 text-xs text-emerald-700" asChild>
                                  <a href={buildFollowUpWhatsApp(item)} target="_blank" rel="noreferrer">
                                    <Send className="mr-1 h-3 w-3" /> WhatsApp
                                  </a>
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => navigate({ to: "/appointments" })}
                            >
                              Book
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!followUpsQuery.isLoading && followUpItems.length === 0 && (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No follow-ups due in this window</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      {/* Reschedule Appointment Dialog (from OPD Queue) */}
      <Dialog
        open={!!rescheduleTarget}
        onOpenChange={(open) => !open && !rescheduleMutation.isPending && setRescheduleTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              Reschedule Appointment
            </DialogTitle>
            <DialogDescription>
              Move {rescheduleTarget?.patientName}&apos;s appointment to another available slot or custom date &amp; time. Patient will be notified via email &amp; WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant={rescheduleMode === "slot" ? "default" : "outline"}
                onClick={() => setRescheduleMode("slot")}
              >
                Pick Available Slot
              </Button>
              <Button
                type="button"
                size="sm"
                variant={rescheduleMode === "custom" ? "default" : "outline"}
                onClick={() => setRescheduleMode("custom")}
              >
                Custom Date &amp; Time
              </Button>
            </div>

            {rescheduleMode === "slot" ? (
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">New Available Slot *</label>
                <select
                  value={rescheduleSlotId}
                  onChange={(e) => setRescheduleSlotId(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">-- Choose available slot --</option>
                  {(availableSlotsQuery.data || [])
                    .filter((s) => s.available !== false && new Date(s.startTime).getTime() > Date.now())
                    .map((slot) => (
                      <option key={slot._id} value={slot._id}>
                        {formatDate(slot.startTime)} at {formatTime(slot.startTime)} ({slot.bookingType || "both"})
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">New Date *</label>
                  <Input
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">New Time *</label>
                  <Input
                    placeholder="e.g., 11:30 AM"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Reason (Optional)</label>
              <Textarea
                rows={2}
                placeholder="e.g., Doctor unavailable, moved to tomorrow"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              disabled={rescheduleMutation.isPending}
              onClick={() => setRescheduleTarget(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                rescheduleMutation.isPending ||
                (rescheduleMode === "slot" ? !rescheduleSlotId : !rescheduleDate || !rescheduleTime.trim())
              }
              onClick={() => {
                if (!rescheduleTarget) return;
                rescheduleMutation.mutate({
                  id: rescheduleTarget._id,
                  payload:
                    rescheduleMode === "slot"
                      ? { newSlotId: rescheduleSlotId, reason: rescheduleReason.trim() || undefined }
                      : {
                          appointmentDate: rescheduleDate,
                          appointmentTime: rescheduleTime.trim(),
                          reason: rescheduleReason.trim() || undefined,
                        },
                });
              }}
            >
              {rescheduleMutation.isPending ? "Rescheduling..." : "Confirm Reschedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
