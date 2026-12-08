import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Star } from "lucide-react";

export function WrappedStatsDialog({ wrappedData }: { wrappedData: any }) {
  if (!wrappedData) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full mt-4 bg-primary/5 dark:bg-primary/10 text-primary border-primary/20 hover:bg-primary/10 hover:text-primary">
          <Star className="w-4 h-4 mr-2" /> My Food Journey 🏆
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92vw] sm:max-w-md mx-auto rounded-[2rem] sm:rounded-[2rem] p-0 overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 dark:from-emerald-800 dark:via-emerald-900 dark:to-teal-950 border-none shadow-[0_20px_50px_rgba(4,47,46,0.6)]">
        <div className="p-6 text-center text-white relative">
          <div className="absolute top-0 right-0 p-4 opacity-20 rotate-12 text-6xl select-none pointer-events-none">✨</div>
          <div className="absolute bottom-0 left-0 p-4 opacity-20 -rotate-12 text-6xl select-none pointer-events-none">🍔</div>

          <h2 className="text-3xl font-black tracking-tight mb-6 text-white drop-shadow-md">
            Mom's Kitchen Wrapped
          </h2>

          <div className="space-y-4 relative z-10">
            <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
              <div className="text-4xl font-black drop-shadow-md">{wrappedData.totalMeals}</div>
              <div className="text-sm font-semibold uppercase tracking-wider opacity-90 mt-1">Total Meals Eaten</div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.favoriteMeal}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Favorite Meal</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.uniqueDays}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Days Visited</div>
              </div>
            </div>

            <div className="bg-white/20 rounded-2xl p-5 backdrop-blur-xl border border-white/20 border-t-white/50 shadow-2xl mt-2 drop-shadow-md">
              <div className="text-xs uppercase tracking-widest font-bold opacity-90 mb-1">Estimated Savings</div>
              <div className="text-4xl font-black text-emerald-50 drop-shadow-lg">
                ₹{wrappedData.savings.toLocaleString('en-IN')}
              </div>
              <div className="text-xs opacity-80 mt-2 font-medium">Compared to eating out every meal!</div>
            </div>
          </div>

          <p className="text-xs text-white/70 mt-6 font-medium">Thanks for being a great messmate! 🎉</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
