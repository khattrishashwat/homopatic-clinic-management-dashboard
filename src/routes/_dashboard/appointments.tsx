import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Check, Clock, Eye, Search, X, XCircle, MapPin, CreditCard, Trash2, AlertTriangle, Calendar, RotateCcw, Download, Banknote, PenTool, Plus, QrCode, CalendarClock, ArrowLeftRight, UserCheck, UserPlus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/clinic/StatusBadge";
import { PaginationControls } from "@/components/clinic/PaginationControls";
import { ClinicQrDialog } from "@/components/clinic/ClinicQrDialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appointmentsApi, slotsApi, type AppointmentDto, type PatientLookupDto } from "@/services/adminApi";
import { formatDate, formatTime, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_dashboard/appointments")({
  component: AppointmentsPage,
});

const statusFilters = ["all", "pending", "confirmed", "completed", "missed", "cancelled", "rejected"] as const;
const modeFilters = ["all", "online", "offline"] as const;
const planFilters = [
  { id: "all", label: "All Plans" },
  { id: "FIFTEEN_DAYS", label: "15 Days" },
  { id: "SEVEN_DAYS", label: "7 Days (Legacy)" },
  { id: "ONE_MONTH", label: "1 Month" },
] as const;

function AppointmentsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visitTypeFilter, setVisitTypeFilter] = useState<"all" | "new" | "old">("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedApt, setSelectedApt] = useState<AppointmentDto | null>(null);
  const [aptToCancel, setAptToCancel] = useState<AppointmentDto | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [aptToDelete, setAptToDelete] = useState<AppointmentDto | null>(null);
  const [aptToManagePayment, setAptToManagePayment] = useState<AppointmentDto | null>(null);
  const [payStatus, setPayStatus] = useState<"paid" | "pending" | "failed" | "refunded">("paid");
  const [payMethod, setPayMethod] = useState<"cash" | "upi" | "card" | "offline" | "online">("cash");
  const [payAmount, setPayAmount] = useState<string>("");
  const [payNote, setPayNote] = useState<string>("");
  const [confirmAptOnPay, setConfirmAptOnPay] = useState<boolean>(true);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [showWalkinDialog, setShowWalkinDialog] = useState(false);
  const [selectedExistingPatient, setSelectedExistingPatient] = useState<PatientLookupDto | null>(null);
  const [debouncedWalkinLookup, setDebouncedWalkinLookup] = useState("");
  const [aptToReschedule, setAptToReschedule] = useState<AppointmentDto | null>(null);
  const [rescheduleMode, setRescheduleMode] = useState<"slot" | "custom">("slot");
  const [rescheduleSlotId, setRescheduleSlotId] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("11:00 AM");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [payFreeBenefit, setPayFreeBenefit] = useState<"none" | "free_checkup" | "free_medicine" | "free_both">("none");
  const [payFreeReason, setPayFreeReason] = useState("");
  const [isDownloadingVisits, setIsDownloadingVisits] = useState<"xlsx" | "csv" | null>(null);
  const [walkinForm, setWalkinForm] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "",
    concern: "Clinic Visit",
    amount: "200",
    paymentStatus: "paid" as "paid" | "pending",
    paymentMethod: "cash" as "cash" | "upi" | "card" | "offline",
    paymentNotes: "",
    freeBenefitType: "none" as "none" | "free_checkup" | "free_medicine" | "free_both",
    freeReason: "",
    whatsappOptIn: true,
  });
  const [isExporting, setIsExporting] = useState(false);

  const handleExportAppointments = async () => {
    try {
      setIsExporting(true);
      const res = await appointmentsApi.exportExcel({
        status: statusFilter === "all" ? undefined : statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const downloadUrl = res?.data?.downloadUrl;
      if (downloadUrl) {
        window.open(downloadUrl, "_blank");
        toast.success(`Exported ${res?.data?.count ?? 0} appointments to Excel`);
      } else {
        toast.error("Export did not return a download URL");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to export appointments to Excel");
    } finally {
      setIsExporting(false);
    }
  };

  const params = {
    search: search.trim() || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    visitType: visitTypeFilter === "all" ? undefined : visitTypeFilter,
    consultation_type: modeFilter === "all" ? undefined : modeFilter,
    bookingType: modeFilter === "all" ? undefined : modeFilter.toUpperCase(),
    planType: planFilter === "all" ? undefined : planFilter,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    page,
    limit: pageSize,
  };

  useEffect(() => {
    const raw = walkinForm.phone.trim();
    if (!showWalkinDialog || raw.length < 4) {
      setDebouncedWalkinLookup("");
      return;
    }
    const timer = setTimeout(() => setDebouncedWalkinLookup(raw), 300);
    return () => clearTimeout(timer);
  }, [walkinForm.phone, showWalkinDialog]);

  const patientLookupQuery = useQuery({
    queryKey: ["patient-lookup", debouncedWalkinLookup],
    enabled: showWalkinDialog && debouncedWalkinLookup.length >= 4,
    queryFn: () => appointmentsApi.lookupPatient(debouncedWalkinLookup),
  });

  const availableSlotsQuery = useQuery({
    queryKey: ["available-slots-reschedule"],
    enabled: !!aptToReschedule,
    queryFn: () => slotsApi.list(),
  });

  const handleDownloadDailyVisits = async (format: "xlsx" | "csv") => {
    try {
      setIsDownloadingVisits(format);
      await appointmentsApi.downloadDailyVisits({
        format,
        visitType: visitTypeFilter === "all" ? undefined : visitTypeFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      toast.success(`New/Old Visits report downloaded (${format.toUpperCase()})`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to download visits report");
    } finally {
      setIsDownloadingVisits(null);
    }
  };

  const appointmentsQuery = useQuery({
    queryKey: ["appointments", params],
    queryFn: () => appointmentsApi.list(params),
    refetchInterval: 15000,
  });

  const appointments = appointmentsQuery.data?.data || [];
  const appointmentsPagination = appointmentsQuery.data?.pagination;
  const filtered = appointments;

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      status === "completed"
        ? appointmentsApi.complete(id)
        : status === "missed"
        ? appointmentsApi.missed(id)
        : appointmentsApi.updateStatus(id, status),
    onSuccess: () => {
      toast.success("Appointment updated");
      setSelectedApt(null);
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update status");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => appointmentsApi.cancel(id, reason),
    onSuccess: () => {
      toast.success("Appointment cancelled and slot released");
      setAptToCancel(null);
      setCancelReason("");
      setSelectedApt(null);
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to cancel appointment");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.delete(id),
    onSuccess: () => {
      toast.success("Appointment permanently deleted from database");
      setAptToDelete(null);
      setSelectedApt(null);
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to delete appointment");
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        payment_status: "pending" | "paid" | "failed" | "refunded";
        paymentMethod?: string;
        amount?: number;
        paymentNotes?: string;
        confirmAppointment?: boolean;
        isFree?: boolean;
        freeBenefitType?: "none" | "free_checkup" | "free_medicine" | "free_both";
        freeReason?: string;
      };
    }) => appointmentsApi.updatePaymentStatus(id, payload),
    onSuccess: () => {
      toast.success("Payment / benefit updated & synced");
      setAptToManagePayment(null);
      setSelectedApt(null);
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update payment");
    },
  });

  const openPaymentModal = (apt: AppointmentDto) => {
    const isOnline = (apt.bookingType || apt.consultation_type || "").toUpperCase() === "ONLINE";
    const resolvedFreeType =
      apt.freeBenefitType && apt.freeBenefitType !== "none"
        ? apt.freeBenefitType
        : apt.isFree
        ? "free_checkup"
        : "none";
    const resolvedAmt =
      resolvedFreeType !== "none" ? 0 : (apt.totalAmount ?? apt.amount ?? (isOnline ? 500 : 200));
    setAptToManagePayment(apt);
    setPayStatus(resolvedFreeType !== "none" || apt.payment_status === "paid" ? "paid" : "paid");
    const existingMethod = (apt.paymentMethod || "").toLowerCase();
    if (existingMethod === "upi" || existingMethod === "card" || existingMethod === "cash") {
      setPayMethod(existingMethod);
    } else if (existingMethod === "online" && apt.payment_status === "paid") {
      setPayMethod("online");
    } else {
      setPayMethod("cash");
    }
    setPayAmount(String(resolvedAmt));
    setPayNote(apt.paymentNotes || "");
    setPayFreeBenefit(resolvedFreeType);
    setPayFreeReason(apt.freeReason || "");
    setConfirmAptOnPay(apt.status === "pending");
  };

  const openRescheduleModal = (apt: AppointmentDto) => {
    const rawDate = apt.appointmentDate || apt.slot?.startTime || new Date().toISOString();
    const d = new Date(rawDate);
    const yyyyMmDd = !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
    setRescheduleMode("slot");
    setRescheduleSlotId("");
    setRescheduleDate(yyyyMmDd);
    setRescheduleTime(apt.appointmentTime || (apt.slot?.startTime ? formatTime(apt.slot.startTime) : "11:00 AM"));
    setRescheduleReason("");
    setAptToReschedule(apt);
  };

  const walkinMutation = useMutation({
    mutationFn: () => {
      const isFreeSelected = walkinForm.freeBenefitType !== "none";
      return appointmentsApi.createWalkin({
        patientId: selectedExistingPatient?._id || undefined,
        name: walkinForm.name.trim(),
        phone: walkinForm.phone.trim(),
        age: walkinForm.age.trim() ? Number(walkinForm.age) : undefined,
        gender: walkinForm.gender || undefined,
        concern: walkinForm.concern.trim() || "Clinic Visit",
        amount: isFreeSelected ? 0 : (walkinForm.amount.trim() ? Number(walkinForm.amount) : 200),
        paymentStatus: isFreeSelected ? "paid" : walkinForm.paymentStatus,
        paymentMethod: walkinForm.paymentMethod,
        paymentNotes: walkinForm.paymentNotes.trim() || undefined,
        isFree: isFreeSelected,
        freeBenefitType: walkinForm.freeBenefitType,
        freeReason: isFreeSelected ? walkinForm.freeReason.trim() || undefined : undefined,
        whatsappOptIn: walkinForm.whatsappOptIn,
      });
    },
    onSuccess: (res: any) => {
      const patient = res?.patient || res?.data?.patient;
      const isNew = res?.isNewPatient ?? res?.data?.isNewPatient;
      toast.success(
        `Walk-in booking created (${isNew === false ? "Old Patient" : "New Patient"})! ${patient?.patientId ? `Patient ID: ${patient.patientId}` : ""}`,
      );
      setShowWalkinDialog(false);
      setSelectedExistingPatient(null);
      setWalkinForm({
        name: "",
        phone: "",
        age: "",
        gender: "",
        concern: "Clinic Visit",
        amount: "200",
        paymentStatus: "paid",
        paymentMethod: "cash",
        paymentNotes: "",
        freeBenefitType: "none",
        freeReason: "",
        whatsappOptIn: true,
      });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to create walk-in booking");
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
      setAptToReschedule(null);
      setRescheduleSlotId("");
      setRescheduleReason("");
      setSelectedApt(null);
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["opd-queue"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || "Failed to reschedule appointment");
    },
  });

  const modeChangeMutation = useMutation({
    mutationFn: ({ id, mode }: { id: string; mode: "online" | "offline" }) =>
      appointmentsApi.setConsultationMode(id, mode),
    onSuccess: (updated) => {
      toast.success("Consultation mode updated");
      setSelectedApt((prev) => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to switch consultation mode");
    },
  });

  const handleOpenPrescriptionPad = (apt: AppointmentDto) => {
    const pid =
      typeof apt.patient === "object" && apt.patient
        ? apt.patient._id || apt.patient.patientId
        : typeof apt.patient === "string"
        ? apt.patient
        : undefined;
    if (pid) {
      navigate({ to: "/prescriptions", search: { patientId: pid } as any });
    } else {
      navigate({ to: "/prescriptions" });
    }
  };

  const updateStatus = (id: string, status: string) => statusMutation.mutate({ id, status });

  const getPlanBadge = (appointment: AppointmentDto) => {
    const isOnline = (appointment.bookingType || appointment.consultation_type || "").toUpperCase() === "ONLINE";
    if (!isOnline) return <span className="text-muted-foreground">—</span>;

    const plan = appointment.planType;
    if (plan === "FIFTEEN_DAYS") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          15 Days
        </span>
      );
    }
    if (plan === "SEVEN_DAYS") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          7 Days
        </span>
      );
    }
    if (plan === "ONE_MONTH") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          1 Month
        </span>
      );
    }
    return <span className="text-xs text-muted-foreground">{plan || "Plan"}</span>;
  };

  const freeBenefitLabel = (benefit?: string) => {
    if (benefit === "free_medicine") return "Free Medicine";
    if (benefit === "free_both") return "Free Checkup + Med";
    if (benefit === "free_checkup") return "Free Checkup";
    return null;
  };

  const getAmount = (apt: AppointmentDto) => {
    if (apt.isFree || (apt.freeBenefitType && apt.freeBenefitType !== "none")) {
      return formatCurrency(0);
    }
    const amt = apt.totalAmount ?? apt.amount;
    if (amt !== undefined) return formatCurrency(amt);
    const isOnline = (apt.bookingType || apt.consultation_type || "").toUpperCase() === "ONLINE";
    return isOnline ? formatCurrency(500) : formatCurrency(200);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Appointments</h1>
          <p className="text-sm text-muted-foreground">Manage all patient appointments, walk-ins, plans, and payments</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowQrDialog(true)}
          >
            <QrCode className="mr-1.5 h-4 w-4" /> Clinic QR Check-In
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleDownloadDailyVisits("xlsx")}
            disabled={isDownloadingVisits !== null}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isDownloadingVisits === "xlsx" ? "Downloading..." : "New/Old Excel"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleDownloadDailyVisits("csv")}
            disabled={isDownloadingVisits !== null}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isDownloadingVisits === "csv" ? "Downloading..." : "New/Old CSV"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportAppointments}
            disabled={isExporting}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isExporting ? "Exporting..." : "Export S3 Excel"}
          </Button>
          <Button
            size="sm"
            onClick={() => setShowWalkinDialog(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Walk-in Booking
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by patient name, phone, or ID..."
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {statusFilters.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={statusFilter === status ? "default" : "outline"}
                  onClick={() => {
                    setStatusFilter(status);
                    setPage(1);
                  }}
                  className="capitalize text-xs"
                >
                  {status}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Visit Type:</span>
                <div className="flex gap-1.5">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "new", label: "New Patient" },
                      { id: "old", label: "Old Patient" },
                    ] as const
                  ).map((vt) => (
                    <Button
                      key={vt.id}
                      size="sm"
                      variant={visitTypeFilter === vt.id ? "default" : "outline"}
                      onClick={() => {
                        setVisitTypeFilter(vt.id);
                        setPage(1);
                      }}
                      className="text-xs h-8"
                    >
                      {vt.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Booking Type:</span>
                <div className="flex gap-1.5">
                  {modeFilters.map((mode) => (
                    <Button
                      key={mode}
                      size="sm"
                      variant={modeFilter === mode ? "default" : "outline"}
                      onClick={() => {
                        setModeFilter(mode);
                        setPage(1);
                      }}
                      className="capitalize text-xs h-8"
                    >
                      {mode}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Online Plan:</span>
                <div className="flex gap-1.5">
                  {planFilters.map((pf) => (
                    <Button
                      key={pf.id}
                      size="sm"
                      variant={planFilter === pf.id ? "default" : "outline"}
                      onClick={() => {
                        setPlanFilter(pf.id);
                        setPage(1);
                      }}
                      className="text-xs h-8"
                    >
                      {pf.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground">Date Range:</span>
              <Input
                type="date"
                className="h-8 w-32 text-xs"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                placeholder="From"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                className="h-8 w-32 text-xs"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                placeholder="To"
              />
              {(startDate || endDate) && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  title="Clear date filter"
                  onClick={() => {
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

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  {[
                    "ID",
                    "Customer",
                    "Visit Type",
                    "Booking Type",
                    "Plan",
                    "Appointment Date",
                    "Time",
                    "Amount",
                    "Payment Status",
                    "Booking Status",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {appointmentsQuery.isLoading && (
                  <tr>
                    <td colSpan={11} className="px-4 py-12 text-center text-muted-foreground">
                      Loading appointments...
                    </td>
                  </tr>
                )}
                {filtered.map((appointment) => {
                  const isOnline = (appointment.bookingType || appointment.consultation_type || "").toUpperCase() === "ONLINE";
                  const isOldVisit = appointment.visitType === "old" || appointment.isNewPatient === false;
                  const visitNum = appointment.visitNumber || (isOldVisit ? 2 : 1);
                  const aptDate = appointment.appointmentDate || appointment.slot?.startTime || appointment.createdAt;
                  const aptTime = appointment.appointmentTime || (appointment.slot?.startTime ? formatTime(appointment.slot.startTime) : null);
                  return (
                    <tr key={appointment._id} className="border-b transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs">{appointment._id.slice(-8)}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{appointment.patientName}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                          {appointment.patientPhone && <span>{appointment.patientPhone}</span>}
                          {(appointment.customerId || (typeof appointment.patient === "object" && appointment.patient?.patientId)) && (
                            <span className="font-mono text-[10px] text-primary">
                              {appointment.customerId || (typeof appointment.patient === "object" ? appointment.patient?.patientId : "")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold",
                            isOldVisit
                              ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          )}
                        >
                          {isOldVisit ? `Old (Visit #${visitNum})` : "New Patient"}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold",
                            isOnline
                              ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          )}
                        >
                          {isOnline ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{getPlanBadge(appointment)}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDate(aptDate)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {aptTime || "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">
                        <div>{getAmount(appointment)}</div>
                        {(appointment.isFree || (appointment.freeBenefitType && appointment.freeBenefitType !== "none")) && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold">
                            {freeBenefitLabel(appointment.freeBenefitType) || "FREE"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-0.5">
                          <StatusBadge status={appointment.payment_status || "pending"} />
                          {appointment.paymentMethod && (
                            <span className="text-[11px] text-muted-foreground capitalize pl-1">
                              via {appointment.paymentMethod}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={appointment.status} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title="View Details"
                            onClick={() => setSelectedApt(appointment)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-primary hover:bg-primary/10"
                            title="Write Prescription"
                            onClick={() => handleOpenPrescriptionPad(appointment)}
                          >
                            <PenTool className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className={cn(
                              "h-7 w-7",
                              appointment.payment_status === "paid"
                                ? "text-emerald-600 hover:bg-emerald-50"
                                : "text-sky-600 hover:text-sky-700 hover:bg-sky-50"
                            )}
                            title={
                              appointment.payment_status === "paid"
                                ? "Manage / Update Payment"
                                : "Collect Cash / Mark Paid"
                            }
                            onClick={() => openPaymentModal(appointment)}
                          >
                            <Banknote className="h-3.5 w-3.5" />
                          </Button>
                          {appointment.status === "pending" && (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                disabled={statusMutation.isPending}
                                title="Approve"
                                onClick={() => updateStatus(appointment._id, "confirmed")}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                disabled={statusMutation.isPending}
                                title="Reject"
                                onClick={() => updateStatus(appointment._id, "rejected")}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          {!["cancelled", "rejected", "completed"].includes(appointment.status) && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                              title="Reschedule Appointment"
                              onClick={() => openRescheduleModal(appointment)}
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {(appointment.status === "pending" || appointment.status === "confirmed") && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                              disabled={cancelMutation.isPending}
                              title="Cancel Appointment"
                              onClick={() => {
                                setCancelReason("");
                                setAptToCancel(appointment);
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            disabled={deleteMutation.isPending}
                            title="Permanently Delete Appointment"
                            onClick={() => setAptToDelete(appointment)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!appointmentsQuery.isLoading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-muted-foreground">
                      No appointments found matching your filters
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
        totalItems={appointmentsPagination?.total ?? filtered.length}
        totalPages={appointmentsPagination?.pages}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
        itemLabel="appointments"
      />

      <Dialog open={!!selectedApt} onOpenChange={() => setSelectedApt(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Appointment Details</DialogTitle>
            <DialogDescription>Details for appointment #{selectedApt?._id.slice(-8).toUpperCase()}</DialogDescription>
          </DialogHeader>
          {selectedApt && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm bg-muted/40 p-4 rounded-xl border border-border">
                <div>
                  <p className="text-xs text-muted-foreground">Patient Name</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-foreground">{selectedApt.patientName}</p>
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold",
                        selectedApt.visitType === "old" || selectedApt.isNewPatient === false
                          ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                          : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      )}
                    >
                      {selectedApt.visitType === "old" || selectedApt.isNewPatient === false
                        ? `Old Patient (Visit #${selectedApt.visitNumber || 2})`
                        : "New Patient"}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Contact</p>
                  <p className="font-medium text-foreground">{selectedApt.patientPhone || selectedApt.patientEmail || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Health Concern</p>
                  <p className="font-medium text-foreground">{selectedApt.concern || selectedApt.reason || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date & Time</p>
                  <p className="font-medium text-foreground">
                    {formatDate(selectedApt.appointmentDate || selectedApt.slot?.startTime || selectedApt.createdAt)} at {selectedApt.appointmentTime || (selectedApt.slot?.startTime ? formatTime(selectedApt.slot.startTime) : "Scheduled")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Booking Type</p>
                  <span className="font-semibold capitalize">
                    {selectedApt.bookingType || selectedApt.consultation_type || "Offline"}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Subscription Plan</p>
                  <p className="font-semibold text-foreground">
                    {selectedApt.planType === "FIFTEEN_DAYS"
                      ? "15 Days Plan"
                      : selectedApt.planType === "SEVEN_DAYS"
                      ? "7 Days Plan"
                      : selectedApt.planType === "ONE_MONTH"
                      ? "1 Month Plan"
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Amount</p>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400 text-base">
                    {getAmount(selectedApt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Delivery Charges</p>
                  <p className="font-medium text-foreground">
                    {(selectedApt.bookingType || selectedApt.consultation_type || "").toUpperCase() === "ONLINE"
                      ? "Included in Plan"
                      : "Not Applicable"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment Status</p>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <StatusBadge status={selectedApt.payment_status || "pending"} />
                    {selectedApt.paymentMethod && (
                      <span className="text-xs text-muted-foreground capitalize">
                        ({selectedApt.paymentMethod})
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Booking Status</p>
                  <StatusBadge status={selectedApt.status} />
                </div>
              </div>

              {selectedApt.address && (
                <div className="rounded-lg bg-muted/30 p-3 text-sm border border-border">
                  <p className="text-xs font-semibold text-muted-foreground mb-1 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> Delivery Address
                  </p>
                  <p className="text-foreground">
                    {selectedApt.address}
                    {selectedApt.city ? `, ${selectedApt.city}` : ""}
                    {selectedApt.pincode ? ` - ${selectedApt.pincode}` : ""}
                  </p>
                </div>
              )}

              {selectedApt.paymentNotes && (
                <div className="rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-sm border border-emerald-200 dark:border-emerald-900">
                  <p className="mb-1 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-1">
                    <CreditCard className="h-3.5 w-3.5" /> Payment Note
                  </p>
                  <p className="text-xs text-foreground whitespace-pre-wrap">{selectedApt.paymentNotes}</p>
                </div>
              )}

              {selectedApt.notes && (
                <div className="rounded-lg bg-muted/50 p-3 text-sm">
                  <p className="mb-1 text-xs text-muted-foreground font-semibold">Notes</p>
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap">{selectedApt.notes}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setAptToDelete(selectedApt)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-primary border-primary/30 hover:bg-primary/10"
                    onClick={() => handleOpenPrescriptionPad(selectedApt)}
                  >
                    <PenTool className="mr-1 h-3.5 w-3.5" /> Write Rx
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-sky-700 border-sky-300 hover:bg-sky-50 dark:text-sky-300"
                    onClick={() => openPaymentModal(selectedApt)}
                  >
                    <Banknote className="mr-1 h-3.5 w-3.5" />
                    {selectedApt.payment_status === "paid" ? "Manage Payment" : "Collect Cash / Mark Paid"}
                  </Button>
                  {!["cancelled", "rejected", "completed", "missed"].includes(selectedApt.status) && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openRescheduleModal(selectedApt)}
                      >
                        <CalendarClock className="mr-1 h-3.5 w-3.5" /> Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={modeChangeMutation.isPending}
                        onClick={() => {
                          const currentMode =
                            (selectedApt.consultation_type || selectedApt.bookingType || "offline").toLowerCase() === "online"
                              ? "online"
                              : "offline";
                          const nextMode = currentMode === "online" ? "offline" : "online";
                          modeChangeMutation.mutate({ id: selectedApt._id, mode: nextMode });
                        }}
                      >
                        <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />
                        Switch to{" "}
                        {(selectedApt.consultation_type || selectedApt.bookingType || "offline").toLowerCase() === "online"
                          ? "Offline"
                          : "Online"}
                      </Button>
                    </>
                  )}
                </div>

                <div className="flex gap-2">
                  {selectedApt.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => updateStatus(selectedApt._id, "confirmed")}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <Check className="mr-1 h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => updateStatus(selectedApt._id, "rejected")}>
                        <X className="mr-1 h-3.5 w-3.5" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-amber-700 border-amber-300 hover:bg-amber-50"
                        onClick={() => {
                          setCancelReason("");
                          setAptToCancel(selectedApt);
                        }}
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" /> Cancel Appointment
                      </Button>
                    </>
                  )}
                  {selectedApt.status === "confirmed" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => updateStatus(selectedApt._id, "completed")}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <Check className="mr-1 h-3.5 w-3.5" /> Mark Completed
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => updateStatus(selectedApt._id, "missed")}>
                        <Clock className="mr-1 h-3.5 w-3.5" /> Mark Missed
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-amber-700 border-amber-300 hover:bg-amber-50"
                        onClick={() => {
                          setCancelReason("");
                          setAptToCancel(selectedApt);
                        }}
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" /> Cancel Appointment
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Cancel Appointment */}
      <Dialog open={!!aptToCancel} onOpenChange={() => !cancelMutation.isPending && setAptToCancel(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-700 flex items-center gap-2">
              <XCircle className="h-5 w-5" />
              Cancel Appointment
            </DialogTitle>
            <DialogDescription>
              This will mark the appointment as cancelled, release the reserved time slot, and send customer cancellation notifications.
            </DialogDescription>
          </DialogHeader>
          {aptToCancel && (
            <div className="space-y-3 py-2 text-sm">
              <div className="rounded-lg bg-muted/60 p-3 space-y-1.5 border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Patient:</span>
                  <span className="font-semibold">{aptToCancel.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Status:</span>
                  <StatusBadge status={aptToCancel.payment_status || "pending"} />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date:</span>
                  <span>{formatDate(aptToCancel.appointmentDate || aptToCancel.slot?.startTime || aptToCancel.createdAt)}</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Cancellation Reason (optional)
                </label>
                <Textarea
                  rows={2}
                  placeholder="e.g., Patient requested cancellation or doctor unavailable"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              variant="outline"
              disabled={cancelMutation.isPending}
              onClick={() => setAptToCancel(null)}
            >
              Keep Appointment
            </Button>
            <Button
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => aptToCancel && cancelMutation.mutate({ id: aptToCancel._id, reason: cancelReason.trim() || undefined })}
            >
              {cancelMutation.isPending ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Permanent Delete */}
      <Dialog open={!!aptToDelete} onOpenChange={() => !deleteMutation.isPending && setAptToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Permanently Delete Appointment
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this appointment from the database? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {aptToDelete && (
            <div className="space-y-3 py-2 text-sm">
              <div className="rounded-lg bg-muted/60 p-3 space-y-1.5 border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Appointment ID:</span>
                  <span className="font-mono font-medium">#{aptToDelete._id.slice(-8).toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Patient:</span>
                  <span className="font-semibold">{aptToDelete.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date:</span>
                  <span>{formatDate(aptToDelete.appointmentDate || aptToDelete.slot?.startTime || aptToDelete.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <StatusBadge status={aptToDelete.status} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Unrelated patient records and medical files will remain safe and unaffected. Associated slot reservation will be released.
              </p>
            </div>
          )}
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setAptToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => aptToDelete && deleteMutation.mutate(aptToDelete._id)}
            >
              {deleteMutation.isPending ? "Deleting..." : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Collect Cash / Manage Payment */}
      <Dialog
        open={!!aptToManagePayment}
        onOpenChange={() => !paymentMutation.isPending && setAptToManagePayment(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-emerald-600" />
              Manage Appointment Payment
            </DialogTitle>
            <DialogDescription>
              Record Cash, Clinic UPI, or Card payment for this booking. Captured payments automatically sync with Payments & Total Revenue.
            </DialogDescription>
          </DialogHeader>
          {aptToManagePayment && (
            <div className="space-y-4 py-1 text-sm">
              <div className="rounded-lg bg-muted/60 p-3 space-y-1 border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Patient:</span>
                  <span className="font-semibold">{aptToManagePayment.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Booking Type:</span>
                  <span className="font-medium capitalize">
                    {(aptToManagePayment.bookingType || aptToManagePayment.consultation_type || "Offline").toLowerCase()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Payment:</span>
                  <StatusBadge status={aptToManagePayment.payment_status || "pending"} />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground block">Complimentary / Free Benefit</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: "none", label: "Standard Fee" },
                      { id: "free_checkup", label: "Free Checkup (₹0)" },
                      { id: "free_medicine", label: "Free Medicine (₹0)" },
                      { id: "free_both", label: "Free Both (₹0)" },
                    ] as const
                  ).map((opt) => (
                    <Button
                      key={opt.id}
                      type="button"
                      size="sm"
                      variant={payFreeBenefit === opt.id ? "default" : "outline"}
                      className={cn(
                        "text-[11px] h-8 px-2",
                        opt.id !== "none" && payFreeBenefit === opt.id && "bg-emerald-600 hover:bg-emerald-700 text-white",
                      )}
                      onClick={() => {
                        setPayFreeBenefit(opt.id);
                        if (opt.id !== "none") {
                          setPayAmount("0");
                          setPayStatus("paid");
                        } else {
                          const isOnline = (aptToManagePayment.bookingType || aptToManagePayment.consultation_type || "").toUpperCase() === "ONLINE";
                          const defaultAmt = aptToManagePayment.baseAmount || (isOnline ? 500 : 200);
                          setPayAmount(String(defaultAmt));
                        }
                      }}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              {payFreeBenefit !== "none" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    Complimentary / Free Reason (optional)
                  </label>
                  <Input
                    value={payFreeReason}
                    onChange={(e) => setPayFreeReason(e.target.value)}
                    placeholder="e.g., Camp patient, Follow-up waiver, Charitable relief"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground block">Payment Status</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["paid", "pending", "failed", "refunded"] as const).map((st) => (
                    <Button
                      key={st}
                      type="button"
                      size="sm"
                      variant={payStatus === st ? "default" : "outline"}
                      className="capitalize text-xs h-8"
                      onClick={() => setPayStatus(st)}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground block">Payment Mode</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: "cash", label: "Cash" },
                      { id: "upi", label: "UPI" },
                      { id: "card", label: "Card" },
                      { id: "offline", label: "Clinic" },
                      { id: "online", label: "Online" },
                    ] as const
                  ).map((mode) => (
                    <Button
                      key={mode.id}
                      type="button"
                      size="sm"
                      variant={payMethod === mode.id ? "default" : "outline"}
                      className="text-xs h-8 px-1"
                      onClick={() => setPayMethod(mode.id)}
                    >
                      {mode.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Amount Collected (INR)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={payFreeBenefit !== "none"}
                  value={payFreeBenefit !== "none" ? "0" : payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Enter amount"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Note / Receipt Reference (optional)
                </label>
                <Textarea
                  rows={2}
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g., Cash collected at clinic reception"
                />
              </div>

              {aptToManagePayment.status === "pending" && payStatus === "paid" && (
                <label className="flex items-center gap-2 text-xs cursor-pointer select-none rounded-md border bg-emerald-50/60 dark:bg-emerald-950/20 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={confirmAptOnPay}
                    onChange={(e) => setConfirmAptOnPay(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <span className="font-medium text-emerald-900 dark:text-emerald-200">
                    Also confirm this appointment (currently pending)
                  </span>
                </label>
              )}
            </div>
          )}
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              variant="outline"
              disabled={paymentMutation.isPending}
              onClick={() => setAptToManagePayment(null)}
            >
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={paymentMutation.isPending}
              onClick={() => {
                if (!aptToManagePayment) return;
                const parsedAmt = payAmount.trim() !== "" ? Number(payAmount) : undefined;
                if (parsedAmt !== undefined && (!Number.isFinite(parsedAmt) || parsedAmt < 0)) {
                  toast.error("Please enter a valid amount");
                  return;
                }
                paymentMutation.mutate({
                  id: aptToManagePayment._id,
                  payload: {
                    payment_status: payStatus,
                    paymentMethod: payMethod,
                    amount: payFreeBenefit !== "none" ? 0 : parsedAmt,
                    paymentNotes: payNote.trim() || undefined,
                    confirmAppointment: confirmAptOnPay,
                    isFree: payFreeBenefit !== "none",
                    freeBenefitType: payFreeBenefit,
                    freeReason: payFreeBenefit !== "none" ? payFreeReason.trim() || undefined : undefined,
                  },
                });
              }}
            >
              {paymentMutation.isPending ? "Saving..." : "Save Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Quick Walk-in Booking */}
      <Dialog
        open={showWalkinDialog}
        onOpenChange={(open) => !walkinMutation.isPending && setShowWalkinDialog(open)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" />
              New Walk-in Clinic Booking
            </DialogTitle>
            <DialogDescription>
              Automatically creates or links the patient record (MD&rsquo;sH ID), books a clinic visit for today, and records cash/UPI payment in one step.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!walkinForm.name.trim() || !walkinForm.phone.trim()) {
                toast.error("Patient name and phone number are required");
                return;
              }
              walkinMutation.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Mobile Number / Patient ID *</label>
                <Input
                  required
                  placeholder="10-digit mobile"
                  value={walkinForm.phone}
                  onChange={(e) => {
                    setSelectedExistingPatient(null);
                    setWalkinForm({ ...walkinForm, phone: e.target.value });
                  }}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Patient Name *</label>
                <Input
                  required
                  placeholder="Full name"
                  value={walkinForm.name}
                  onChange={(e) => setWalkinForm({ ...walkinForm, name: e.target.value })}
                />
              </div>
            </div>

            {debouncedWalkinLookup.length >= 4 && (
              <div className="rounded-lg border p-2.5 text-xs space-y-2 bg-muted/30">
                {patientLookupQuery.isFetching ? (
                  <p className="text-muted-foreground">Checking clinic patient records...</p>
                ) : (patientLookupQuery.data || []).length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
                        <UserCheck className="h-3.5 w-3.5" /> OLD PATIENT FOUND ({patientLookupQuery.data?.length})
                      </span>
                      {selectedExistingPatient && (
                        <button
                          type="button"
                          className="text-[11px] text-primary hover:underline"
                          onClick={() => setSelectedExistingPatient(null)}
                        >
                          + Register New Family Member
                        </button>
                      )}
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {(patientLookupQuery.data || []).map((match) => {
                        const isPicked = selectedExistingPatient?._id === match._id;
                        return (
                          <button
                            key={match._id}
                            type="button"
                            onClick={() => {
                              setSelectedExistingPatient(match);
                              setWalkinForm((prev) => ({
                                ...prev,
                                name: match.name || prev.name,
                                phone: match.phone || prev.phone,
                                age: match.age !== undefined && match.age !== null ? String(match.age) : prev.age,
                                gender: match.gender || prev.gender,
                                concern: prev.concern === "Clinic Visit" && match.lastConcern ? match.lastConcern : prev.concern,
                              }));
                            }}
                            className={cn(
                              "w-full text-left rounded-md border px-2.5 py-1.5 flex items-center justify-between transition-colors",
                              isPicked
                                ? "border-sky-500 bg-sky-50 dark:bg-sky-950/50"
                                : "border-border bg-card hover:bg-muted/60"
                            )}
                          >
                            <div>
                              <p className="font-semibold text-foreground">{match.name} <span className="font-mono text-[10px] text-primary">({match.patientId})</span></p>
                              <p className="text-[11px] text-muted-foreground">
                                {match.totalVisits} past visit(s)
                                {match.lastVisitDate ? ` • Last: ${formatDate(match.lastVisitDate)}` : ""}
                              </p>
                            </div>
                            <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                              {isPicked ? "Selected" : "Select"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>NEW PATIENT — Fresh MD&apos;sH Patient ID will be created automatically</span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Age</label>
                <Input
                  type="number"
                  min={0}
                  max={130}
                  placeholder="Yrs"
                  value={walkinForm.age}
                  onChange={(e) => setWalkinForm({ ...walkinForm, age: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Gender</label>
                <select
                  value={walkinForm.gender}
                  onChange={(e) => setWalkinForm({ ...walkinForm, gender: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">Select</option>
                  <option value="M">M</option>
                  <option value="F">F</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Fee (INR)</label>
                <Input
                  type="number"
                  min={0}
                  disabled={walkinForm.freeBenefitType !== "none"}
                  value={walkinForm.freeBenefitType !== "none" ? "0" : walkinForm.amount}
                  onChange={(e) => setWalkinForm({ ...walkinForm, amount: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Complimentary / Free Benefit</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "none", label: "Standard Fee" },
                    { id: "free_checkup", label: "Free Checkup (₹0)" },
                    { id: "free_medicine", label: "Free Medicine (₹0)" },
                    { id: "free_both", label: "Free Both (₹0)" },
                  ] as const
                ).map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    size="sm"
                    variant={walkinForm.freeBenefitType === opt.id ? "default" : "outline"}
                    className={cn(
                      "text-[11px] h-8 px-2",
                      opt.id !== "none" && walkinForm.freeBenefitType === opt.id && "bg-emerald-600 hover:bg-emerald-700 text-white",
                    )}
                    onClick={() =>
                      setWalkinForm((prev) => ({
                        ...prev,
                        freeBenefitType: opt.id,
                        amount: opt.id !== "none" ? "0" : (prev.amount === "0" ? "200" : prev.amount),
                        paymentStatus: opt.id !== "none" ? "paid" : prev.paymentStatus,
                      }))
                    }
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {walkinForm.freeBenefitType !== "none" && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Free / Complimentary Reason (Optional)</label>
                <Input
                  placeholder="e.g., Camp patient, Charitable relief, Follow-up waiver"
                  value={walkinForm.freeReason}
                  onChange={(e) => setWalkinForm({ ...walkinForm, freeReason: e.target.value })}
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Health Concern</label>
              <Input
                placeholder="e.g., Skin allergy, Hair fall, Fever"
                value={walkinForm.concern}
                onChange={(e) => setWalkinForm({ ...walkinForm, concern: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Payment Status</label>
                <select
                  value={walkinForm.paymentStatus}
                  onChange={(e) =>
                    setWalkinForm({ ...walkinForm, paymentStatus: e.target.value as "paid" | "pending" })
                  }
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="paid">Paid Now</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Payment Mode</label>
                <select
                  value={walkinForm.paymentMethod}
                  onChange={(e) =>
                    setWalkinForm({
                      ...walkinForm,
                      paymentMethod: e.target.value as "cash" | "upi" | "card" | "offline",
                    })
                  }
                  className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">Clinic UPI</option>
                  <option value="card">Card</option>
                  <option value="offline">Pay at Clinic</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Payment / Visit Note (Optional)</label>
              <Input
                placeholder="e.g., Cash collected at desk"
                value={walkinForm.paymentNotes}
                onChange={(e) => setWalkinForm({ ...walkinForm, paymentNotes: e.target.value })}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={walkinForm.whatsappOptIn}
                onChange={(e) => setWalkinForm({ ...walkinForm, whatsappOptIn: e.target.checked })}
                className="h-4 w-4 rounded border-input"
              />
              <span>Send MD&apos;s Homoeopathy Patient ID on WhatsApp (for new patient)</span>
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={walkinMutation.isPending}
                onClick={() => setShowWalkinDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={walkinMutation.isPending}>
                {walkinMutation.isPending ? "Saving..." : "Create Walk-in Booking"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reschedule Appointment Dialog */}
      <Dialog
        open={!!aptToReschedule}
        onOpenChange={(open) => !open && !rescheduleMutation.isPending && setAptToReschedule(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              Reschedule Appointment
            </DialogTitle>
            <DialogDescription>
              Move {aptToReschedule?.patientName}&apos;s appointment to another available slot or a custom date &amp; time. Patient will receive email &amp; WhatsApp notifications.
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
                {(availableSlotsQuery.data || []).filter((s) => s.available !== false && new Date(s.startTime).getTime() > Date.now()).length === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    No open slots found — switch to &quot;Custom Date &amp; Time&quot; above to reschedule directly.
                  </p>
                )}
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
                placeholder="e.g., Patient requested evening slot"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              disabled={rescheduleMutation.isPending}
              onClick={() => setAptToReschedule(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                rescheduleMutation.isPending ||
                (rescheduleMode === "slot" ? !rescheduleSlotId : !rescheduleDate || !rescheduleTime.trim())
              }
              onClick={() => {
                if (!aptToReschedule) return;
                rescheduleMutation.mutate({
                  id: aptToReschedule._id,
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

      <ClinicQrDialog open={showQrDialog} onOpenChange={setShowQrDialog} />
    </motion.div>
  );
}
