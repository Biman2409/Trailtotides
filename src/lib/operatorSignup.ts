import { MIN_PASSWORD } from "@/lib/password";
import { SAY } from "@/lib/messages";
import { z } from "zod";

/** A company's website as people type it ("summit.com" is fine). Anything that isn't a web address is refused:
 *  it's shown as a link on public pages. */
export const websiteSchema = z.union([
  z.literal(""),
  z.string().trim().max(300)
    .transform((u) => (!u || /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `https://${u}`))
    .refine((u) => !u || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u), "That website doesn't look right. Use an address like example.com."),
]);

// Every operator sign-up field, checked before an account is created or an email is sent
export function operatorSignupSchema(supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") {
  const logoPrefix = `${supabaseUrl}/storage/v1/object/public/operator-profiles/`;
  return z.object({
    contact_name: z.string().trim().min(2, "Enter your name.").max(80, "Keep your name under 80 characters."),
    company_name: z.string().trim().min(2, "Enter your company name.").max(120, "Keep the company name under 120 characters."),
    email: z.string().trim().toLowerCase().email(SAY.emailInvalid).max(254),
    country_code: z.string().regex(/^\+\d{1,4}$/, "Choose a country code."),
    phone: z.string().transform((s) => s.replace(/[\s-]/g, "")).pipe(z.string().regex(/^\d{6,15}$/, "That phone number doesn't look right. Use 6 to 15 digits.")),
    website: websiteSchema,
    // Only a logo uploaded through /api/operator-logo, never an image hosted elsewhere
    logo_url: z.union([z.literal(""), z.string().max(500).refine((u) => !!supabaseUrl && u.startsWith(logoPrefix), "Upload the logo again.")]),
    password: z.string().min(MIN_PASSWORD, SAY.passwordShort(MIN_PASSWORD)).max(200),
  });
}
