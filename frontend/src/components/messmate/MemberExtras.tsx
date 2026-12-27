import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Sparkles, Star } from "lucide-react";

interface WrappedData {
  totalMeals: number;
  favoriteMeal: string;
  savings: number;
  uniqueDays: number;
}

export function WrappedStatsDialog({ wrappedData }: { wrappedData: unknown }) {
  const data = wrappedData as WrappedData | null | undefined;
  if (!data) return null;

  const hasMeals = typeof data.totalMeals === "number" && data.totalMeals > 0;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="mt-4 min-h-[44px] w-full rounded-full border-primary/20 bg-primary/5 font-semibold text-primary hover:bg-primary/10 hover:text-primary"
        >
          <Star className="mr-2 h-4 w-4" aria-hidden="true" />
          View my Wrapped
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92vw] max-w-md overflow-hidden rounded-[28px] border border-[#E4F2DF]/25 bg-[#123D29] p-0 text-[#FAF8EF]">
        <div
          className="relative p-6 text-center space-y-5"
          style={{
            background:
              "radial-gradient(circle at 90% 10%, rgb(245 223 131 / 20%), transparent 46%), linear-gradient(160deg, #123D29 0%, #174B33 60%, #1B5038 100%)",
          }}
        >
          <DialogHeader className="items-center text-center sm:text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5DF83] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#123D29]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Your stats
            </span>
            <DialogTitle className="font-display text-2xl font-bold text-[#FAF8EF] sm:text-3xl pt-1">
              Mom&apos;s Kitchen Wrapped
            </DialogTitle>
            <DialogDescription className="text-xs text-[#D3E2D6]">
              A snapshot of your scanned meals and membership usage.
            </DialogDescription>
          </DialogHeader>

          {!hasMeals ? (
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 text-sm text-[#E4F2DF]">
              Your dining stats will show up here once you check in for your first meal.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                <div className="font-display text-4xl font-bold text-[#FAF8EF]">
                  {data.totalMeals}
                </div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#D3E2D6]">
                  Total meals scanned
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                  <div className="font-display text-xl font-bold text-[#FAF8EF]">
                    {data.favoriteMeal}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#D3E2D6]">
                    Favourite meal
                  </div>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                  <div className="font-display text-xl font-bold text-[#FAF8EF]">
                    {data.uniqueDays}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#D3E2D6]">
                    Days visited
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#F5DF83]/45 bg-[#F5DF83]/15 p-5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#F5DF83]">
                  Estimated savings
                </div>
                <div className="mt-1 font-display text-3xl font-bold text-[#FAF8EF]">
                  ₹{data.savings.toLocaleString("en-IN")}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#E4F2DF]/85">
                  Based on a ₹120/meal estimate compared to your recorded plan payments.
                </p>
              </div>
            </div>
          )}

          <p className="text-xs text-[#D3E2D6]">Thanks for dining with Mom&apos;s Kitchen.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
