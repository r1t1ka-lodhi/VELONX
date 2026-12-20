import { z } from "zod";

/**
 * Schema for creating a new event
 */
export const createEventSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200, "Title must not exceed 200 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  type: z.enum(["HACKATHON", "WORKSHOP", "WEBINAR"], {
    message: "Type must be HACKATHON, WORKSHOP, or WEBINAR",
  }),
  date: z.string().datetime("Invalid date format, must be ISO 8601"),
  endDate: z.string().datetime("Invalid end date format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
  location: z.string().max(200, "Location must not exceed 200 characters").optional().nullable().transform((val) => val ?? undefined),
  meetingLink: z.httpUrl("Enter a valid meeting link").nullable().optional(),
  imageUrl: z.string().url("Invalid image URL").optional().nullable().transform((val) => val ?? undefined),
  posterUrl: z.string().url("Invalid poster URL").optional().nullable().transform((val) => val ?? undefined),
  maxSeats: z.number().int("Max seats must be an integer").positive("Max seats must be positive").optional().nullable(),
  whoCanParticipate: z.string().optional().nullable(),
  howItWorks: z.string().optional().nullable(),
  status: z.enum(["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED"]).default("UPCOMING"),
  registrationDeadline: z.string().datetime("Invalid registration deadline format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
  registrationManuallyClosedAt: z.string().datetime("Invalid manual closure date format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
}).refine(
  (data) => {
    // Validate that date is in the future
    const eventDate = new Date(data.date);
    return eventDate > new Date();
  },
  {
    message: "Event date must be in the future",
    path: ["date"],
  }
).refine(
  (data) => {
    // Validate that endDate is after date if provided
    if (data.endDate) {
      const startDate = new Date(data.date);
      const endDate = new Date(data.endDate);
      return endDate > startDate;
    }
    return true;
  },
  {
    message: "End date must be after start date",
    path: ["endDate"],
  }
).refine(
  (data) => {
    // Validate that registrationDeadline is before event date if provided
    if (data.registrationDeadline) {
      const eventDate = new Date(data.date);
      const deadline = new Date(data.registrationDeadline);
      return deadline < eventDate;
    }
    return true;
  },
  {
    message: "Registration deadline must be before event start date",
    path: ["registrationDeadline"],
  }
);

/**
 * Schema for updating an event
 */
export const updateEventSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200, "Title must not exceed 200 characters").optional(),
  description: z.string().min(10, "Description must be at least 10 characters").optional(),
  type: z.enum(["HACKATHON", "WORKSHOP", "WEBINAR"]).optional(),
  date: z.string().datetime("Invalid date format, must be ISO 8601").optional(),
  endDate: z.string().datetime("Invalid end date format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
  location: z.string().max(200, "Location must not exceed 200 characters").optional().nullable().transform((val) => val ?? undefined),
  meetingLink: z.httpUrl("Enter a valid meeting link").nullable().optional(),
  imageUrl: z.string().url("Invalid image URL").optional().nullable().transform((val) => val ?? undefined),
  posterUrl: z.string().url("Invalid poster URL").optional().nullable().transform((val) => val ?? undefined),
  maxSeats: z.number().int("Max seats must be an integer").positive("Max seats must be positive").optional().nullable(),
  whoCanParticipate: z.string().optional().nullable(),
  howItWorks: z.string().optional().nullable(),
  status: z.enum(["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED"]).optional(),
  registrationDeadline: z.string().datetime("Invalid registration deadline format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
  registrationManuallyClosedAt: z.string().datetime("Invalid manual closure date format, must be ISO 8601").optional().nullable().transform((val) => val ?? undefined),
}).refine(
  (data) => {
    // Validate that registrationDeadline is before event date if both are provided
    if (data.registrationDeadline && data.date) {
      const eventDate = new Date(data.date);
      const deadline = new Date(data.registrationDeadline);
      return deadline < eventDate;
    }
    return true;
  },
  {
    message: "Registration deadline must be before event start date",
    path: ["registrationDeadline"],
  }
);

/**
 * Schema for event query parameters (filtering)
 */
export const eventQuerySchema = z.object({
  page: z.string().nullable().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  pageSize: z.string().nullable().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  type: z.enum(["HACKATHON", "WORKSHOP", "WEBINAR"]).nullable().optional().transform((val) => val ?? undefined),
  status: z.enum(["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED", "ACTIVE"]).nullable().optional().transform((val) => val ?? undefined),
  startDate: z.string().datetime().nullable().optional().transform((val) => val ?? undefined),
  endDate: z.string().datetime().nullable().optional().transform((val) => val ?? undefined),
});

/**
 * Type exports for TypeScript
 */
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;
