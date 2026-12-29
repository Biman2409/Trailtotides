"use server";

import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/authz";
import { callbackLink } from "@/lib/authLinks";
import { sendVerificationEmail } from "@/lib/email";
import { parseEmail, requestEmailChange } from "@/lib/emailChangeRequest";
import { rateLimitShared } from "@/lib/rateLimit";
import { operatorSignupSchema } from "@/lib/operatorSignup";

// Operator sign-up creates an account and sends an email, so it gets the same per-IP limit as
// traveller sign-up (5 per 15 minutes), and every field is checked before anything is created

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

// ─── Storage-based operator system ───────────────────────────────────────────
// Uses Supabase Storage buckets (operator-profiles, operator-submissions)
// instead of DB tables so no SQL migrations are needed.
// Each operator's profile is a JSON file: operator-profiles/{userId}.json
// Each submission is a JSON file: operator-submissions/{id}.json

export type OperatorProfile = {
  id: string;
  user_id: string;
  contact_name: string;
  company_name: string;
  email: string;
  phone: string;
  website: string | null;
  logo_url: string | null;
  /** "pending" until an admin approves the operator's first listing. Only approved operators
   *  receive travellers' quote requests (api/quotes), so a sign-up can't claim another
   *  company's name and read its enquiries. Older files may lack the field: treat as pending. */
  status: "pending" | "approved";
  created_at: string;
};

