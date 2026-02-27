"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Location } from "@prisma/client";
import { createTicketSchema, type CreateTicketInput } from "@/lib/validations/ticket";

const TICKET_TYPES: { value: CreateTicketInput["type"]; label: string }[] = [
  { value: "MAINTENANCE", label: "Maintenance / Facilities" },
  { value: "HR_NEW_HIRE", label: "HR — New hire" },
  { value: "HR_TERMINATION", label: "HR — Termination" },
  { value: "HR_PAY_CHANGE", label: "HR — Pay change" },
  { value: "MARKETING", label: "Marketing" },
];

const PRIORITIES: { value: CreateTicketInput["priority"]; label: string }[] = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
];

type Props = { locations: Location[]; userId: string };

export function CreateTicketForm({ locations }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<CreateTicketInput["type"]>("MAINTENANCE");
  const [priority, setPriority] = useState<CreateTicketInput["priority"]>("MEDIUM");
  const [locationId, setLocationId] = useState<string>("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const data: CreateTicketInput = {
      type,
      title: (fd.get("title") as string) ?? "",
      description: (fd.get("description") as string) ?? "",
      priority,
      locationId: locationId || undefined,
    };
    const parsed = createTicketSchema.safeParse(data);
    if (!parsed.success) {
      setError(parsed.error.flatten().formErrors[0] ?? "Invalid input");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.message ?? "Failed to create ticket");
        return;
      }
      const { id } = await res.json();
      router.push(`/dashboard/tickets/${id}`);
      router.refresh();
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Submit a request</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <Select name="type" required value={type} onValueChange={(v) => setType(v as CreateTicketInput["type"])}>
              <SelectTrigger id="type">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {TICKET_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required maxLength={200} placeholder="Brief summary" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              required
              rows={4}
              placeholder="Details of your request"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="priority">Priority</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as CreateTicketInput["priority"])}>
              <SelectTrigger id="priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {locations.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="locationId">Location (optional)</Label>
              <Select value={locationId} onValueChange={setLocationId}>
                <SelectTrigger id="locationId">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Button type="submit" disabled={loading}>
            {loading ? "Creating…" : "Create ticket"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
