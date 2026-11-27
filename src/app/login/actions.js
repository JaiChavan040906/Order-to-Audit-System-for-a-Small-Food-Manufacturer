"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { SESSION_COOKIE, cookieOptions, encryptSession } from "@/lib/session";
import { ROLE_HOME } from "@/lib/roles";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username"),
  password: z.string().min(1, "Enter your password"),
});

export async function login(_prevState, formData) {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { username, password } = parsed.data;
  const user = await db.user.findUnique({ where: { username: username.toLowerCase() } });

  // Same message for "no such user" and "wrong password", so we do not
  // reveal which usernames exist.
  const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return { error: "Wrong username or password" };

  const token = await encryptSession({ userId: user.id, name: user.name, role: user.role });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions);

  redirect(ROLE_HOME[user.role]);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