export type OperatorSubmission = {
  id: string;
  operator_id: string;
  company_name: string;
  adventure_slug: string;
  operator_name: string;
  price_from: string;
  website: string | null;
  exact_dates: string[];
  notes: string | null;
  cloakroom: boolean;
  cloakroom_charge: string | null;
  offloading: boolean;
  offloading_charge: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function readJsonFile(
  adminClient: Awaited<ReturnType<typeof createAdminClient>>,
  bucket: string,
  path: string
): Promise<unknown | null> {
  const { data } = await adminClient.storage.from(bucket).download(path);
  if (!data) return null;
  try {
    return JSON.parse(await data.text());
  } catch {
    return null;
  }
}

async function writeJsonFile(
  adminClient: Awaited<ReturnType<typeof createAdminClient>>,
  bucket: string,
  path: string,
  obj: unknown
): Promise<void> {
  const blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
  await adminClient.storage.from(bucket).upload(path, blob, { upsert: true });
  // Every operator write goes through here, so the cached lists below are dropped right away
  revalidateTag(OPERATOR_DATA_TAG);
}

// Operator profiles and listings are JSON files in Storage. Reading them means listing and
// downloading every file, so the lists are cached and only rebuilt after a write (or hourly).
const OPERATOR_DATA_TAG = "operator-data";

async function listAllFiles(
  adminClient: Awaited<ReturnType<typeof createAdminClient>>,
  bucket: string
): Promise<{ name: string }[]> {
  const { data } = await adminClient.storage
    .from(bucket)
    .list("", { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  return (data ?? []).filter((f) => f.name.endsWith(".json"));
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function getOperatorProfile(userId: string): Promise<OperatorProfile | null> {
  const adminClient = createAdminClient();
  return readJsonFile(adminClient, "operator-profiles", `${userId}.json`) as Promise<OperatorProfile | null>;
}

const cachedOperatorProfiles = unstable_cache(async (): Promise<OperatorProfile[]> => {
  const adminClient = createAdminClient();
  const files = await listAllFiles(adminClient, "operator-profiles");
  const profiles = await Promise.all(
    files.map((f) => readJsonFile(adminClient, "operator-profiles", f.name))
  );
  return profiles.filter(Boolean) as OperatorProfile[];
}, ["operator-profiles"], { tags: [OPERATOR_DATA_TAG], revalidate: 3600 });

export async function getAllOperatorProfiles(): Promise<OperatorProfile[]> {
  return cachedOperatorProfiles();
}

const cachedOperatorSubmissions = unstable_cache(async (): Promise<OperatorSubmission[]> => {
  const adminClient = createAdminClient();
  const files = await listAllFiles(adminClient, "operator-submissions");
  const subs = await Promise.all(
    files.map((f) => readJsonFile(adminClient, "operator-submissions", f.name))
  );
  const result = subs.filter(Boolean) as OperatorSubmission[];
  return result.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}, ["operator-submissions"], { tags: [OPERATOR_DATA_TAG], revalidate: 3600 });

export async function getAllOperatorSubmissions(): Promise<OperatorSubmission[]> {
  return cachedOperatorSubmissions();
}

export async function getSubmissionsForOperator(operatorId: string): Promise<OperatorSubmission[]> {
  const all = await getAllOperatorSubmissions();
  return all.filter((s) => s.operator_id === operatorId);
}

// ─── Server actions ───────────────────────────────────────────────────────────

export async function signUpOperator(formData: FormData) {
  const field = (k: string) => String(formData.get(k) ?? "");
  const parsed = operatorSignupSchema().safeParse({
    contact_name: field("contact_name"),
    company_name: field("company_name"),
    email: field("email"),
    country_code: field("country_code") || "+91",
    phone: field("phone"),
    website: field("website"),
    logo_url: field("logo_url"),
    password: field("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Some fields are missing or invalid." };

  const { allowed } = await rateLimitShared(`operator-signup:${await clientIp()}`, 5, 15 * 60 * 1000);
  if (!allowed) return { error: "Too many sign-ups from here. Try again in a few minutes." };

  const adminClient = createAdminClient();
  const { contact_name, company_name, email, password } = parsed.data;
  const phone = `${parsed.data.country_code}${parsed.data.phone}`;
  const website = parsed.data.website || null;
  const logo_url = parsed.data.logo_url || null;

  // Same as traveller sign-up: the account starts unverified and the emailed link opens it
  const { data, error: signUpError } = await adminClient.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: { data: { full_name: contact_name, role: "operator", company_name } },
  });

  if (signUpError || !data?.properties?.hashed_token) {
    if (signUpError && /already|registered|exists/i.test(signUpError.message)) {
      return { error: "There's already an account with this email. Log in, or reset your password." };
    }
    return { error: signUpError?.message ?? "Failed to create account." };
  }

  const userId = data.user.id;
  const link = await callbackLink(data.properties.hashed_token, "signup", "/auth/operator-dashboard");
  const sent = await sendVerificationEmail(email, link, contact_name.trim().split(/\s+/)[0] || "there");
  if ("error" in sent) {
    console.error("operator verification email failed:", sent.error);
    await adminClient.auth.admin.deleteUser(userId);
    return { error: "We couldn't send the verification email. Please try again in a moment." };
  }

  const profile: OperatorProfile = {
    id: userId,
    user_id: userId,
    contact_name,
    company_name,
    email,
    phone,
    website,
    logo_url,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  await writeJsonFile(adminClient, "operator-profiles", `${userId}.json`, profile);

  // Set role = "operator" in the profiles table
  await adminClient.from("profiles").upsert({
    id: userId,
    full_name: contact_name,
    email,
    phone,
    role: "operator",
    created_at: new Date().toISOString(),
  }, { onConflict: "id" });

  return { success: `Almost there: we've emailed a verification link to ${email}. Open it to sign in and start listing adventures.`, userId };
}

export async function submitOperatorUpdate(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const adminClient = createAdminClient();
  const profile = await getOperatorProfile(user.id);
  if (!profile) return { error: "Operator profile not found." };

  const adventure_slug = formData.get("adventure_slug") as string;
  const operator_name = formData.get("operator_name") as string;
  const price_from = formData.get("price_from") as string;
  const notes = (formData.get("notes") as string) || null;
  const cloakroom = formData.get("cloakroom") === "true";
  const cloakroom_charge = (formData.get("cloakroom_charge") as string) || null;
  const offloading = formData.get("offloading") === "true";
  const offloading_charge = (formData.get("offloading_charge") as string) || null;
  let exact_dates: string[] = [];
  try {
    exact_dates = JSON.parse(formData.get("exact_dates") as string);
  } catch {
    exact_dates = [];
  }

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const submission: OperatorSubmission = {
    id,
    operator_id: user.id,
    company_name: profile.company_name,
    adventure_slug,
    operator_name,
    price_from,
    website: profile.website ?? null,
    exact_dates,
    notes,
    cloakroom,
    cloakroom_charge,
    offloading,
    offloading_charge,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  await writeJsonFile(adminClient, "operator-submissions", `${id}.json`, submission);
  return { success: "Update submitted for admin review." };
}

export type LiveOperator = {
  name: string;
  verified: boolean;
  priceFrom: string;
  googleRating: number;
  website?: string;
  departureDates?: string[];
  notes?: string | null;
  cloakroom?: boolean;
  cloakroom_charge?: string | null;
  offloading?: boolean;
  offloading_charge?: string | null;
};

/**
 * Returns all approved operator submissions for a given adventure slug,
 * shaped as LiveOperator records ready to render on the experience page.
 */
export async function getApprovedOperatorsForAdventure(adventureSlug: string): Promise<LiveOperator[]> {
  const all = await getAllOperatorSubmissions();
  const approved = all.filter(
    (s) => s.adventure_slug === adventureSlug && s.status === "approved"
  );

  if (!approved.length) return [];
  const profiles = new Map((await getAllOperatorProfiles()).map((p) => [p.user_id, p]));

  return Promise.all(
    approved.map(async (sub) => {
      // The website comes from the operator's profile (the cached list, not a file per listing)
      const profile = profiles.get(sub.operator_id) ?? null;

      const priceNum = parseInt(sub.price_from.replace(/[^\d]/g, ""), 10);
      const priceFrom = isNaN(priceNum)
        ? sub.price_from
        : `₹${priceNum.toLocaleString("en-IN")}`;

      return {
        name: sub.operator_name,
        // An approved listing is not a verified operator: the badge comes only from our own check
        verified: false,
        priceFrom,
        googleRating: 0,
        website: sub.website ?? profile?.website ?? undefined,
        departureDates: sub.exact_dates ?? [],
        notes: sub.notes,
        cloakroom: sub.cloakroom ?? false,
        cloakroom_charge: sub.cloakroom_charge ?? null,
        offloading: sub.offloading ?? false,
        offloading_charge: sub.offloading_charge ?? null,
      } satisfies LiveOperator;
    })
  );
}

export async function updateOperatorSubmission(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const adminClient = createAdminClient();
  const submissionId = formData.get("submission_id") as string;

  const existing = (await readJsonFile(
    adminClient, "operator-submissions", `${submissionId}.json`
  )) as OperatorSubmission | null;

  if (!existing) return { error: "Submission not found." };
  if (existing.operator_id !== user.id) return { error: "Not authorised." };

  const price_from = formData.get("price_from") as string;
  const notes = (formData.get("notes") as string) || null;
  let exact_dates: string[] = [];
  try { exact_dates = JSON.parse(formData.get("exact_dates") as string); } catch { exact_dates = []; }

  await writeJsonFile(adminClient, "operator-submissions", `${submissionId}.json`, {
    ...existing,
    price_from,
    notes,
    exact_dates,
    status: "pending", // re-submit for review on any edit
  });
  // An approved listing is hidden again until re-approved
  if (existing.status === "approved") revalidatePath(`/experiences/${existing.adventure_slug}`);

  return { success: "Changes submitted for review." };
}

export async function updateOperatorProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const adminClient = createAdminClient();
  const existing = await getOperatorProfile(user.id);
  if (!existing) return { error: "Operator profile not found." };

  const field = (name: string) => String(formData.get(name) ?? "").trim();
  const contact_name = field("contact_name");
  const company_name = field("company_name");
  if (!contact_name || contact_name.length > 100) return { error: "Enter your name, up to 100 characters." };
  if (!company_name || company_name.length > 100) return { error: "Enter your company name, up to 100 characters." };
  const email = parseEmail(formData.get("email"));
  if (!email) return { error: "Enter a valid email address." };
  const phone = field("phone");
  const website = field("website") || null;

  const updated: OperatorProfile = {
    ...existing,
    contact_name,
    company_name,
    // A new address waits for its confirmation link (syncOperatorEmail)
    phone,
    website,
  };

  await writeJsonFile(adminClient, "operator-profiles", `${user.id}.json`, updated);

  // Keep auth user metadata in sync
  await adminClient.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      full_name: contact_name,
      company_name,
    },
  });

  if (email !== user.email && email !== existing.email) {
    const asked = await requestEmailChange(user, email);
    if ("error" in asked) return { error: `Your other details are saved. ${asked.error}` };
    return { success: "Profile updated.", notice: asked.notice };
  }
  return { success: "Profile updated." };
}

/** Copies the signed-in operator's confirmed address into their operator profile. Takes no address:
 *  everything exported here can be called from a browser. */
export async function syncOperatorEmail() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return;
  const existing = await getOperatorProfile(user.id);
  if (!existing || existing.email === user.email) return;
  await writeJsonFile(createAdminClient(), "operator-profiles", `${user.id}.json`, { ...existing, email: user.email });
}

export async function approveOperatorSubmission(submissionId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const adminClient = createAdminClient();
  const sub = (await readJsonFile(
    adminClient,
    "operator-submissions",
    `${submissionId}.json`
  )) as OperatorSubmission | null;
  if (!sub) return { error: "Submission not found." };

  await writeJsonFile(adminClient, "operator-submissions", `${submissionId}.json`, {
    ...sub,
    status: "approved",
  });

  // Ensure the operator's profile row has role = "operator"
  await adminClient.from("profiles").update({ role: "operator" }).eq("id", sub.operator_id);

  // Approving their first listing approves the operator too (an admin has now looked at them)
  const profile = await getOperatorProfile(sub.operator_id);
  if (profile && profile.status !== "approved") {
    await writeJsonFile(adminClient, "operator-profiles", `${sub.operator_id}.json`, { ...profile, status: "approved" });
  }

  // The adventure page is cached; show the new operator now
  revalidatePath(`/experiences/${sub.adventure_slug}`);
  return { success: "Approved." };
}

export async function rejectOperatorSubmission(submissionId: string) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const adminClient = createAdminClient();
  const sub = (await readJsonFile(
    adminClient,
    "operator-submissions",
    `${submissionId}.json`
  )) as OperatorSubmission | null;
  if (!sub) return { error: "Submission not found." };

  await writeJsonFile(adminClient, "operator-submissions", `${submissionId}.json`, {
    ...sub,
    status: "rejected",
  });
  revalidatePath(`/experiences/${sub.adventure_slug}`);
  return { success: "Rejected." };
}
