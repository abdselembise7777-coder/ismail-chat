import "server-only";
import { and, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { contacts, users } from "@/db/schema";
import type { Contact, CurrentUser } from "@/lib/types";
import { emailError, labelError, normalizeEmail, normalizeLine } from "@/lib/validation";
import { ApiError, isUniqueViolation } from "./errors";
import { assertValid, isUuid } from "./route";

const account = alias(users, "account");
const byName = new Intl.Collator("ar");

// Every query starts from the owner, so nobody can reach someone else's contacts by guessing an id.
async function findContacts(ownerId: string, condition?: SQL): Promise<Contact[]> {
  const rows = await db
    .select({
      id: contacts.id,
      email: contacts.email,
      label: contacts.label,
      accountName: account.name,
      about: account.about,
    })
    .from(contacts)
    .leftJoin(account, eq(account.email, contacts.email))
    .where(and(eq(contacts.ownerId, ownerId), condition));
  return rows.map(({ accountName, about, ...row }) => ({
    ...row,
    name: row.label || accountName || row.email,
    about: about ?? "",
    registered: accountName !== null,
  }));
}

function notFound(): ApiError {
  return new ApiError(404, "CONTACT_NOT_FOUND", "هذا الاسم غير موجود في قائمة أصدقائك.");
}

async function alreadySaved(ownerId: string, email: string): Promise<ApiError> {
  const [existing] = await findContacts(ownerId, eq(contacts.email, email));
  return new ApiError(409, "CONTACT_EXISTS", "هذا البريد موجود في قائمة أصدقائك.", {
    fields: { email: "هذا البريد موجود في قائمة أصدقائك." },
    contactId: existing?.id,
  });
}

function parse(owner: CurrentUser, input: { email: string; label: string }) {
  const email = normalizeEmail(input.email);
  const label = normalizeLine(input.label);
  const isOwn = email === owner.email;
  assertValid({
    email: isOwn ? "هذا بريدك أنت. أضف بريد شخص آخر." : emailError(email),
    label: labelError(label),
  });
  return { email, label };
}

export async function listContacts(ownerId: string): Promise<Contact[]> {
  const list = await findContacts(ownerId);
  return list.sort((a, b) => byName.compare(a.name, b.name));
}

export async function getContact(ownerId: string, id: string): Promise<Contact> {
  const [contact] = isUuid(id) ? await findContacts(ownerId, eq(contacts.id, id)) : [];
  if (!contact) throw notFound();
  return contact;
}

export async function createContact(owner: CurrentUser, input: { email: string; label: string }) {
  const values = parse(owner, input);
  const [created] = await db
    .insert(contacts)
    .values({ ownerId: owner.id, ...values })
    .onConflictDoNothing({ target: [contacts.ownerId, contacts.email] })
    .returning({ id: contacts.id });
  if (!created) throw await alreadySaved(owner.id, values.email);
  return getContact(owner.id, created.id);
}

export async function updateContact(
  owner: CurrentUser,
  id: string,
  input: { email: string; label: string },
) {
  await getContact(owner.id, id);
  const values = parse(owner, input);
  try {
    await db
      .update(contacts)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(contacts.id, id), eq(contacts.ownerId, owner.id)));
  } catch (error) {
    if (isUniqueViolation(error)) throw await alreadySaved(owner.id, values.email);
    throw error;
  }
  return getContact(owner.id, id);
}

export async function deleteContact(ownerId: string, id: string): Promise<void> {
  const deleted = isUuid(id)
    ? await db
        .delete(contacts)
        .where(and(eq(contacts.id, id), eq(contacts.ownerId, ownerId)))
        .returning({ id: contacts.id })
    : [];
  if (deleted.length === 0) throw notFound();
}
