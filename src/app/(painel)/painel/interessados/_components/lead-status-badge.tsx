import { Badge } from "@/components/ui/badge";
import { LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/lead-options";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<LeadStatus, string> = {
  new: "bg-highlight text-highlight-foreground",
  in_progress: "bg-primary/15 text-primary",
  visit_scheduled: "bg-primary/15 text-primary",
  negotiating: "bg-primary text-primary-foreground",
  converted: "bg-emerald-600 text-white dark:bg-emerald-500",
  lost: "bg-muted text-muted-foreground",
};

export function LeadStatusBadge({ status, className }: { status: LeadStatus; className?: string }) {
  return <Badge className={cn(STATUS_STYLES[status], className)}>{LEAD_STATUS_LABELS[status]}</Badge>;
}
