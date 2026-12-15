import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Check, Copy, Download, ExternalLink, Printer, QrCode } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function getDefaultCheckinUrl() {
  const configured = import.meta.env.VITE_PUBLIC_WEB_URL;
  if (configured) {
    return `${String(configured).replace(/\/+$/, "")}/clinic-checkin`;
  }
  return "https://mdshomoeopathy.com/clinic-checkin";
}

export function ClinicQrDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [checkinUrl, setCheckinUrl] = useState(getDefaultCheckinUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !checkinUrl.trim()) return;
    let active = true;
    QRCode.toDataURL(checkinUrl.trim(), {
      width: 320,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, checkinUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(checkinUrl.trim());
      setCopied(true);
      toast.success("Check-in link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const generatePosterDataUrl = async (): Promise<string> => {
    const qrImgSrc = await QRCode.toDataURL(checkinUrl.trim(), {
      width: 480,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    });

    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 1040;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 12;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = "#0f766e";
    ctx.fillRect(24, 24, canvas.width - 48, 170);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 38px 'Segoe UI', sans-serif";
    ctx.fillText("MD's HOMOEOPATHY", canvas.width / 2, 95);
    ctx.font = "22px 'Segoe UI', sans-serif";
    ctx.fillText("Walk-in Patient Check-In & Registration", canvas.width / 2, 145);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 30px 'Segoe UI', sans-serif";
    ctx.fillText("Scan QR Code with Your Phone Camera", canvas.width / 2, 265);

    ctx.fillStyle = "#475569";
    ctx.font = "20px 'Segoe UI', sans-serif";
    ctx.fillText("Fill your Name, Mobile, Age & Health Concern directly", canvas.width / 2, 305);

    const qrImg = new Image();
    await new Promise<void>((resolve, reject) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = () => reject(new Error("QR load failed"));
      qrImg.src = qrImgSrc;
    });
    ctx.drawImage(qrImg, (canvas.width - 460) / 2, 345, 460, 460);

    ctx.fillStyle = "#0f766e";
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.fillText(checkinUrl.trim(), canvas.width / 2, 860);

    ctx.fillStyle = "#64748b";
    ctx.font = "18px 'Segoe UI', sans-serif";
    ctx.fillText("Instant Patient ID generation · No manual form waiting", canvas.width / 2, 920);

    return canvas.toDataURL("image/png");
  };

  const handleDownloadPoster = async () => {
    try {
      const dataUrl = await generatePosterDataUrl();
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = "MDS_Homoeopathy_Clinic_QR_Poster.png";
      a.click();
      toast.success("QR Poster downloaded!");
    } catch {
      toast.error("Failed to generate QR poster");
    }
  };

  const handlePrintPoster = async () => {
    try {
      const dataUrl = await generatePosterDataUrl();
      const win = window.open("", "_blank");
      if (!win) return;
      win.document.write(
        `<html><head><title>Clinic QR Check-in Poster</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}img{max-width:100%;max-height:98vh}</style></head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`,
      );
      win.document.close();
    } catch {
      toast.error("Failed to open print preview");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            Clinic Walk-in QR Check-In
          </DialogTitle>
          <DialogDescription>
            Patients can scan this QR code at the clinic reception to fill their own details. Their Patient ID & check-in appear automatically in your dashboard.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col items-center justify-center rounded-xl border bg-white p-5 shadow-inner">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Clinic Check-In QR Code" className="h-56 w-56 rounded" />
            ) : (
              <div className="flex h-56 w-56 items-center justify-center text-xs text-muted-foreground">
                Generating QR...
              </div>
            )}
            <p className="mt-2 text-xs font-semibold text-slate-700">
              Scan to Register & Check-In
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Check-In Page URL</label>
            <div className="flex gap-2">
              <Input
                value={checkinUrl}
                onChange={(e) => setCheckinUrl(e.target.value)}
                className="text-xs font-mono"
              />
              <Button type="button" size="icon" variant="outline" onClick={handleCopy} title="Copy link">
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button type="button" size="icon" variant="outline" asChild title="Open check-in form">
                <a href={checkinUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t">
            <Button type="button" variant="outline" size="sm" onClick={handlePrintPoster}>
              <Printer className="mr-1.5 h-4 w-4" /> Print Poster
            </Button>
            <Button type="button" size="sm" onClick={handleDownloadPoster}>
              <Download className="mr-1.5 h-4 w-4" /> Download Poster (PNG)
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
