import { db } from "../../db";
import { cardPrintHistory } from "../../db/schema";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";

export interface CardHistoryScopeFilter {
  printedBy?: string;
  classNames?: string[];
}

function buildCardHistoryScopeCondition(scope?: CardHistoryScopeFilter) {
  if (!scope) return undefined;
  const parts = [];
  if (scope.printedBy) parts.push(eq(cardPrintHistory.printedBy, scope.printedBy));
  if (scope.classNames && scope.classNames.length > 0) {
    parts.push(inArray(cardPrintHistory.classFilter, scope.classNames));
  }
  if (parts.length === 0) return sql`false`;
  return parts.length === 1 ? parts[0] : or(...parts);
}

export class CardPrintHistoryService {
  static async getHistory(limit = 50, scope?: CardHistoryScopeFilter) {
    const scopeCond = buildCardHistoryScopeCondition(scope);
    const query = db
      .select()
      .from(cardPrintHistory)
      .orderBy(desc(cardPrintHistory.printedAt))
      .limit(limit);
    return scopeCond ? db.select().from(cardPrintHistory).where(scopeCond).orderBy(desc(cardPrintHistory.printedAt)).limit(limit) : query;
  }

  static async getStats(scope?: CardHistoryScopeFilter) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const scopeCond = buildCardHistoryScopeCondition(scope);

    const [totalResult] = scopeCond
      ? await db
          .select({ count: sql<number>`count(*)::int`, totalCards: sql<number>`coalesce(sum(${cardPrintHistory.studentCount}), 0)::int` })
          .from(cardPrintHistory)
          .where(scopeCond)
      : await db
          .select({ count: sql<number>`count(*)::int`, totalCards: sql<number>`coalesce(sum(${cardPrintHistory.studentCount}), 0)::int` })
          .from(cardPrintHistory);

    const todayCond = sql`${cardPrintHistory.printedAt} >= ${today.toISOString()}`;
    const [todayResult] = await db
      .select({ count: sql<number>`count(*)::int`, totalCards: sql<number>`coalesce(sum(${cardPrintHistory.studentCount}), 0)::int` })
      .from(cardPrintHistory)
      .where(scopeCond ? and(scopeCond, todayCond) : todayCond);

    return {
      totalPrints: totalResult?.count || 0,
      totalCards: totalResult?.totalCards || 0,
      todayPrints: todayResult?.count || 0,
      todayCards: todayResult?.totalCards || 0,
    };
  }

  static async logPrint(data: {
    printType: string;
    studentCount: number;
    classFilter?: string;
    orientation?: string;
    templateUsed?: string;
    studentNames?: string;
    printedBy?: string;
  }) {
    const [result] = await db
      .insert(cardPrintHistory)
      .values(data)
      .returning();
    return result;
  }
}
