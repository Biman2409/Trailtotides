// Reading a list a member keeps on their account (wishlist, trip log). A list that isn't there yet
// is empty; a list that couldn't be read is null, so no caller mistakes a failed read for an empty
// list and saves over what the member had.

type Downloaded = { data: Blob | null; error: { message?: string } | null };

export async function listFrom<T>({ data, error }: Downloaded): Promise<T[] | null> {
  if (error) return /object not found/i.test(error.message ?? "") ? [] : null;
  if (!data) return null;
  try {
    const parsed: unknown = JSON.parse(await data.text());
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

/** `list` with some slugs taken out and others added at the end, none twice */
export function changedSlugs(list: string[], add: string[] = [], remove: string[] = []): string[] {
  return [...new Set([...list, ...add])].filter((s) => !remove.includes(s) || add.includes(s));
}
