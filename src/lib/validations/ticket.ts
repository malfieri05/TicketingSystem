import { z } from "zod";

export const ticketTypeEnum = z.enum([
  "MAINTENANCE",
  "HR_NEW_HIRE",
  "HR_TERMINATION",
  "HR_PAY_CHANGE",
  "MARKETING",
]);

export const ticketStatusEnum = z.enum([
  "NEW",
  "IN_PROGRESS",
  "PENDING",
  "RESOLVED",
]);

export const ticketPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const createTicketSchema = z.object({
  type: ticketTypeEnum,
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(1, "Description is required"),
  priority: ticketPriorityEnum.default("MEDIUM"),
  locationId: z.string().optional(),
});

export const updateTicketStatusSchema = z.object({
  status: ticketStatusEnum,
});

export const addCommentSchema = z.object({
  body: z.string().min(1, "Comment cannot be empty"),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
export type AddCommentInput = z.infer<typeof addCommentSchema>;
