import { z } from "zod";

export const SERVICE_TYPES = [
  "Home Cleaning",
  "Plumbing",
  "Electrical",
  "AC Repair",
  "Pest Control",
  "Other",
] as const;

export const LANGUAGES = ["English", "Hindi"] as const;
export const REQUEST_STATUSES = ["new", "contacted", "matched", "closed"] as const;

export type ServiceType = (typeof SERVICE_TYPES)[number];
export type RequestLanguage = (typeof LANGUAGES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

const preferredDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid preferred date.")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Choose a valid preferred date.")
  .refine((value) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(value) >= today;
  }, "Preferred date cannot be in the past.");

export const requestFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be 100 characters or fewer."),
  phone: z
    .string()
    .trim()
    .min(8, "Enter a valid phone number.")
    .max(20, "Phone number must be 20 characters or fewer.")
    .regex(/^\+?[0-9][0-9()\-\s]{6,19}$/, "Enter a valid phone number."),
  serviceType: z.enum(SERVICE_TYPES, {
    error: "Select a service type.",
  }),
  cityArea: z
    .string()
    .trim()
    .min(2, "Enter your city or area.")
    .max(120, "City or area must be 120 characters or fewer."),
  preferredDate: preferredDateSchema,
  language: z.enum(LANGUAGES, {
    error: "Select a preferred language.",
  }),
  notes: z.string().trim().max(1000, "Notes must be 1000 characters or fewer.").optional(),
  website: z.string().optional(),
});

export type RequestFormValues = z.infer<typeof requestFormSchema>;

export const requestFormDefaults: RequestFormValues = {
  name: "",
  phone: "",
  serviceType: "Home Cleaning",
  cityArea: "",
  preferredDate: "",
  language: "English",
  notes: "",
  website: "",
};
