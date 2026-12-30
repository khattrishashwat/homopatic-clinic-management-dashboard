import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { settingsApi } from "@/services/adminApi";
import { getAssetUrl } from "@/utils/httpsclient";

export const Route = createFileRoute("/_dashboard/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);

  const [siteQuery, appointmentQuery, paymentQuery, notificationQuery, chatbotQuery] = useQueries({
    queries: [
      { queryKey: ["settings", "site"], queryFn: settingsApi.getSite },
      { queryKey: ["settings", "appointment"], queryFn: settingsApi.getAppointment },
      { queryKey: ["settings", "payment"], queryFn: settingsApi.getPayment },
      { queryKey: ["settings", "notification"], queryFn: settingsApi.getNotification },
      { queryKey: ["settings", "chatbot"], queryFn: settingsApi.getChatbot },
    ],
  });

  const saveMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const siteForm = new FormData();
      siteForm.append("site_name", String(formData.get("site_name") || ""));
      siteForm.append("phone", String(formData.get("site_phone") || ""));
      siteForm.append("email", String(formData.get("site_email") || ""));
      siteForm.append("address", String(formData.get("site_address") || ""));
      siteForm.append("city", String(formData.get("site_city") || ""));
      siteForm.append("state", String(formData.get("site_state") || ""));
      siteForm.append("postal_code", String(formData.get("site_postal_code") || ""));
      siteForm.append("about_us", String(formData.get("site_about_us") || ""));
      if (logoFile) siteForm.append("logo", logoFile);
      if (faviconFile) siteForm.append("favicon", faviconFile);
      await settingsApi.updateSite(siteForm);

      await settingsApi.updateAppointment({
        slot_duration: Number(formData.get("slot_duration") || 30),
        advance_booking_days: Number(formData.get("advance_booking_days") || 30),
        enable_online_booking: formData.get("enable_online_booking") === "on",
        pricing: {
          online_15_days: Number(formData.get("pricing_online_15_days") || 500),
          online_7_days: Number(formData.get("pricing_online_15_days") || 500),
          online_1_month: Number(formData.get("pricing_online_1_month") || 1000),
          offline: Number(formData.get("pricing_offline") || 200),
          delivery_included: true,
        },
      });
      await settingsApi.updatePayment({
        razorpay_key_id: String(formData.get("razorpay_key_id") || ""),
        enable_payments: formData.get("enable_payments") === "on",
        enable_appointment_payment: formData.get("enable_appointment_payment") === "on",
      });
      await settingsApi.updateNotification({
        enable_whatsapp: formData.get("enable_whatsapp") === "on",
        enable_sms: formData.get("enable_sms") === "on",
        enable_email: formData.get("enable_email") === "on",
      });
      await settingsApi.updateChatbot({
        enabled: formData.get("enable_chatbot") === "on",
        welcome_message: String(formData.get("chatbot_welcome_message") || ""),
        suggested_questions: String(formData.get("chatbot_suggested_questions") || "")
          .split("\n")
          .map((q) => q.trim())
          .filter(Boolean),
      });
    },
    onSuccess: () => {
      toast.success("Settings saved successfully");
      setLogoFile(null);
      setFaviconFile(null);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to save settings");
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveMutation.mutate(new FormData(event.currentTarget));
  };

  const site = (siteQuery.data || {}) as Record<string, any>;
  const appointment = appointmentQuery.data || {};
  const pricing = (appointment as any).pricing || {};
  const payment = paymentQuery.data || {};
  const notification = notificationQuery.data || {};
  const chatbot = chatbotQuery.data || {
    enabled: true,
    welcome_message: "Hello! I am your HomeoCare Assistant. How can I help you today?",
    suggested_questions: [
      "How do I book an appointment?",
      "What homeopathic remedies work for hair fall?",
      "What are the clinic consultation hours?",
      "How should I take homeopathic medicines?",
    ],
  };

  return (
    <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-6" onSubmit={handleSubmit}>
      <h1 className="text-2xl font-bold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Clinic Profile &amp; Branding</CardTitle>
          <p className="text-xs text-muted-foreground">Manage clinic name, contact information, address, logo, and favicon</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="site_name">Clinic / Site Name</Label>
              <Input id="site_name" name="site_name" defaultValue={String(site.site_name || "MD's Homoeopathy")} />
            </div>
            <div>
              <Label htmlFor="site_phone">Clinic Phone</Label>
              <Input id="site_phone" name="site_phone" defaultValue={String(site.phone || "")} />
            </div>
            <div>
              <Label htmlFor="site_email">Clinic Email</Label>
              <Input id="site_email" name="site_email" type="email" defaultValue={String(site.email || "")} />
            </div>
            <div>
              <Label htmlFor="site_address">Street Address</Label>
              <Input id="site_address" name="site_address" defaultValue={String(site.address || "")} />
            </div>
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <Label htmlFor="site_city">City</Label>
                <Input id="site_city" name="site_city" defaultValue={String(site.city || "")} />
              </div>
              <div>
                <Label htmlFor="site_state">State</Label>
                <Input id="site_state" name="site_state" defaultValue={String(site.state || "")} />
              </div>
              <div>
                <Label htmlFor="site_postal_code">PIN Code</Label>
                <Input id="site_postal_code" name="site_postal_code" defaultValue={String(site.postal_code || "")} />
              </div>
            </div>
          </div>
          <div>
            <Label htmlFor="site_about_us">About Clinic</Label>
            <Textarea id="site_about_us" name="site_about_us" rows={2} defaultValue={String(site.about_us || "")} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="site_logo">Clinic Logo</Label>
              {site.logo_url && (
                <img src={getAssetUrl(site.logo_url)} alt="Clinic Logo" className="h-12 w-auto rounded border p-1 bg-muted/30" />
              )}
              <Input id="site_logo" type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="site_favicon">Website Favicon</Label>
              {site.favicon_url && (
                <img src={getAssetUrl(site.favicon_url)} alt="Favicon" className="h-10 w-10 rounded border p-1 bg-muted/30" />
              )}
              <Input id="site_favicon" type="file" accept="image/*" onChange={(e) => setFaviconFile(e.target.files?.[0] || null)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Appointment Settings</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Slot Duration (minutes)</Label><Input name="slot_duration" type="number" defaultValue={String(appointment.slot_duration || 30)} /></div>
            <div><Label>Advance Booking Days</Label><Input name="advance_booking_days" type="number" defaultValue={String(appointment.advance_booking_days || 30)} /></div>
          </div>
          <SwitchField id="enable_online_booking" label="Enable Online Booking" defaultChecked={Boolean(appointment.enable_online_booking ?? true)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appointment Pricing</CardTitle>
          <p className="text-xs text-muted-foreground">Single source of truth for online subscription plans and offline consultation</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="pricing_online_15_days">Online - 15 Days (₹)</Label>
              <Input
                id="pricing_online_15_days"
                name="pricing_online_15_days"
                type="number"
                defaultValue={String(pricing.online_15_days || pricing.online_7_days || 500)}
              />
              <span className="text-[11px] text-muted-foreground mt-1 block">Includes medicines + delivery</span>
            </div>
            <div>
              <Label htmlFor="pricing_online_1_month">Online - 1 Month (₹)</Label>
              <Input
                id="pricing_online_1_month"
                name="pricing_online_1_month"
                type="number"
                defaultValue={String(pricing.online_1_month || 1000)}
              />
              <span className="text-[11px] text-muted-foreground mt-1 block">Includes medicines + delivery</span>
            </div>
            <div>
              <Label htmlFor="pricing_offline">Offline Appointment (₹)</Label>
              <Input
                id="pricing_offline"
                name="pricing_offline"
                type="number"
                defaultValue={String(pricing.offline || 200)}
              />
              <span className="text-[11px] text-muted-foreground mt-1 block">In-person clinic consultation</span>
            </div>
          </div>

          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground border border-border">
            <strong>Delivery Charges:</strong> Included in Online Plans. No additional delivery charge added at checkout.
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Website Chatbot Assistant</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <SwitchField
            id="enable_chatbot"
            label="Enable Assistant on Website"
            defaultChecked={Boolean(chatbot?.enabled ?? true)}
          />
          <div>
            <Label htmlFor="chatbot_welcome_message">Welcome Message</Label>
            <Textarea
              id="chatbot_welcome_message"
              name="chatbot_welcome_message"
              rows={2}
              defaultValue={chatbot?.welcome_message}
            />
          </div>
          <div>
            <Label htmlFor="chatbot_suggested_questions">Suggested Questions (one per line)</Label>
            <Textarea
              id="chatbot_suggested_questions"
              name="chatbot_suggested_questions"
              rows={4}
              placeholder="How do I book an appointment?&#10;What homeopathic remedies work for hair fall?"
              defaultValue={(chatbot?.suggested_questions || []).join("\n")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Notifications</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <SwitchField id="enable_whatsapp" label="Enable WhatsApp" defaultChecked={Boolean(notification.enable_whatsapp ?? true)} />
          <SwitchField id="enable_sms" label="Enable SMS" defaultChecked={Boolean(notification.enable_sms ?? true)} />
          <SwitchField id="enable_email" label="Enable Email" defaultChecked={Boolean(notification.enable_email ?? true)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Payment Settings</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><Label>Razorpay Key ID</Label><Input name="razorpay_key_id" placeholder="rzp_live_xxxxx" type="password" /></div>
          <SwitchField id="enable_payments" label="Enable Online Payments" defaultChecked={Boolean(payment.enable_payments)} />
          <SwitchField id="enable_appointment_payment" label="Enable Appointment Payment" defaultChecked={Boolean(payment.enable_appointment_payment)} />
        </CardContent>
      </Card>

      <Button type="submit" disabled={saveMutation.isPending}>
        {saveMutation.isPending ? "Saving..." : "Save Settings"}
      </Button>
    </motion.form>
  );
}

function SwitchField({ id, label, defaultChecked }: { id: string; label: string; defaultChecked: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Switch id={id} name={id} defaultChecked={defaultChecked} />
      <Label htmlFor={id} className="cursor-pointer">{label}</Label>
    </div>
  );
}
