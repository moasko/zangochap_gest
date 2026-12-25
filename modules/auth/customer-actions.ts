"use server";

import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

import bcrypt from "bcryptjs";
import { z } from "zod";

// Une Server Action recoit n'importe quel JSON : seules des chaines atteignent Prisma.
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(30),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});
const loginSchema = z.object({ phone: z.string().trim().min(1).max(30), password: z.string().min(1).max(128) });

export async function registerCustomer(formData: { name: string; phone: string; email: string; password: string }) {
  const parsed = registerSchema.safeParse(formData);
  if (!parsed.success) throw new Error("Vérifiez votre nom, votre numéro, votre e-mail et votre mot de passe.");
  const { name, phone, email, password } = parsed.data;

  const existing = await prisma.user.findFirst({
    where: { phone }
  });

  if (existing) {
    throw new Error("Ce numéro de téléphone est déjà utilisé.");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name,
      phone,
      email,
      password: hashedPassword,
      role: 'CUSTOMER'
    }
  });

  const cookieStore = await cookies();
  cookieStore.set("zc_customer", user.id, {
    path: "/",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30 // 30 jours
  });

  return { success: true };
}

export async function loginCustomer(phoneInput: string, passwordInput: string) {
  const parsed = loginSchema.safeParse({ phone: phoneInput, password: passwordInput });
  if (!parsed.success) throw new Error("Identifiants incorrects.");
  const { phone, password } = parsed.data;
  const user = await prisma.user.findFirst({
    where: { phone, role: 'CUSTOMER' },
    omit: { password: false },
  });

  if (!user) {
    throw new Error("Identifiants incorrects.");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new Error("Identifiants incorrects.");
  }

  const cookieStore = await cookies();
  cookieStore.set("zc_customer", user.id, {
    path: "/",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30
  });

  return { success: true };
}

export async function logoutCustomer() {
  const cookieStore = await cookies();
  cookieStore.delete("zc_customer");
  revalidatePath("/");
}
