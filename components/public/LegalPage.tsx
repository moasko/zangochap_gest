import type { ReactNode } from "react";

import PublicLayout from "@/components/public/PublicLayout";

/** Coordonnées affichées sur les pages légales (mêmes que le pied de page du site). */
export const LEGAL_CONTACT = {
  email: "service@zangochap.ci",
  phone: "+2250757330000",
  phoneLabel: "+225 07 57 33 00 00",
} as const;

type LegalPageProps = { title: string; intro: string; updatedAt: string; children: ReactNode };

/** Mise en page commune des pages légales : colonne de lecture, titre, date de mise à jour. */
export function LegalPage({ title, intro, updatedAt, children }: LegalPageProps) {
  return (
    <PublicLayout>
      <article className="mx-auto w-full max-w-[720px] px-6 pb-20 pt-12 text-[#1A1614] md:pt-20">
        <h1 className="m-0 text-[30px] font-bold leading-tight tracking-tight md:text-[40px]">{title}</h1>
        <p className="mb-0 mt-4 text-[16px] leading-relaxed text-[#5F5751]">{intro}</p>
        <p className="mb-0 mt-3 text-[13px] text-[#77706A]">Dernière mise à jour : {updatedAt}</p>
        <div className="mt-10 space-y-10">{children}</div>
      </article>
    </PublicLayout>
  );
}

export function LegalSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className="scroll-mt-28 text-[15px] leading-relaxed text-[#3D3733] [&_a]:font-semibold [&_a]:text-[#B8430F] [&_a]:underline [&_li]:mb-2 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5"
    >
      <h2 className="mb-3 mt-0 text-[20px] font-bold leading-snug text-[#1A1614]">{title}</h2>
      {children}
    </section>
  );
}
