// The site's voice when something needs saying. Every message says what happened and what to do
// next; the wit comes second, and stays away from security, health data, deletions and money.
// Messages used in more than one place live here, so the same problem always reads the same.

export const SAY = {
  loggedOut: "You've been logged out. Log in again and carry on where you left off.",
  /** Our fault, nothing they can fix */
  oops: "We tripped over something on our side. Please try again in a moment.",
  offline: "We couldn't reach the site. Check your connection and try again.",
  /** The page sent something the server doesn't recognise, usually because it's been open for days */
  stale: "This page has gone a little stale. Refresh it and try again.",
  slowDown: "You're moving faster than we can keep up. Take a breather and try again in a few minutes.",
  gone: "That's already gone. Refresh the page to see the latest.",
  noAdventure: "We can't find that adventure. It may have moved, so try searching for it.",

  photoMissing: "No photo came through. Choose one and try again.",
  photoType: "We can't open that kind of file. Use a JPG, PNG or WebP photo.",
  photoFake: "That file says it's a photo, but we can't open it. Try another JPG, PNG or WebP.",
  photoTooBig: (mb: number) => `That photo weighs over ${mb} MB. Pack lighter and try a smaller one.`,
  photoTooMany: "That's a lot of uploads in one go. Take a breather and try again later.",
  photoFailed: "That photo didn't make it up the hill. Please try again.",

  emailInvalid: "That email doesn't look right. Check it for typos.",
  emailTaken: "There's already an account with this email. Log in, or reset your password.",
  emailNotSent: "We couldn't send the email just now, so nothing has been created. Please try again in a moment.",
  tooManySignUps: "That's a lot of sign-ups from one place. Please try again in a few minutes.",
  usernameTaken: (name: string) => `@${name} got here first. Try another username.`,
  usernameFree: (name: string) => `@${name} is all yours`,
  usernameUnchecked: "We couldn't check that username just now. Please try again in a moment.",

  passwordShort: (min: number) => `Your password needs at least ${min} characters. Go a little longer.`,
  passwordReused: "That's the password you already have. Choose a new one.",
  passwordWeak: "That password is too easy to guess. Try something longer, like three or four random words.",

  linkCopied: "Link copied. Pass it around the campfire.",
  linkNotCopied: "We couldn't copy the link. Copy it from the address bar instead.",
} as const;

/** What to show for a password the sign-in service turned down */
export function passwordProblem(error: { code?: string; message: string }): string {
  if (error.code === "same_password" || /different from the old/i.test(error.message)) return SAY.passwordReused;
  if (error.code === "weak_password" || /weak|guess|at least|should contain/i.test(error.message)) return SAY.passwordWeak;
  console.error("password not saved:", error.message);
  return "We couldn't save your new password, so your old one still works. Please try again in a moment.";
}

/** A form check's own message, unless it's the checker's default ("Too big: expected string…") */
export function formProblem(message: string | undefined): string {
  if (message && !/^(too (big|small)|invalid|expected|required|unrecogni[sz]ed)/i.test(message)) return message;
  return "Something on the form is missing or too long. Check it and try again.";
}

const EMPTY: Record<string, string> = {
  identifier: "Enter your username or email first.",
  password: "Your password goes here.",
  currentPassword: "Enter your current password first, so we know it's you.",
  newPassword: "Choose your new password.",
  confirmPassword: "Type your new password once more, to be sure.",
  full_name: "What should we call you?",
  contact_name: "Who are we talking to? Add your name.",
  company_name: "Every outfit needs a name. Add yours.",
  username: "Pick a username. It's your name on the trail.",
  email: "Add your email, so we can reach you.",
  phone: "Add a phone number, so we can reach you.",
};

/** What a form box says when it stops the form being sent; "" leaves it to the browser */
export function fieldProblem(field: { type: string; name: string; value: string; validity: Partial<ValidityState>; min?: string; max?: string; minLength?: number }): string {
  const v = field.validity;
  if (v.valueMissing) {
    if (EMPTY[field.name]) return EMPTY[field.name];
    if (field.type === "checkbox") return "Tick this box to carry on.";
    if (field.type === "email") return EMPTY.email;
    if (field.type === "date") return "Pick a date first.";
    if (field.type === "number") return "Add a number here.";
    if (field.type.startsWith("select")) return "Pick one from the list.";
    return "This one can't stay empty.";
  }
  if (v.typeMismatch && field.type === "email") return field.value.includes("@") ? SAY.emailInvalid : "An email needs an @ in it, like rahul@email.com.";
  if (v.typeMismatch && field.type === "url") return "Start your website with https://, like https://example.com.";
  if (v.tooShort && field.type === "password" && field.minLength) return SAY.passwordShort(field.minLength);
  if (v.rangeUnderflow) return field.type === "date" ? "That date has already gone. Pick a later one." : `Too low. Use ${field.min} or more.`;
  if (v.rangeOverflow) return field.type === "date" ? "That's too far ahead. Pick an earlier date." : `Too high. Use ${field.max} or less.`;
  return "";
}
