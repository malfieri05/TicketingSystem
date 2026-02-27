import type { TicketType } from "@prisma/client";

export type WorkflowStepDef = { name: string; department: string };

/**
 * Workflow definition per ticket type: ordered steps (assembly line / subtasks by department).
 * When a ticket is created, these steps are created as TicketStep records.
 */
export const WORKFLOWS: Record<TicketType, WorkflowStepDef[]> = {
  MAINTENANCE: [
    { name: "Facilities review", department: "Operations" },
    { name: "Repair / resolution", department: "Operations" },
  ],
  HR_NEW_HIRE: [
    { name: "Recruiter", department: "HR" },
    { name: "Onboarding", department: "HR" },
  ],
  HR_TERMINATION: [
    { name: "HR review", department: "HR" },
    { name: "Offboarding", department: "HR" },
  ],
  HR_PAY_CHANGE: [
    { name: "HR approval", department: "HR" },
    { name: "Payroll", department: "HR" },
  ],
  MARKETING: [
    { name: "Marketing team", department: "Marketing" },
  ],
};

export function getStepsForType(type: TicketType): WorkflowStepDef[] {
  return WORKFLOWS[type] ?? [{ name: "Review", department: "General" }];
}

/** Get department label for a step by ticket type and step order (1-based). */
export function getDepartmentForStep(type: TicketType, stepOrder: number): string {
  const steps = getStepsForType(type);
  const step = steps[stepOrder - 1];
  return step?.department ?? "General";
}
