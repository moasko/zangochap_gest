import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/modules/auth/actions";

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Feuille de livraison : contient les coordonnees clients (nom, telephone,
// adresse). Reservee au staff logistique/commercial ; jamais accessible en anonyme.
const ALLOWED_ROLES = ["admin", "developer", "collection", "commercial", "packing", "stock"];

export async function GET(req: NextRequest) {
  const session = await getSession();
  const role = String(session?.role || "").toLowerCase();
  if (!session || !ALLOWED_ROLES.includes(role)) {
    return NextResponse.json({ error: "Non autorise" }, { status: 401 });
  }

  const date = req.nextUrl.searchParams.get('date');
  if (!date) return NextResponse.json([]);

  const type = req.nextUrl.searchParams.get('type');

  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const operationalDateFilter: Prisma.OrderWhereInput = {
    OR: [
      { confirmedAt: { gte: startOfDay, lte: endOfDay } },
      {
        AND: [
          { confirmedAt: null },
          { createdAt: { gte: startOfDay, lte: endOfDay } },
        ],
      },
    ],
  };

  let dateFilter: Prisma.OrderWhereInput;
  if (type === 'created') {
    dateFilter = operationalDateFilter;
  } else {
    dateFilter = {
      OR: [
        { deliveryDate: { gte: startOfDay, lte: endOfDay } },
        { 
          AND: [
            { deliveryDate: null },
            operationalDateFilter,
          ]
        }
      ]
    };
  }

  const isVerificationByCreationDate = type === 'created';
  const deliveredItemsFilter = isVerificationByCreationDate ? undefined : { isDelivered: true };

  const where: Prisma.OrderWhereInput = {
    status: { notIn: ['CANCELLED', 'PENDING', 'TO_PROCESS', 'REPRO_DISPO'] },
    deletedAt: null,
    items: {
      some: deliveredItemsFilter || {},
    },
    ...dateFilter
  };

  // Empreinte de la liste : l'ecran de verification interroge toutes les 3 s et ne recoit
  // la liste complete que si une commande a change. Calculee avant la lecture : au pire,
  // un changement simultane provoque un envoi de plus, jamais un oubli.
  const state = await prisma.order.aggregate({ where, _count: { _all: true }, _max: { updatedAt: true } });
  const version = `${state._count._all}-${state._max.updatedAt?.getTime() ?? 0}`;
  if (req.nextUrl.searchParams.get('version') === version) {
    return new NextResponse(null, { status: 204 });
  }

  const orders = await prisma.order.findMany({
    where,
    include: { 
      items: {
        ...(deliveredItemsFilter ? { where: deliveredItemsFilter } : {}),
        include: {
          product: {
            include: {
              images: true,
              variants: {
                include: {
                  stockLevels: { include: { warehouse: true } }
                }
              }
            }
          }
        }
      } 
    },
    orderBy: [
      { commune: 'asc' },
      { createdAt: 'asc' },
      { id: 'asc' },
    ],
  });

  return NextResponse.json(orders, { headers: { "x-list-version": version } });
}
