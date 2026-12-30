// Who can delete their own account in Settings, and what they're asked first.

export const DELETE_WORD = "DELETE";

type Rule = { allowed: true; needsPassword: boolean } | { allowed: false; why: string };

export function deletableBy(role: string | null | undefined, identities: { provider: string }[] | null | undefined): Rule {
  // Their listings and quote requests need sorting out with travellers first
  if (role === "operator") return { allowed: false, why: "Your account has listings on the site, so we close it with you. Email hello@trailtotides.com and we'll take care of it." };
  if (role === "admin") return { allowed: false, why: "Admin accounts can't be deleted here, so the site always has someone looking after it. Ask another admin to change your role first." };
  // Someone who only ever logs in with Google has no password to ask for
  const onlyGoogle = !!identities?.length && !identities.some((i) => i.provider === "email");
  return { allowed: true, needsPassword: !onlyGoogle };
}
